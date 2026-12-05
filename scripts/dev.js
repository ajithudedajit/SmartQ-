/**
 * scripts/dev.js — Unified SmartQ Development Launcher
 *
 * Ensures the Express + PyMuPDF + RapidOCR backend is running on port 3001
 * alongside the Vite dev server on port 5173.
 */

import net from 'net';
import process from 'process';
import { spawn } from 'child_process';

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(500);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function main() {
  const children = [];
  const backendRunning = await isPortOpen(3001, '127.0.0.1');

  if (!backendRunning) {
    console.log('[SmartQ Dev] Starting extraction & AI backend on port 3001...');
    const backend = spawn(process.execPath, ['backend/server.js'], {
      stdio: 'inherit',
      env: process.env,
    });
    children.push(backend);
    backend.on('exit', (code) => {
      if (code !== null && code !== 0) {
        console.error(`[SmartQ Dev] Backend exited with code ${code}`);
      }
    });
  } else {
    console.log('[SmartQ Dev] Backend already running on port 3001.');
  }

  const extraArgs = process.argv.slice(2);
  console.log('[SmartQ Dev] Starting Vite frontend server...');
  const vite = spawn(
    process.execPath,
    ['node_modules/vite/bin/vite.js', ...extraArgs],
    {
      stdio: 'inherit',
      env: process.env,
    }
  );
  children.push(vite);

  const shutdown = () => {
    for (const child of children) {
      try {
        child.kill();
      } catch {
        // ignore
      }
    }
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  vite.on('exit', (code) => {
    for (const child of children) {
      if (child !== vite) {
        try {
          child.kill();
        } catch {
          // ignore
        }
      }
    }
    process.exit(code ?? 0);
  });
}

main();
