/**
 * AuthContext.jsx — SmartQ Unified Authentication & Role Management Context
 *
 * Implements:
 * - Single Firebase project integration for Teacher and Student users
 * - Email & Password authentication
 * - Google Sign-In with popup & redirect handling
 * - Student registration with email/password
 * - Password reset flow
 * - Automatic session restoration across browser refreshes
 * - Token verification with backend /api/auth/verify-session
 * - Token refresh after custom claim assignment
 * - User-friendly error message normalization
 * - Email verification tracking
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  onIdTokenChanged,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { setAuthTokenProvider } from '../lib/apiClient';

const AuthContext = createContext(null);

const PRIMARY_TEACHER_EMAIL = 'ajithuded78@gmail.com'.toLowerCase();

/**
 * Normalizes Firebase Auth error codes into friendly user messages.
 */
function normalizeAuthError(err) {
  if (!err) return null;
  const code = err.code || '';
  const message = err.message || '';

  switch (code) {
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/user-not-found':
      return 'No account registered with this email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please log in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Google sign-in popup was blocked by your browser. Please allow popups for this site.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet connection.';
    case 'auth/too-many-requests':
      return 'Access temporarily blocked due to multiple failed attempts. Please try again later or reset your password.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact your system administrator.';
    default:
      if (message.includes('API key not valid')) {
        return 'Firebase API key is not configured in .env. Please configure VITE_FIREBASE_API_KEY.';
      }
      return message.replace(/^Firebase:\s*/, '');
  }
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null); // 'teacher' | 'student' | null
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [authNotice, setAuthNotice] = useState(null);

  // Configure apiClient to inject the active Firebase ID token
  useEffect(() => {
    setAuthTokenProvider(async () => {
      if (!auth.currentUser) return null;
      return auth.currentUser.getIdToken();
    });
  }, []);

  /**
   * Verify token with Express backend and obtain authorized role claims.
   */
  const verifySessionWithBackend = useCallback(async (firebaseUser) => {
    if (!firebaseUser) {
      setUserRole(null);
      setUserProfile(null);
      return null;
    }

    try {
      const idToken = await firebaseUser.getIdToken();
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001';

      const res = await fetch(`${apiUrl}/api/auth/verify-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          idToken,
          email: firebaseUser.email,
          emailVerified: firebaseUser.emailVerified,
        }),
      });

      if (!res.ok) {
        throw new Error(`Session verification failed (HTTP ${res.status})`);
      }

      const data = await res.json();
      if (data.success && data.user) {
        // If claims were just assigned by backend, refresh token on client
        if (data.requiresTokenRefresh) {
          await firebaseUser.getIdToken(true);
        }

        setUserRole(data.user.role);
        setUserProfile(data.user);
        return data.user;
      }
      throw new Error(data.error || 'Failed to verify session profile.');
    } catch (err) {
      console.warn('[SmartQ Auth] Backend session verification warning:', err.message);

      // Local fallback in case backend is offline:
      // Strictly enforce role by email
      const userEmail = (firebaseUser.email || '').toLowerCase().trim();
      const fallbackRole = userEmail === PRIMARY_TEACHER_EMAIL ? 'teacher' : 'student';

      const fallbackProfile = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        role: fallbackRole,
        emailVerified: firebaseUser.emailVerified,
        displayName: firebaseUser.displayName || '',
        photoURL: firebaseUser.photoURL || '',
      };

      setUserRole(fallbackRole);
      setUserProfile(fallbackProfile);
      return fallbackProfile;
    }
  }, []);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
      setLoading(true);
      setCurrentUser(firebaseUser);

      if (firebaseUser) {
        await verifySessionWithBackend(firebaseUser);
      } else {
        setUserRole(null);
        setUserProfile(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, [verifySessionWithBackend]);

  /**
   * Log in with Email and Password
   * @param {string} email
   * @param {string} password
   * @param {'teacher' | 'student'} intendedPortal - Which login button was pressed
   */
  const loginWithEmail = async (email, password, intendedPortal = 'student') => {
    setAuthError(null);
    setAuthNotice(null);

    if (!isFirebaseConfigured) {
      const errMsg = 'Firebase Authentication is not configured. Please add VITE_FIREBASE_* keys to .env.';
      setAuthError(errMsg);
      throw new Error(errMsg);
    }

    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const profile = await verifySessionWithBackend(credential.user);

      // Verify portal compatibility
      const normalizedEmail = (credential.user.email || '').toLowerCase().trim();
      const isActualTeacher = normalizedEmail === PRIMARY_TEACHER_EMAIL;

      if (intendedPortal === 'teacher' && !isActualTeacher) {
        setAuthNotice(
          'Notice: This account is registered as a Student. Access to the Teacher Studio is restricted to authorized faculty.'
        );
      }

      // Check teacher email verification requirement
      if (isActualTeacher && !credential.user.emailVerified) {
        setAuthNotice(
          'Teacher Notice: Email verification is required. Please check your inbox or click resend to verify your account.'
        );
      }

      return profile;
    } catch (err) {
      const friendlyMsg = normalizeAuthError(err);
      setAuthError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  };

  /**
   * Register a new Student account with Email and Password
   */
  const registerStudentWithEmail = async (email, password, displayName = '') => {
    setAuthError(null);
    setAuthNotice(null);

    if (!isFirebaseConfigured) {
      const errMsg = 'Firebase Authentication is not configured. Please add VITE_FIREBASE_* keys to .env.';
      setAuthError(errMsg);
      throw new Error(errMsg);
    }

    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);

      if (displayName) {
        await updateProfile(credential.user, { displayName });
      }

      // Send verification email
      try {
        await sendEmailVerification(credential.user);
        setAuthNotice('Registration successful! A verification email has been sent to your address.');
      } catch (verifyErr) {
        console.warn('[SmartQ Auth] Could not send verification email:', verifyErr.message);
      }

      const profile = await verifySessionWithBackend(credential.user);
      return profile;
    } catch (err) {
      const friendlyMsg = normalizeAuthError(err);
      setAuthError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  };

  /**
   * Log in or register using Google Sign-In
   * @param {'teacher' | 'student'} intendedPortal
   */
  const loginWithGoogle = async (intendedPortal = 'student') => {
    setAuthError(null);
    setAuthNotice(null);

    if (!isFirebaseConfigured) {
      const errMsg = 'Firebase Authentication is not configured. Please add VITE_FIREBASE_* keys to .env.';
      setAuthError(errMsg);
      throw new Error(errMsg);
    }

    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const profile = await verifySessionWithBackend(credential.user);

      const normalizedEmail = (credential.user.email || '').toLowerCase().trim();
      const isActualTeacher = normalizedEmail === PRIMARY_TEACHER_EMAIL;

      if (intendedPortal === 'teacher' && !isActualTeacher) {
        setAuthNotice(
          'Notice: This Google account is assigned the Student role. Only authorized faculty may enter the Teacher Studio.'
        );
      }

      return profile;
    } catch (err) {
      const friendlyMsg = normalizeAuthError(err);
      setAuthError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  };

  /**
   * Send Password Reset Email
   */
  const sendPasswordReset = async (email) => {
    setAuthError(null);
    setAuthNotice(null);

    if (!email) {
      setAuthError('Please enter your email address to reset your password.');
      throw new Error('Please enter your email address.');
    }

    try {
      await sendPasswordResetEmail(auth, email.trim());
      setAuthNotice('Password reset link sent! Please check your email inbox.');
      return true;
    } catch (err) {
      const friendlyMsg = normalizeAuthError(err);
      setAuthError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  };

  /**
   * Resend Email Verification to Current User
   */
  const resendEmailVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthNotice('Verification email resent! Please check your inbox.');
    } catch (err) {
      const friendlyMsg = normalizeAuthError(err);
      setAuthError(friendlyMsg);
    }
  };

  /**
   * Log Out
   */
  const logout = async () => {
    try {
      await signOut(auth);
      setCurrentUser(null);
      setUserRole(null);
      setUserProfile(null);
      setAuthError(null);
      setAuthNotice(null);
      try {
        sessionStorage.removeItem('smartq_active_view');
        sessionStorage.removeItem('smartq_normalized_doc');
        sessionStorage.removeItem('smartq_result');
      } catch {
        // ignore
      }
    } catch (err) {
      console.error('[SmartQ Auth] Logout error:', err.message);
    }
  };

  /**
   * Manually force a token and session refresh
   */
  const refreshSession = async () => {
    if (auth.currentUser) {
      await auth.currentUser.getIdToken(true);
      await verifySessionWithBackend(auth.currentUser);
    }
  };

  const value = {
    currentUser,
    userRole,
    userProfile,
    loading,
    authError,
    authNotice,
    isFirebaseConfigured,
    setAuthError,
    setAuthNotice,
    loginWithEmail,
    registerStudentWithEmail,
    loginWithGoogle,
    sendPasswordReset,
    resendEmailVerification,
    logout,
    refreshSession,
    PRIMARY_TEACHER_EMAIL,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
