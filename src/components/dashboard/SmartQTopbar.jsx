import React, { useState } from 'react';
import { LayoutGrid, Search, ChevronDown, Menu, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import InstallAppButton from '../pwa/InstallAppButton';

/**
 * SmartQTopbar.jsx
 * Top Navigation bar matching the reference:
 * - Left: 4-square grid icon, "Workspace / Overview" breadcrumb
 * - Center: Search bar ("Search modules, topics, notes...")
 * - Right: "AI Model Connected" green pill badge + Profile avatar with dropdown & Sign Out
 */
export default function SmartQTopbar({
  activeView = 'dashboard',
  onToggleMobile,
  onSearch,
}) {
  const [searchValue, setSearchValue] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const { userProfile, currentUser, logout, userRole } = useAuth();

  const userEmail = userProfile?.email || currentUser?.email || 'ajithuded78@gmail.com';
  const initial = (userProfile?.displayName || userEmail)[0]?.toUpperCase() || 'A';

  const viewTitles = {
    dashboard: 'Overview',
    upload: 'Upload PDFs',
    study: 'Study Material',
    notes: 'Simple Notes',
    generate: 'Generate Paper',
    questions: 'Review Questions',
    preview: 'Print Preview',
    quizzes: 'MCQ Practice',
    classroom: 'Classroom & Marks',
    'teacher-materials': 'Teacher Materials',
    'student-quizzes': 'Attend Quizzes',
    mapping: 'CO/PO Mapping',
    export: 'Export',
    settings: 'Settings',
  };

  const currentTitle = viewTitles[activeView] || 'Overview';

  return (
    <header className="h-[64px] bg-[#090808] border-b border-[rgba(210,170,150,0.12)] flex items-center justify-between px-3 sm:px-6 shrink-0 print:hidden select-none z-30">
      {/* Left: Mobile Trigger & Workspace Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
        {/* Mobile Hamburger */}
        {onToggleMobile && (
          <button
            type="button"
            onClick={onToggleMobile}
            className="md:hidden text-[#B9B0A8] hover:text-white p-1 rounded hover:bg-white/5 transition-colors cursor-pointer shrink-0"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        {/* 4-square grid icon */}
        <div className="hidden xs:flex items-center justify-center text-[#F1E7D8] shrink-0">
          <LayoutGrid className="w-5 h-5 stroke-[1.8]" />
        </div>

        {/* Breadcrumb: Workspace / Overview */}
        <nav className="flex items-center text-xs sm:text-sm font-sans min-w-0">
          <span className="text-[#F1E7D8] font-medium hidden sm:inline">Workspace</span>
          <span className="mx-1.5 sm:mx-2 text-[#716B66] hidden sm:inline">/</span>
          <span className="text-[#EF3445] font-semibold truncate max-w-[130px] xs:max-w-[180px] sm:max-w-none">{currentTitle}</span>
        </nav>
      </div>

      {/* Center: Search Bar */}
      <div className="hidden md:flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-[#141011] border border-[rgba(210,170,150,0.22)] focus-within:border-[rgba(239,52,69,0.6)] focus-within:shadow-[0_0_12px_rgba(201,31,50,0.25)] transition-all w-80 lg:w-[430px]">
        <Search className="w-4 h-4 text-[#B9B0A8] shrink-0 stroke-[2]" />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => {
            setSearchValue(e.target.value);
            onSearch && onSearch(e.target.value);
          }}
          placeholder="Search modules, topics, notes..."
          className="bg-transparent text-xs text-white placeholder-[#B9B0A8] outline-none w-full font-sans"
        />
      </div>

      {/* Right: Install App, AI Model Status & Profile Avatar */}
      <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
        <InstallAppButton />

        {/* AI Model Connected Pill Badge */}
        <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 rounded-full bg-[#0A1812]/90 border border-[rgba(25,185,120,0.45)] text-[11px] sm:text-[12px] font-medium text-[#19B978] shadow-[0_0_10px_rgba(25,185,120,0.15)]">
          <span className="w-2 h-2 rounded-full bg-[#19B978] shadow-[0_0_8px_#19B978] animate-pulse shrink-0" />
          <span className="tracking-wide hidden xs:inline">AI Model Connected</span>
          <span className="tracking-wide xs:hidden">Online</span>
        </div>

        {/* Vertical divider */}
        <div className="h-5 w-px bg-[rgba(210,170,150,0.2)] hidden sm:block" />

        {/* Profile Avatar Control */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-1.5 p-0.5 rounded-full hover:opacity-90 transition-opacity cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#8E1C27] to-[#4A0E15] border border-[rgba(239,52,69,0.5)] flex items-center justify-center text-white font-semibold text-sm shadow-[0_0_10px_rgba(201,31,50,0.3)]">
              {initial}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#B9B0A8]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-[#171313] border border-[rgba(210,170,150,0.25)] rounded-2xl p-2.5 shadow-2xl z-40 text-xs space-y-2">
              <div className="px-3 py-2 border-b border-[rgba(210,170,150,0.12)] space-y-1">
                <div className="flex items-center gap-1.5 text-[#EF3445] font-bold text-[11px] font-mono uppercase tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{userRole === 'teacher' ? 'Faculty Workspace' : 'Student Portal'}</span>
                </div>
                <span className="block font-medium text-white truncate font-mono text-[11.5px]">{userEmail}</span>
              </div>

              <div className="px-3 py-1 space-y-1 text-[#B9B0A8]">
                <div className="flex items-center justify-between text-[11px]">
                  <span>AI Engine:</span>
                  <span className="text-white font-medium">Groq LLaMA 3.3</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span>Status:</span>
                  <span className="text-[#19B978] font-medium">Verified Online</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[rgba(210,170,150,0.12)]">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    logout();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#221516] hover:bg-red-950/60 border border-[rgba(239,52,69,0.3)] text-red-200 hover:text-white font-medium cursor-pointer transition-all flex items-center justify-between text-xs"
                >
                  <span>Sign Out</span>
                  <LogOut className="w-3.5 h-3.5 text-[#EF3445]" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
