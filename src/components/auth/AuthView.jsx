/**
 * AuthView.jsx — SmartQ Dedicated Teacher and Student Authentication Portal
 *
 * Implements:
 * - Teacher Login Experience
 * - Student Login Experience
 * - Student Account Registration
 * - Password Reset Modal
 * - Google Sign-In with popup
 * - Show/Hide password toggle
 * - Error and notice alerts
 * - Matches the SmartQ dark academic design language:
 *   #090808, #120D0D, #171313, #3B1016, #C91F32, #EF3445, #F1E7D8, #B9B0A8
 */

import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  GraduationCap,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  KeyRound,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function AuthView({ initialMode = 'teacher', onReturnHome }) {
  // Modes: 'teacher' | 'student' | 'register_teacher' | 'register_student' | 'forgot_password'
  const [mode, setMode] = useState(initialMode);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);

  const {
    loginWithEmail,
    registerStudentWithEmail,
    loginWithGoogle,
    sendPasswordReset,
    authError,
    authNotice,
    setAuthError,
    setAuthNotice,
    isFirebaseConfigured,
  } = useAuth();

  // Clear errors and form fields when switching modes
  const switchMode = (newMode) => {
    setAuthError(null);
    setAuthNotice(null);
    setResetEmailSent(false);
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setDisplayName('');
    setMode(newMode);
  };

  // Form submission handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    if (!email) {
      setAuthError('Please enter your email address.');
      return;
    }

    if (mode === 'forgot_password') {
      try {
        setSubmitting(true);
        await sendPasswordReset(email);
        setResetEmailSent(true);
      } catch {
        // handled in context
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setAuthError('Please enter your password.');
      return;
    }

    if (mode === 'register_student' || mode === 'register_teacher') {
      if (password.length < 6) {
        setAuthError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('Passwords do not match. Please re-enter.');
        return;
      }

      const targetPortal = mode === 'register_teacher' ? 'teacher' : 'student';
      try {
        setSubmitting(true);
        await registerStudentWithEmail(email, password, displayName, targetPortal);
      } catch {
        // handled in context
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Login mode ('teacher' or 'student')
    try {
      setSubmitting(true);
      await loginWithEmail(email, password, mode);
    } catch {
      // handled in context
    } finally {
      setSubmitting(false);
    }
  };

  // Google sign in handler
  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthNotice(null);

    const intendedPortal =
      mode === 'teacher' || mode === 'register_teacher' ? 'teacher' : 'student';
    try {
      setSubmitting(true);
      await loginWithGoogle(intendedPortal);
    } catch {
      // handled in context
    } finally {
      setSubmitting(false);
    }
  };

  const isTeacherMode = mode === 'teacher';
  const isTeacherPortal = mode === 'teacher' || mode === 'register_teacher';
  const isRegisterMode = mode === 'register_student' || mode === 'register_teacher';
  const isForgotPasswordMode = mode === 'forgot_password';

  return (
    <div className="min-h-screen bg-[#090808] text-white flex flex-col justify-between selection:bg-[#C91F32]/40 selection:text-white font-sans">
      {/* Top Navigation Bar */}
      <header className="px-3 sm:px-10 py-3.5 sm:py-5 flex items-center justify-between border-b border-[rgba(210,170,150,0.12)] bg-[#090808]/90 backdrop-blur-md sticky top-0 z-20">
        <button
          type="button"
          onClick={onReturnHome}
          className="flex items-center gap-2 sm:gap-3 hover:opacity-90 transition-opacity cursor-pointer text-left"
          title="Return to Home"
        >
          <img
            src="/design-assets/smartq-brand-logo.png"
            alt="SmartQ"
            className="h-7 sm:h-8 w-auto object-contain"
          />
          <span className="hidden sm:inline-block text-xs font-mono text-[#B9B0A8] uppercase tracking-wider pl-2 border-l border-[rgba(210,170,150,0.2)]">
            Academic Examination Platform
          </span>
        </button>

        {/* Portal Switcher Pill */}
        <div className="flex items-center bg-[#171313] p-1 rounded-xl border border-[rgba(210,170,150,0.16)] text-xs">
          <button
            type="button"
            onClick={() => switchMode('teacher')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              isTeacherPortal
                ? 'bg-gradient-to-r from-[#7E1523] via-[#4D0E16] to-[#29080D] border border-[rgba(239,52,69,0.7)] text-white font-semibold shadow-[0_0_12px_rgba(201,31,50,0.4)]'
                : 'text-[#B9B0A8] hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#EF3445]" />
            <span><span className="hidden xs:inline">Teacher </span>Portal</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('student')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              !isTeacherPortal && !isForgotPasswordMode
                ? 'bg-gradient-to-r from-[#7E1523] via-[#4D0E16] to-[#29080D] border border-[rgba(239,52,69,0.7)] text-white font-semibold shadow-[0_0_12px_rgba(201,31,50,0.4)]'
                : 'text-[#B9B0A8] hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 text-[#EF3445]" />
            <span><span className="hidden xs:inline">Student </span>Portal</span>
          </button>
        </div>
      </header>

      {/* Main Form Centerpiece */}
      <main className="flex-1 flex items-center justify-center p-3 sm:p-8 relative">
        {/* Subtle Ambient Radial Lighting */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[350px] bg-[#C91F32]/10 blur-[110px] pointer-events-none rounded-full" />

        <div className="w-full max-w-md relative z-10">
          {/* Main Auth Card */}
          <div className="rounded-2xl bg-[#171313]/95 backdrop-blur-xl border border-[rgba(210,170,150,0.18)] p-5 sm:p-9 shadow-[0_20px_50px_rgba(0,0,0,0.8)] space-y-5 sm:space-y-6">
            {/* Header Titles */}
            <div className="space-y-1.5 text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#3B1016]/40 border border-[#C91F32]/40 text-xs font-mono text-[#EF3445] mb-1">
                {isTeacherMode ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Teacher Workspace</span>
                  </>
                ) : mode === 'register_teacher' ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Teacher Registration</span>
                  </>
                ) : mode === 'register_student' ? (
                  <>
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Student Registration</span>
                  </>
                ) : isForgotPasswordMode ? (
                  <>
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Account Recovery</span>
                  </>
                ) : (
                  <>
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Student Workspace</span>
                  </>
                )}
              </div>

              <h1 className="text-2xl sm:text-[26px] font-bold font-serif text-white tracking-tight">
                {isTeacherMode
                  ? 'Teacher Login'
                  : mode === 'register_teacher'
                  ? 'Create Teacher Account'
                  : mode === 'register_student'
                  ? 'Create Student Account'
                  : isForgotPasswordMode
                  ? 'Reset Your Password'
                  : 'Student Login'}
              </h1>

              <p className="text-xs text-[#B9B0A8] max-w-xs mx-auto leading-relaxed">
                {isTeacherMode
                  ? 'Sign in with any email to access document extraction, question paper generation, and live quiz marks.'
                  : mode === 'register_teacher'
                  ? 'Register with any email to access the Teacher Studio, notes sharing, and quiz management.'
                  : mode === 'register_student'
                  ? 'Register with any email to access syllabus study materials, shared notes, and live quizzes.'
                  : isForgotPasswordMode
                  ? 'Enter your account email to receive a secure password reset link.'
                  : 'Sign in with any email to access your student workspace, teacher materials, and live quizzes.'}
              </p>
            </div>

            {/* Firebase Pre-Configuration Warning */}
            {!isFirebaseConfigured && (
              <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-600/50 text-xs text-amber-200 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-400" />
                  <span>Firebase Keys Pending in .env</span>
                </div>
                <p className="text-[11px] text-amber-300/80 leading-relaxed">
                  Add <code className="font-mono text-white">VITE_FIREBASE_API_KEY</code>,{' '}
                  <code className="font-mono text-white">VITE_FIREBASE_AUTH_DOMAIN</code>, and{' '}
                  <code className="font-mono text-white">VITE_FIREBASE_PROJECT_ID</code> to your root{' '}
                  <code className="font-mono text-white">.env</code> file.
                </p>
              </div>
            )}

            {/* Error Banner */}
            {authError && (
              <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-800/60 text-xs text-red-200 flex items-start gap-2.5 animate-in fade-in shadow-inner">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{authError}</span>
              </div>
            )}

            {/* Notice / Informational Banner */}
            {authNotice && (
              <div className="p-3.5 rounded-xl bg-[#121A15] border border-[#10B981]/40 text-xs text-emerald-200 flex items-start gap-2.5 animate-in fade-in shadow-inner">
                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                <span className="leading-relaxed">{authNotice}</span>
              </div>
            )}

            {/* Google Authentication Button */}
            {!isForgotPasswordMode && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#120D0D] hover:bg-[#1C1414] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] font-medium flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {/* Official Google G Logo */}
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>
                    {isTeacherPortal
                      ? 'Continue as Teacher with Google'
                      : isRegisterMode
                      ? 'Sign up with Google'
                      : 'Continue with Google'}
                  </span>
                </button>

                {/* Centered Divider */}
                <div className="flex items-center gap-3 my-4">
                  <div className="flex-1 h-px bg-[rgba(210,170,150,0.18)]" />
                  <span className="text-[11px] font-mono uppercase text-[#B9B0A8]/70 shrink-0 select-none">
                    or continue with email
                  </span>
                  <div className="flex-1 h-px bg-[rgba(210,170,150,0.18)]" />
                </div>
              </div>
            )}

            {/* Email/Password Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Optional Display Name for Student Registration */}
              {isRegisterMode && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#F1E7D8] block">Full Name</label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-[#B9B0A8]/70 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full bg-[#120D0D] border border-[rgba(210,170,150,0.22)] focus:border-[#EF3445] rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-[#B9B0A8]/40 outline-none transition-all"
                    />
                  </div>
                </div>
              )}

              {/* Email Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#F1E7D8] block">
                  {isTeacherPortal ? 'Faculty Email Address' : 'Student Email Address'}
                </label>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-[#B9B0A8]/70 absolute left-3 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={isTeacherPortal ? 'faculty@university.edu' : 'student@college.edu'}
                    className="w-full bg-[#120D0D] border border-[rgba(210,170,150,0.22)] focus:border-[#EF3445] rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-[#B9B0A8]/40 outline-none transition-all"
                  />
                </div>
              </div>

              {/* Password Input (Hidden in Forgot Password mode) */}
              {!isForgotPasswordMode && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[#F1E7D8]">Password</label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot_password')}
                      className="text-[11px] text-[#EF3445] hover:text-[#C91F32] cursor-pointer transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-[#B9B0A8]/70 absolute left-3 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-[#120D0D] border border-[rgba(210,170,150,0.22)] focus:border-[#EF3445] rounded-xl pl-9 pr-10 py-2.5 text-xs text-white placeholder-[#B9B0A8]/40 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 text-[#B9B0A8] hover:text-white cursor-pointer"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Confirm Password (Only in Registration Mode) */}
              {isRegisterMode && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#F1E7D8]">Confirm Password</label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-[#B9B0A8]/70 absolute left-3 pointer-events-none" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-[#120D0D] border border-[rgba(210,170,150,0.22)] focus:border-[#EF3445] rounded-xl pl-9 pr-10 py-2.5 text-xs text-white placeholder-[#B9B0A8]/40 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 text-[#B9B0A8] hover:text-white cursor-pointer"
                      title={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#C91F32] via-[#B21B2B] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_20px_rgba(201,31,50,0.5),inset_0_1px_1px_rgba(255,255,255,0.25)] text-white text-xs font-semibold cursor-pointer flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 pt-2.5 mt-2"
              >
                {submitting ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : isForgotPasswordMode ? (
                  <>
                    <Mail className="w-3.5 h-3.5" />
                    <span>Send Reset Email</span>
                  </>
                ) : mode === 'register_teacher' ? (
                  <>
                    <span>Create Teacher Account</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                ) : mode === 'register_student' ? (
                  <>
                    <span>Create Student Account</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                ) : isTeacherMode ? (
                  <>
                    <span>Sign In to Teacher Portal</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>Sign In as Student</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>

            {/* Bottom Switching Navigation Links */}
            <div className="pt-2 border-t border-[rgba(210,170,150,0.12)] space-y-2 text-center text-xs text-[#B9B0A8]">
              {isForgotPasswordMode ? (
                <button
                  type="button"
                  onClick={() => switchMode('student')}
                  className="text-[#EF3445] hover:underline cursor-pointer inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Return to Student Login</span>
                </button>
              ) : isRegisterMode ? (
                <div>
                  <span>
                    {mode === 'register_teacher'
                      ? 'Already have a teacher account? '
                      : 'Already have a student account? '}
                  </span>
                  <button
                    type="button"
                    onClick={() => switchMode(mode === 'register_teacher' ? 'teacher' : 'student')}
                    className="text-[#EF3445] hover:underline font-semibold cursor-pointer"
                  >
                    Log In
                  </button>
                </div>
              ) : isTeacherMode ? (
                <div className="space-y-1.5">
                  <div>
                    <span>Don&apos;t have a teacher account? </span>
                    <button
                      type="button"
                      onClick={() => switchMode('register_teacher')}
                      className="text-[#EF3445] hover:underline font-semibold cursor-pointer"
                    >
                      Create Teacher Account
                    </button>
                  </div>
                  <div>
                    <span>Looking for student materials? </span>
                    <button
                      type="button"
                      onClick={() => switchMode('student')}
                      className="text-[#F1E7D8] hover:text-white underline cursor-pointer"
                    >
                      Switch to Student Portal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div>
                    <span>Don&apos;t have a student account? </span>
                    <button
                      type="button"
                      onClick={() => switchMode('register_student')}
                      className="text-[#EF3445] hover:underline font-semibold cursor-pointer"
                    >
                      Create Student Account
                    </button>
                  </div>
                  <div>
                    <span>Faculty or Administrator? </span>
                    <button
                      type="button"
                      onClick={() => switchMode('teacher')}
                      className="text-[#F1E7D8] hover:text-white underline cursor-pointer"
                    >
                      Teacher Portal Login
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer Branding */}
      <footer className="px-6 py-4 text-center text-[11px] text-[#B9B0A8]/60 border-t border-[rgba(210,170,150,0.1)]">
        SmartQ Academic Assessment &amp; Learning Platform · Role-Based Security Verified
      </footer>
    </div>
  );
}
