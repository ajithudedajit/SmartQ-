/**
 * firebaseAdmin.js — SmartQ Backend Firebase Admin SDK Initialization
 *
 * Configures the Firebase Admin SDK using server-side environment variables.
 * Never exposed to frontend clients.
 *
 * Supported configuration modes:
 * 1. Environment variables: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
 * 2. Service account JSON file: FIREBASE_SERVICE_ACCOUNT_PATH or GOOGLE_APPLICATION_CREDENTIALS
 * 3. Graceful fallback mode for local development before credentials are added.
 */

'use strict';

// Suppress external Google Auth fromJSON deprecation warnings in terminal
const _origConsoleWarn = console.warn;
console.warn = function (...args) {
  if (typeof args[0] === 'string' && args[0].includes('fromJSON') && args[0].includes('deprecated')) {
    return;
  }
  _origConsoleWarn.apply(console, args);
};

const admin = require('firebase-admin');
const { applicationDefault, cert, getApp, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const fs = require('fs');
const path = require('path');

let isInitialized = false;
let initError = null;

function initializeFirebaseAdmin() {
  if (getApps().some(app => app.name === '[DEFAULT]')) {
    isInitialized = true;
    initError = null;
    return getApp();
  }

  try {
    // Mode 1: Service account JSON file path
    const serviceAccountPath =
      process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS;

    if (serviceAccountPath) {
      let resolvedPath = path.isAbsolute(serviceAccountPath)
        ? serviceAccountPath
        : path.resolve(process.cwd(), serviceAccountPath);

      if (!fs.existsSync(resolvedPath)) {
        // Fallback relative to this file's parent folder
        const altPath = path.resolve(__dirname, '..', serviceAccountPath);
        if (fs.existsSync(altPath)) {
          resolvedPath = altPath;
        }
      }

      if (fs.existsSync(resolvedPath)) {
        const serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
        const app = initializeApp({
          credential: cert(serviceAccount),
          projectId: serviceAccount.project_id || process.env.FIREBASE_PROJECT_ID,
        });
        isInitialized = true;
        initError = null;
        console.log(`[SmartQ Auth] Firebase Admin SDK initialized via file: ${resolvedPath}`);
        return app;
      }
    }

    // Mode 2: Individual environment variables
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    let privateKey = process.env.FIREBASE_PRIVATE_KEY;

    if (projectId && clientEmail && privateKey) {
      // Normalize escaped newlines in PEM private key
      if (privateKey.includes('\\n')) {
        privateKey = privateKey.replace(/\\n/g, '\n');
      }

      const app = initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
        projectId,
      });
      isInitialized = true;
      initError = null;
      console.log(`[SmartQ Auth] Firebase Admin SDK initialized for project: ${projectId}`);
      return app;
    }

    // Mode 3: Project ID only with default credentials (e.g. Google Cloud Run or ADC)
    if (projectId) {
      const app = initializeApp({
        credential: applicationDefault(),
        projectId,
      });
      isInitialized = true;
      initError = null;
      console.log(`[SmartQ Auth] Firebase Admin SDK initialized via applicationDefault() for: ${projectId}`);
      return app;
    }

    throw new Error(
      'Missing Firebase Admin credentials. Please configure FIREBASE_PROJECT_ID, ' +
      'FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or FIREBASE_SERVICE_ACCOUNT_PATH) in backend/.env.'
    );
  } catch (err) {
    initError = err.message;
    console.warn(`[SmartQ Auth Warning] ${err.message}`);
    console.warn('[SmartQ Auth Notice] Backend auth will operate in secure pre-configuration mode until credentials are provided.');
    return null;
  }
}

// Initialize on module load
initializeFirebaseAdmin();

module.exports = {
  admin,
  auth: () => (isInitialized ? getAuth() : null),
  isConfigured: () => isInitialized,
  getInitError: () => initError,
  reinitialize: initializeFirebaseAdmin,
};
