/**
 * StudentWorkspacePlaceholder.jsx
 * SmartQ — Temporary Student Landing Page
 *
 * Implements the mandatory placeholder for authenticated Student users:
 * - Displays: "Student Workspace"
 * - Displays: "Your SmartQ student workspace is being prepared."
 * - Displays: Student account email
 * - Displays: Student role indicator
 * - Displays: Logout button
 *
 * Strictly adheres to project constraint: Does NOT implement full student features
 * until future design requirements are provided.
 */

import React from 'react';
import {
  GraduationCap,
  LogOut,
  Mail,
  Shield,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function StudentWorkspacePlaceholder() {
  const { currentUser, userProfile, logout } = useAuth();

  const studentEmail = userProfile?.email || currentUser?.email || 'student@smartq.in';
  const displayName = userProfile?.displayName || currentUser?.displayName || studentEmail.split('@')[0];

  return (
    <div className="min-h-screen bg-[#090808] text-white flex flex-col justify-between selection:bg-[#C91F32]/40 selection:text-white font-sans">
      {/* Top Header */}
      <header className="px-6 sm:px-10 py-5 flex items-center justify-between border-b border-[rgba(210,170,150,0.12)] bg-[#090808]/90 backdrop-blur-md sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <img
            src="/design-assets/smartq-brand-logo.png"
            alt="SmartQ"
            className="h-8 w-auto object-contain"
          />
          <span className="hidden sm:inline-block text-xs font-mono text-[#B9B0A8] uppercase tracking-wider pl-2 border-l border-[rgba(210,170,150,0.2)]">
            Student Portal
          </span>
        </div>

        {/* User Identity & Logout Action */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#171313] border border-[rgba(210,170,150,0.18)]">
            <div className="w-2 h-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
            <span className="text-xs text-[#F1E7D8] font-medium font-mono">{studentEmail}</span>
            <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-[#10B981]/20 text-[#10B981] font-bold border border-[#10B981]/30">
              Student
            </span>
          </div>

          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 rounded-xl bg-[#171313] hover:bg-red-950/40 border border-[rgba(210,170,150,0.18)] hover:border-red-800/60 text-xs text-[#F1E7D8] hover:text-red-300 font-medium cursor-pointer transition-all flex items-center gap-2 shadow-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Centerpiece Content */}
      <main className="flex-1 flex items-center justify-center p-6 relative">
        {/* Ambient Radial Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[350px] bg-[#C91F32]/10 blur-[120px] pointer-events-none rounded-full" />

        <div className="w-full max-w-xl relative z-10 text-center space-y-6">
          {/* Status Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#171313] border border-[rgba(210,170,150,0.2)] text-xs font-mono text-[#F1E7D8] shadow-inner">
            <span className="w-2 h-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
            <span>Verified Student Account</span>
          </div>

          {/* Icon Box */}
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-b from-[#1C1414] to-[#120D0D] border border-[rgba(210,170,150,0.22)] shadow-[0_12px_36px_rgba(0,0,0,0.7)] flex items-center justify-center text-[#EF3445] mx-auto">
            <GraduationCap className="w-10 h-10 stroke-[1.8]" />
          </div>

          {/* Core Headings Required by Specification */}
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-bold font-serif text-white tracking-tight">
              Student Workspace
            </h1>
            <p className="text-base sm:text-lg text-[#F1E7D8]/90 font-serif italic max-w-md mx-auto">
              &quot;Your SmartQ student workspace is being prepared.&quot;
            </p>
            <p className="text-xs sm:text-[13px] text-[#B9B0A8] max-w-lg mx-auto leading-relaxed font-sans">
              Welcome, <strong className="text-white">{displayName}</strong>. You have authenticated with the Student role. When student features are enabled by your institution, your assigned subjects, conceptual revision notes, and exam practice materials will appear here.
            </p>
          </div>

          {/* Account Details Card */}
          <div className="rounded-2xl bg-[#171313]/90 backdrop-blur-md border border-[rgba(210,170,150,0.18)] p-6 shadow-[0_16px_40px_rgba(0,0,0,0.6)] text-left space-y-4 max-w-md mx-auto">
            <div className="text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-[rgba(210,170,150,0.14)] flex items-center justify-between">
              <span>Account Credentials</span>
              <span className="text-[10px] font-mono text-[#10B981]">Active Session</span>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="flex items-center justify-between text-[#B9B0A8]">
                <span className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#EF3445]" />
                  <span>Account Email:</span>
                </span>
                <span className="text-white font-semibold truncate max-w-[200px]">{studentEmail}</span>
              </div>

              <div className="flex items-center justify-between text-[#B9B0A8]">
                <span className="flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Authorized Role:</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#10B981]/20 border border-[#10B981]/30 text-[#10B981] font-bold">
                  Role: Student
                </span>
              </div>

              <div className="flex items-center justify-between text-[#B9B0A8]">
                <span className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#B9B0A8]" />
                  <span>Portal Access:</span>
                </span>
                <span className="text-[#F1E7D8]">Student Staging Environment</span>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={logout}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1C1414] hover:bg-red-950/40 border border-[rgba(210,170,150,0.2)] hover:border-red-800/60 text-xs text-[#F1E7D8] hover:text-white font-medium cursor-pointer transition-all flex items-center justify-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out of Student Account</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Footer Branding */}
      <footer className="px-6 py-4 text-center text-[11px] text-[#B9B0A8]/60 border-t border-[rgba(210,170,150,0.1)]">
        SmartQ Student Learning Portal · Session Secured via Firebase Authentication
      </footer>
    </div>
  );
}
