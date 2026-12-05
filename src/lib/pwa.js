/**
 * pwa.js — SmartQ Service Worker Registration & Install Prompt Manager
 *
 * Captures `beforeinstallprompt` and `appinstalled` globally from initial load,
 * tracks standalone display mode, and registers `/sw.js` with safe update handling.
 */

let deferredPrompt = null;
let installedState = false;
const listeners = new Set();

function checkIsStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  );
}

function notify() {
  const snapshot = getPwaInstallState();
  listeners.forEach((cb) => cb(snapshot));
}

if (typeof window !== 'undefined') {
  installedState = checkIsStandalone();

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    installedState = checkIsStandalone();
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedState = true;
    notify();
  });

  const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
  if (mediaQuery?.addEventListener) {
    mediaQuery.addEventListener('change', (e) => {
      if (e.matches) {
        deferredPrompt = null;
        installedState = true;
        notify();
      }
    });
  }
}

export function getPwaInstallState() {
  return {
    canInstall: Boolean(deferredPrompt) && !installedState,
    isInstalled: installedState,
  };
}

export function subscribePwaInstallState(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export async function triggerPwaInstall() {
  if (!deferredPrompt) return { outcome: 'unavailable' };
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notify();

  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  if (choice?.outcome === 'accepted') {
    installedState = true;
  }
  notify();
  return choice || { outcome: 'dismissed' };
}

export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener('statechange', () => {
            if (
              newWorker.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              // New version available; activate safely on next load or activate silently
              newWorker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      })
      .catch((err) => {
        console.warn('[SmartQ PWA] Service worker registration skipped:', err.message);
      });
  });
}
