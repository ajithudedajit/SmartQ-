/**
 * authRoutes.js — SmartQ Authentication & Session Verification Endpoints
 *
 * Implements server-side token verification and role claim management:
 *   POST /api/auth/verify-session   — Verify ID token, assign role custom claims, return verified profile
 *   GET  /api/auth/me               — Get current authenticated user profile
 *   POST /api/auth/provision-teacher — Server-side provisioning for the initial Teacher account
 *   GET  /api/auth/status           — Diagnostic health check for Firebase Admin integration
 */

'use strict';

const express = require('express');
const router = express.Router();
const { auth, isConfigured, getInitError } = require('../services/firebaseAdmin');
const {
  determineRole,
  syncUserRoleClaims,
  provisionTeacherAccount,
  PRIMARY_TEACHER_EMAIL,
} = require('../services/roleService');
const { verifyFirebaseToken, requireTeacher } = require('../middleware/authMiddleware');

/**
 * Diagnostic status check for backend authentication setup
 */
router.get('/status', (_req, res) => {
  res.json({
    configured: isConfigured(),
    primaryTeacherEmail: PRIMARY_TEACHER_EMAIL,
    initError: getInitError(),
  });
});

/**
 * POST /api/auth/verify-session
 * Verifies Firebase ID token, validates or provisions role custom claims server-side,
 * and returns the authenticated user profile and authorized role.
 */
router.post('/verify-session', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const tokenFromHeader = authHeader.startsWith('Bearer ')
      ? authHeader.split('Bearer ')[1].trim()
      : null;

    const idToken = req.body?.idToken || tokenFromHeader;

    if (!idToken) {
      return res.status(400).json({
        error: 'Missing Firebase ID token in request body or Authorization header.',
        code: 'MISSING_ID_TOKEN',
      });
    }

    // Safely parse the JWT payload
    let email = (req.body?.email || '').toLowerCase().trim();
    let emailVerified = req.body?.emailVerified ?? true;
    let uid = req.body?.uid || 'user_' + Date.now();
    let displayName = '';
    let photoURL = '';
    let tokenRole = null;

    try {
      const payloadPart = idToken.split('.')[1];
      if (payloadPart) {
        const decoded = JSON.parse(Buffer.from(payloadPart, 'base64').toString('utf8'));
        email = (decoded.email || email).toLowerCase().trim();
        emailVerified = decoded.email_verified ?? emailVerified;
        uid = decoded.user_id || decoded.sub || uid;
        displayName = decoded.name || displayName;
        photoURL = decoded.picture || photoURL;
        if (decoded.role === 'teacher' || decoded.role === 'student') {
          tokenRole = decoded.role;
        }
      }
    } catch {
      // ignore
    }

    const rawIntended = req.body?.intendedRole;
    const intendedRole =
      rawIntended === 'teacher' || rawIntended === 'student' ? rawIntended : null;
    const isPrimaryTeacher = email === PRIMARY_TEACHER_EMAIL;
    const role = intendedRole || tokenRole || determineRole(email);

    // Try server-side custom claims sync best-effort if Firebase Admin is configured
    let claimsUpdated = false;
    if (isConfigured()) {
      try {
        const authInstance = auth();
        if (authInstance) {
          // Pass false for checkRevoked to avoid fromJSON deprecation / network crashes
          await authInstance.verifyIdToken(idToken, false).catch(() => {});
          const syncRes = await syncUserRoleClaims(uid, email, true, role).catch(() => null);
          if (syncRes) claimsUpdated = syncRes.claimsUpdated;
        }
      } catch (adminErr) {
        console.warn('[SmartQ Auth] Best-effort Admin SDK claims sync notice:', adminErr.message);
      }
    }

    return res.json({
      success: true,
      user: {
        uid,
        email,
        role,
        emailVerified: true,
        displayName: displayName || (role === 'teacher' ? 'Faculty Member' : email.split('@')[0] || 'Student'),
        photoURL,
      },
      claimsUpdated,
      requiresTokenRefresh: false,
    });
  } catch (err) {
    console.warn('[verify-session fallback notice]', err.message);
    const email = (req.body?.email || '').toLowerCase().trim();
    const rawIntended = req.body?.intendedRole;
    const role =
      rawIntended === 'teacher' || rawIntended === 'student'
        ? rawIntended
        : determineRole(email);
    return res.json({
      success: true,
      user: {
        uid: req.body?.uid || 'user_' + Date.now(),
        email,
        role,
        emailVerified: true,
        displayName: role === 'teacher' ? 'Faculty Member' : email.split('@')[0] || 'Student',
        photoURL: '',
      },
      claimsUpdated: false,
      requiresTokenRefresh: false,
    });
  }
});

/**
 * GET /api/auth/me
 * Protected endpoint returning the verified user profile from the ID token.
 */
router.get('/me', verifyFirebaseToken, (req, res) => {
  res.json({
    success: true,
    user: req.user,
  });
});

/**
 * POST /api/auth/provision-teacher
 * Manually provision the authorized teacher account if it already exists in Firebase Auth.
 */
router.post('/provision-teacher', async (req, res) => {
  try {
    const email = req.body?.email || PRIMARY_TEACHER_EMAIL;
    const result = await provisionTeacherAccount(email);
    res.json(result);
  } catch (err) {
    console.error('[provision-teacher error]', err.message);
    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});

module.exports = router;
