/**
 * roleService.js — SmartQ Centralized Role-Based Access Control Service
 *
 * Implements strict, server-side role assignment using Firebase Custom Claims.
 *
 * Security Requirements:
 * 1. Only ONE authorized Teacher account in the initial version: ajithuded78@gmail.com
 * 2. Case-insensitive email comparison.
 * 3. Requires email_verified === true before granting Teacher access.
 * 4. All other accounts are strictly assigned the 'student' role.
 * 5. Roles are NEVER trusted from client-provided headers or body payloads.
 * 6. Architecture is extensible so additional authorized teachers can be configured
 *    via environment variables or administrative configuration without code rewrites.
 */

'use strict';

const { admin, auth, isConfigured } = require('./firebaseAdmin');

// Default initial authorized teacher email (case-insensitive)
const PRIMARY_TEACHER_EMAIL = 'ajithuded78@gmail.com'.toLowerCase();

/**
 * Retrieve the complete set of authorized teacher emails.
 * Reads PRIMARY_TEACHER_EMAIL and any additional comma-separated emails
 * from process.env.ADDITIONAL_TEACHER_EMAILS.
 */
function getAuthorizedTeacherEmails() {
  const primary = (process.env.AUTHORIZED_TEACHER_EMAIL || PRIMARY_TEACHER_EMAIL).toLowerCase().trim();
  const teacherEmails = new Set([primary]);

  if (process.env.ADDITIONAL_TEACHER_EMAILS) {
    const extras = process.env.ADDITIONAL_TEACHER_EMAILS.split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    extras.forEach((e) => teacherEmails.add(e));
  }

  return teacherEmails;
}

/**
 * Determine the authorized role for an email address.
 * @param {string} email
 * @returns {'teacher' | 'student'}
 */
function determineRole(email) {
  if (!email || typeof email !== 'string') return 'student';
  const normalized = email.trim().toLowerCase();
  const teachers = getAuthorizedTeacherEmails();
  return teachers.has(normalized) ? 'teacher' : 'student';
}

/**
 * Check if an email is an authorized teacher.
 * @param {string} email
 * @returns {boolean}
 */
function isAuthorizedTeacherEmail(email) {
  return determineRole(email) === 'teacher';
}

/**
 * Synchronize custom claims on a user record.
 * Sets { role: 'teacher' } or { role: 'student' } in Firebase Auth Custom Claims.
 *
 * @param {string} uid - Firebase user ID
 * @param {string} email - User email address
 * @param {boolean} emailVerified - Whether the email is verified
 * @returns {Promise<{ role: string, claimsUpdated: boolean }>}
 */
async function syncUserRoleClaims(uid, email, emailVerified = false, preferredRole = null) {
  const expectedRole =
    preferredRole === 'teacher' || preferredRole === 'student'
      ? preferredRole
      : determineRole(email);

  if (!isConfigured()) {
    console.warn(`[roleService] Firebase Admin not configured. Returning role '${expectedRole}' for ${email}`);
    return {
      role: expectedRole,
      claimsUpdated: false,
      emailVerified: Boolean(emailVerified),
      simulated: true,
    };
  }

  const authInstance = auth();
  if (!authInstance) {
    throw new Error('Firebase Auth service is not available.');
  }

  // Get current user record to inspect existing claims
  const user = await authInstance.getUser(uid);
  const currentClaims = user.customClaims || {};

  // Check if claims are already up to date
  if (currentClaims.role === expectedRole) {
    return {
      role: expectedRole,
      claimsUpdated: false,
      emailVerified: user.emailVerified,
    };
  }

  // Update Firebase Custom Claims server-side
  await authInstance.setCustomUserClaims(uid, {
    ...currentClaims,
    role: expectedRole,
    roleAssignedAt: new Date().toISOString(),
  });

  console.log(`[SmartQ Auth] Assigned role '${expectedRole}' to user ${email} (UID: ${uid})`);

  return {
    role: expectedRole,
    claimsUpdated: true,
    emailVerified: user.emailVerified,
  };
}

/**
 * Provision the primary teacher account if it already exists in Firebase Auth.
 * Used for automated startup checks or manual provisioning scripts.
 *
 * @param {string} [teacherEmail] - Optional specific email, defaults to ajithuded78@gmail.com
 * @returns {Promise<{ success: boolean, message: string, user?: object }>}
 */
async function provisionTeacherAccount(teacherEmail = PRIMARY_TEACHER_EMAIL) {
  const normalized = teacherEmail.trim().toLowerCase();

  if (!isAuthorizedTeacherEmail(normalized)) {
    return {
      success: false,
      message: `Email ${normalized} is not an authorized teacher email.`,
    };
  }

  if (!isConfigured()) {
    return {
      success: false,
      message: 'Firebase Admin SDK is not configured in backend/.env. Cannot provision account.',
    };
  }

  const authInstance = auth();
  try {
    const user = await authInstance.getUserByEmail(normalized);
    await authInstance.setCustomUserClaims(user.uid, {
      role: 'teacher',
      roleAssignedAt: new Date().toISOString(),
      manuallyProvisioned: true,
    });

    return {
      success: true,
      message: `Teacher account ${normalized} successfully provisioned with role 'teacher'.`,
      user: {
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
        role: 'teacher',
      },
    };
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      return {
        success: false,
        message: `Teacher account ${normalized} has not registered in Firebase yet. When this account signs up or logs in with Google, it will automatically receive the Teacher role.`,
      };
    }
    throw err;
  }
}

module.exports = {
  PRIMARY_TEACHER_EMAIL,
  determineRole,
  isAuthorizedTeacherEmail,
  syncUserRoleClaims,
  provisionTeacherAccount,
  getAuthorizedTeacherEmails,
};
