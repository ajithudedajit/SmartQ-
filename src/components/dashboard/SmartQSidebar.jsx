import React from 'react';
import {
  Home,
  Upload,
  BookOpen,
  Layers,
  FilePlus,
  FileEdit,
  Printer,
  Target,
  Share2,
  ExternalLink,
  Settings,
  X,
  Award,
  Inbox,
} from 'lucide-react';

/**
 * SmartQSidebar.jsx
 * Left navigation sidebar matching the approved reference:
 * - SmartQ graduation cap branding + "Academic Question & Assessment Platform"
 * - Clear, visible separating border line (border-r) separating sidebar from dashboard
 * - Navigation links in scrollable container
 * - Settings placed at the very end of the scrollable list (visible when scrolled to end)
 * - Zero background image on Settings (sidebar-wave removed)
 */
export default function SmartQSidebar({
  activeView = 'dashboard',
  onNavigate,
  onReturnHome,
  mobileOpen = false,
  onCloseMobile,
  userRole = 'teacher',
}) {
  const isStudent = userRole === 'student';

  const studentNavItems = [
    { id: 'dashboard', label: 'Overview', icon: Home },
    { id: 'upload', label: 'Upload PDFs', icon: Upload },
    { id: 'study', label: 'Study Material', icon: BookOpen },
    { id: 'notes', label: 'Simple Notes', icon: Layers },
    { id: 'teacher-materials', label: 'Teacher Materials', icon: Inbox },
    { id: 'student-quizzes', label: 'Attend Quizzes', icon: Award },
  ];

  const teacherNavItems = [
    { id: 'dashboard', label: 'Overview', icon: Home },
    { id: 'upload', label: 'Upload PDFs', icon: Upload },
    { id: 'study', label: 'Study Material', icon: BookOpen },
    { id: 'notes', label: 'Simple Notes', icon: Layers },
    { id: 'generate', label: 'Generate Paper', icon: FilePlus },
    { id: 'questions', label: 'Review Questions', icon: FileEdit },
    { id: 'preview', label: 'Print Preview', icon: Printer },
    { id: 'quizzes', label: 'MCQ Practice', icon: Target },
    { id: 'classroom', label: 'Classroom & Marks', icon: Award },
    { id: 'mapping', label: 'CO/PO Mapping', icon: Share2 },
    { id: 'export', label: 'Export', icon: ExternalLink },
  ];

  const navItems = isStudent ? studentNavItems : teacherNavItems;

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/80 z-40 md:hidden backdrop-blur-xs"
        />
      )}

      <aside
        className={`fixed md:sticky md:top-0 inset-y-0 left-0 z-50 w-[254px] bg-[#090808] border-r border-[rgba(210,170,150,0.26)] shadow-[1px_0_0_0_rgba(210,170,150,0.12)] flex flex-col h-screen md:self-start shrink-0 print:hidden select-none transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
        style={{ height: '100vh', position: undefined }}
      >
        {/* Brand Header */}
        <div className="pt-6 px-5 pb-3 shrink-0">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onReturnHome && onReturnHome();
                onCloseMobile && onCloseMobile();
              }}
              className="flex items-center hover:opacity-90 transition-opacity cursor-pointer text-left"
              title="SmartQ Platform"
            >
              <img
                src="/design-assets/smartq-brand-logo.png"
                alt="SmartQ"
                className="h-8 w-auto object-contain"
              />
            </button>

            {/* Mobile close button */}
            <button
              type="button"
              onClick={onCloseMobile}
              className="md:hidden text-[#B9B0A8] hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Subtitle */}
          <p className="text-[12.5px] font-sans font-medium text-[#F1E7D8] leading-[1.35] mt-2.5">
            {isStudent ? (
              <>
                Student Learning
                <br />
                Workspace
              </>
            ) : (
              <>
                Academic Question &amp;
                <br />
                Assessment Platform
              </>
            )}
          </p>

          {/* Horizontal Divider */}
          <div className="h-px bg-gradient-to-r from-transparent via-[rgba(210,170,150,0.22)] to-transparent mt-3" />
        </div>

        {/* Navigation Links List (Scrollable, with Settings placed at the very end) */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto pb-8 scrollbar-thin scrollbar-thumb-[#292022]">
          {navItems.map(({ id, label, icon: Icon }) => {
            const isActive = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onNavigate(id);
                  onCloseMobile && onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-sans transition-all duration-150 cursor-pointer text-left ${
                  isActive
                    ? 'bg-gradient-to-r from-[#7E1523] via-[#4D0E16] to-[#29080D] border border-[rgba(239,52,69,0.7)] shadow-[0_0_14px_rgba(201,31,50,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)] text-white font-medium'
                    : 'text-[#F1E7D8]/90 hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 stroke-[2] ${
                    isActive ? 'text-white' : 'text-[#F1E7D8]'
                  }`}
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}

          {/* Settings Nav Item: Teacher Only */}
          {!isStudent && (
            <div className="pt-3 mt-3 border-t border-[rgba(210,170,150,0.18)]">
              <button
                type="button"
                onClick={() => {
                  onNavigate('settings');
                  onCloseMobile && onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-sans transition-all duration-150 cursor-pointer text-left ${
                  activeView === 'settings'
                    ? 'bg-gradient-to-r from-[#7E1523] via-[#4D0E16] to-[#29080D] border border-[rgba(239,52,69,0.7)] shadow-[0_0_14px_rgba(201,31,50,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)] text-white font-medium'
                    : 'text-[#F1E7D8]/90 hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Settings
                  className={`w-[18px] h-[18px] shrink-0 stroke-[2] ${
                    activeView === 'settings' ? 'text-white' : 'text-[#F1E7D8]'
                  }`}
                />
                <span className="truncate">Settings</span>
              </button>
            </div>
          )}
        </nav>
      </aside>
    </>
  );
}
