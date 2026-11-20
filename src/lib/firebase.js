/**
 * firebase.js
 * SmartQ Firebase Client Configuration & Authentication Providers
 *
 * Configures Firebase Authentication on the React/Vite frontend using
 * environment variables (VITE_FIREBASE_*).
 * Supports Email/Password and Google Sign-In.
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  browserLocalPersistence,
  setPersistence,
} from 'firebase/auth';

const rawApiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const rawProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;

// Check if valid Firebase configuration is provided
export const isFirebaseConfigured = Boolean(
  rawApiKey &&
  rawApiKey !== 'your_firebase_api_key_here' &&
  rawProjectId &&
  rawProjectId !== 'your_project_id'
);

const firebaseConfig = {
  apiKey: rawApiKey || 'AIzaSySmartQDevelopmentPlaceholderKey00',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'smartq-mini-project.firebaseapp.com',
  projectId: rawProjectId || 'smartq-mini-project',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'smartq-mini-project.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '123456789012',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:123456789012:web:abcdef123456',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
};

if (!isFirebaseConfigured) {
  console.warn(
    '[SmartQ Auth] Firebase client credentials are not configured in .env. ' +
    'The UI will render in pre-configuration demonstration mode. ' +
    'Please configure VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, and VITE_FIREBASE_PROJECT_ID in .env.'
  );
}

// Initialize Firebase App safely
let app;
try {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
} catch (err) {
  console.warn('[SmartQ Auth] Firebase initialization warning:', err.message);
  app = getApps()[0] || initializeApp(firebaseConfig, 'smartq-fallback');
}

// Initialize Firebase Auth with Local Persistence
export const auth = getAuth(app);

// Explicitly set browser local persistence
try {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('[SmartQ Auth] Persistence setup note:', err.message);
  });
} catch {
  // Ignore in pre-configuration mode
}

// Configure Google Auth Provider
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export default app;
