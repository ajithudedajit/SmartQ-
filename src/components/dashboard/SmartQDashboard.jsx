import React from 'react';
import { FileText, BookOpen, FilePlus, Target, Share2, Layers, Inbox, Award } from 'lucide-react';
import DashboardHero from './DashboardHero';
import FeatureShortcutCard from './FeatureShortcutCard';
import StudyMaterialPanel from './StudyMaterialPanel';
import RecentActivityPanel from './RecentActivityPanel';
import CreateAssessmentPanel from './CreateAssessmentPanel';
import StudyNotesGeneratorPanel from './StudyNotesGeneratorPanel';

/**
 * SmartQDashboard.jsx
 * The complete approved SmartQ Dashboard view:
 * 1. Hero Section: Editorial typography + original 3D hero artwork
 * 2. Feature Cards: Role-aware shortcuts with exact proportions & active crimson glow
 * 3. Bottom Panels: 3-column arrangement (Study Material, Recent Activity, and Role Action Panel)
 */
export default function SmartQDashboard({
  onNavigate,
  file,
  normalizedDoc,
  result,
  hasExtraction,
  hasQuestions,
  userRole = 'teacher',
}) {
  const isStudent = userRole === 'student';

  const teacherFeatureCards = [
    {
      id: 'upload',
      title: 'Upload PDF',
      subtitle: 'Add notes or study material',
      icon: FileText,
      isActive: true,
    },
    {
      id: 'notes',
      title: 'Simple Notes',
      subtitle: 'Concise notes with diagrams',
      icon: BookOpen,
      isActive: false,
    },
    {
      id: 'generate',
      title: 'Question Paper',
      subtitle: 'VTU / IA / Final pattern',
      icon: FilePlus,
      isActive: false,
    },
    {
      id: 'quizzes',
      title: 'MCQ Practice',
      subtitle: 'Topic-wise quiz & self-test',
      icon: Target,
      isActive: false,
    },
    {
      id: 'mapping',
      title: 'CO / PO Mapping',
      subtitle: "Outcome & Bloom's alignment",
      icon: Share2,
      isActive: false,
    },
  ];

  const studentFeatureCards = [
    {
      id: 'upload',
      title: 'Upload PDF',
      subtitle: 'Add notes or study material',
      icon: FileText,
      isActive: true,
    },
    {
      id: 'study',
      title: 'Study Material',
      subtitle: 'Browse extracted syllabus modules',
      icon: Layers,
      isActive: false,
    },
    {
      id: 'notes',
      title: 'Simple Notes',
      subtitle: 'Concise notes with diagrams',
      icon: BookOpen,
      isActive: false,
    },
    {
      id: 'teacher-materials',
      title: 'Teacher Materials',
      subtitle: 'Notes & papers from faculty',
      icon: Inbox,
      isActive: false,
    },
    {
      id: 'student-quizzes',
      title: 'Attend Quizzes',
      subtitle: 'Live tests & view your marks',
      icon: Award,
      isActive: false,
    },
  ];

  const featureCards = isStudent ? studentFeatureCards : teacherFeatureCards;

  return (
    <div className="w-full min-h-full bg-[#090808] text-white flex flex-col justify-between select-none">
      {/* 1. Hero Section */}
      <DashboardHero onNavigate={onNavigate} userRole={userRole} />

      {/* 2. Main Content Body: Feature Cards & Bottom Panels */}
      <div className="px-3.5 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4 sm:space-y-5">
        {/* Feature Shortcut Cards */}
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {featureCards.map((card) => (
            <FeatureShortcutCard
              key={card.id}
              id={card.id}
              title={card.title}
              subtitle={card.subtitle}
              icon={card.icon}
              isActive={card.isActive}
              onClick={() => onNavigate(card.id)}
            />
          ))}
        </div>

        {/* Three Bottom Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Panel 1: Study Material (Col 1-4) */}
          <div className="lg:col-span-4">
            <StudyMaterialPanel
              onNavigate={onNavigate}
              file={file}
              normalizedDoc={normalizedDoc}
              userRole={userRole}
            />
          </div>

          {/* Panel 2: Recent Activity (Col 5-8) */}
          <div className="lg:col-span-4">
            <RecentActivityPanel
              onNavigate={onNavigate}
              file={file}
              userRole={userRole}
            />
          </div>

          {/* Panel 3: Action Panel (Col 9-12) */}
          <div className="lg:col-span-4">
            {isStudent ? (
              <StudyNotesGeneratorPanel
                onNavigate={onNavigate}
                normalizedDoc={normalizedDoc}
              />
            ) : (
              <CreateAssessmentPanel
                onNavigate={onNavigate}
                normalizedDoc={normalizedDoc}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
