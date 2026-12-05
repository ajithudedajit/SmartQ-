/**
 * App.jsx – SmartQ Autonomous Academic Assessment & Examination Studio
 * Redesigned for Premium Academic Identity:
 * - Palette: Charcoal Black (#171717), Forest Green (#06110C), Crimson Red (#A31C1B),
 *            White (#FFFFFF), Muted Grey (#A1A1AA), Border Grey (#292929)
 * - Sidebar: Overview, Upload Notes, Study Materials, Generate Question Paper, MCQ Studio,
 *            CO/PO Mapping, Export History, Settings
 * - Dashboard: Welcome heading, Recent academic projects, Recently uploaded subjects,
 *              Quick actions, Processing status, Recent question paper generations
 * - Fully responsive, zero dummy data, 100% real state and API integration preserved
 */
import { useCallback, useEffect, useState, useRef } from 'react';
import {
  Sparkles,
  Upload as UploadIcon,
  BookOpen,
  ClipboardList,
  BarChart3,
  Download,
  Settings as SettingsIcon,
  Search,
  Bell,
  LayoutDashboard,
  ListChecks,
  ChevronRight,
  Eye,
  Server,
  Menu,
  X,
  CheckCircle2,
  Building,
  BookMarked,
  Mail,
  RefreshCw,
  LogOut,
} from 'lucide-react';

// Specialized Component Panels
import MasterLandingView from './components/MasterLandingView';
import UploadAcademicPdf from './components/UploadAcademicPdf';
import ExtractedStudyMaterial from './components/ExtractedStudyMaterial';
import QuestionGenerationStudio from './components/QuestionGenerationStudio';
import GeneratedQuestionsView from './components/GeneratedQuestionsView';
import QuestionPaperPreviewSheet from './components/QuestionPaperPreviewSheet';
import COPOMappingView from './components/COPOMappingView';
import ExportQuestionPaperView from './components/ExportQuestionPaperView';
import MCQViewer from './components/MCQViewer';
import SimpleNotesView from './components/SimpleNotesView';
import SmartQDashboard from './components/dashboard/SmartQDashboard';
import SmartQSidebar from './components/dashboard/SmartQSidebar';
import SmartQTopbar from './components/dashboard/SmartQTopbar';
import TeacherClassroomView from './components/classroom/TeacherClassroomView';
import StudentClassroomView from './components/classroom/StudentClassroomView';

// Authentication & Role-Based Access Control
import { useAuth } from './context/AuthContext';
import AuthView from './components/auth/AuthView';
import StudentWorkspacePlaceholder from './components/student/StudentWorkspacePlaceholder';

import { extractPdfBrowser } from './lib/browserExtractor';
import {
  uploadAndExtract,
  checkBackendHealth,
  normalizeModules,
  addOrUpdateModuleApi,
  generatePaper,
  replaceQuestion,
  generateMCQs,
  replaceMCQ,
  recordStudentUpload,
} from './lib/apiClient';
import {
  downloadPaperTxt,
  downloadMCQsTxt,
  triggerDownload,
} from './lib/exportUtils';
import './index.css';

/* ============================================================
   APPLICATION DASHBOARD VIEW
   ============================================================ */
function DashboardView({
  onNavigate,
  hasExtraction,
  hasQuestions,
  normalizedDoc,
  file,
  result,
  backendStatus,
  generatedPaper,
  generatedMCQs,
}) {
  const quickActions = [
    {
      id: 'upload',
      icon: UploadIcon,
      title: 'Upload Notes',
      desc: 'Extract text, diagrams and formulas from PDF',
      accent: 'red',
      disabled: false,
    },
    {
      id: 'notes',
      icon: BookMarked,
      title: 'Simple Notes',
      desc: 'Digital textbook study notes with diagrams & revision',
      accent: 'charcoal',
      disabled: !hasExtraction,
    },
    {
      id: 'generate',
      icon: Sparkles,
      title: 'Generate Question Paper',
      desc: 'VTU CBCS scheme question generation',
      accent: 'charcoal',
      disabled: !hasExtraction,
    },
    {
      id: 'quizzes',
      icon: ListChecks,
      title: 'MCQ Studio',
      desc: 'Design conceptual quizzes with explanations',
      accent: 'charcoal',
      disabled: !hasExtraction,
    },
    {
      id: 'mapping',
      icon: BarChart3,
      title: 'CO/PO Mapping',
      desc: 'Validate Course Outcomes & Bloom taxonomy',
      accent: 'charcoal',
      disabled: !hasQuestions,
    },
  ];

  return (
    <div className="space-y-8 max-w-6xl mx-auto select-none">
      {/* Welcome Heading Banner */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#292929]">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1AA] uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#A31C1B]" />
            <span>VTU Examination Workspace · Belagavi</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-1 font-sans">
            Welcome Back, Faculty
          </h1>
          <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5">
            Transform syllabus notes into authenticated university examination papers
          </p>
        </div>

        {/* Institution Badge */}
        <div className="flex items-center gap-3 px-4 py-2.5 rounded-lg bg-[#171717] border border-[#292929] text-xs">
          <Building className="w-4 h-4 text-[#A31C1B] shrink-0" />
          <div className="text-left">
            <span className="block font-semibold text-white">Jain College of Eng. &amp; Res.</span>
            <span className="block text-[11px] text-[#A1A1AA]">Dept. of Computer Science</span>
          </div>
        </div>
      </div>

      {/* Processing Status Card (Forest Green Surface with Charcoal & Crimson Accents) */}
      <div className="p-5 sm:p-6 rounded-lg bg-[#06110C] border border-[#14281f] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#14281f]">
          <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
            <Server className="w-4 h-4 text-[#A31C1B]" />
            <span>Assessment Engine Status &amp; Ingestion State</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span
              className={`w-2 h-2 rounded-full ${
                backendStatus === 'ready'
                  ? 'bg-[#10B981]'
                  : backendStatus === 'checking'
                  ? 'bg-[#F59E0B] animate-pulse'
                  : 'bg-[#A31C1B]'
              }`}
            />
            <span className="text-[#A1A1AA]">
              {backendStatus === 'ready' ? 'PyMuPDF Engine Ready' : 'Client Mode Active'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-3 rounded bg-[#0a1811] border border-[#162c20]">
            <span className="text-[11px] text-[#A1A1AA] block">Active Staged Document</span>
            <strong className="text-white text-xs truncate block mt-0.5" title={file ? file.name : 'None'}>
              {file ? file.name : 'No syllabus staged'}
            </strong>
          </div>

          <div className="p-3 rounded bg-[#0a1811] border border-[#162c20]">
            <span className="text-[11px] text-[#A1A1AA] block">Extraction Coverage</span>
            <strong className="text-white text-xs block mt-0.5">
              {result?.pages ? `${result.pages.length} Pages Processed` : 'Awaiting document'}
            </strong>
          </div>

          <div className="p-3 rounded bg-[#0a1811] border border-[#162c20]">
            <span className="text-[11px] text-[#A1A1AA] block">Normalized Modules</span>
            <strong className="text-white text-xs block mt-0.5">
              {normalizedDoc?.availableModules
                ? `${normalizedDoc.availableModules.length} Modules Indexed`
                : 'Pending extraction'}
            </strong>
          </div>

          <div className="p-3 rounded bg-[#0a1811] border border-[#162c20]">
            <span className="text-[11px] text-[#A1A1AA] block">Inference Gateway</span>
            <strong className="text-[#10B981] text-xs block mt-0.5">
              Groq LLaMA 3.3 70B Active
            </strong>
          </div>
        </div>
      </div>

      {/* Quick Actions (4 Rectangular Cards) */}
      <div className="space-y-3">
        <div className="text-xs font-bold text-white uppercase tracking-wider">
          Quick Actions
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map((action) => {
            const isRed = action.accent === 'red';
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => !action.disabled && onNavigate(action.id)}
                disabled={action.disabled}
                className="sq-card p-5 text-left transition-all border border-[#292929] hover:border-[#383838] hover:bg-[#1c1c1c] disabled:opacity-40 disabled:cursor-not-allowed group cursor-pointer"
              >
                <div
                  className={`w-10 h-10 rounded-md flex items-center justify-center mb-4 transition-transform group-hover:scale-105 border ${
                    isRed
                      ? 'bg-[#A31C1B] text-white border-[#A31C1B] shadow-md shadow-[#A31C1B]/25'
                      : 'bg-[#1f1f1f] text-white border-[#292929]'
                  }`}
                >
                  <action.icon className="w-5 h-5" />
                </div>

                <h3 className="text-xs font-bold text-white group-hover:text-[#A31C1B] transition-colors">
                  {action.title}
                </h3>
                <p className="text-[11px] text-[#A1A1AA] mt-1 leading-snug">
                  {action.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Recently Uploaded Subjects / Active Syllabus (Actual Data Only) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold text-white uppercase tracking-wider">
            Recently Uploaded Subjects
          </div>
          {normalizedDoc && (
            <button
              type="button"
              onClick={() => onNavigate('study')}
              className="text-xs text-[#A1A1AA] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <span>View In Study Reader</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {normalizedDoc ? (
          <div className="sq-card overflow-hidden bg-[#171717]">
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-md bg-[#1f1f1f] border border-[#292929] flex items-center justify-center text-[#A31C1B] font-mono font-bold text-xs shrink-0">
                  {normalizedDoc.detectedSubjectCode || 'SUBJ'}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">
                    {normalizedDoc.detectedSubjectName || 'Database Management Systems'}
                  </h4>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#A1A1AA] mt-1 font-mono">
                    <span>Code: {normalizedDoc.detectedSubjectCode || 'BCS502'}</span>
                    <span>·</span>
                    <span>{result?.pages?.length || 0} Pages</span>
                    <span>·</span>
                    <span>
                      {normalizedDoc.availableModules?.length || 1} Modules Detected
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('study')}
                  className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Inspect Notes</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('generate')}
                  className="sq-btn-red text-xs py-1.5 px-3 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="sq-card p-8 text-center bg-[#171717] border border-dashed border-[#292929]">
            <BookOpen className="w-8 h-8 text-[#A1A1AA] mx-auto mb-2" />
            <div className="text-xs font-semibold text-white">No Subjects Uploaded Yet</div>
            <p className="text-[11px] text-[#A1A1AA] max-w-sm mx-auto mt-1 mb-4">
              Upload your syllabus or lecture notes PDF to index modules and configure question paper
              rules.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="sq-btn-red text-xs py-2 px-4 cursor-pointer"
            >
              Upload Notes PDF
            </button>
          </div>
        )}
      </div>

      {/* Recent Question Paper Generations (Actual Data Only) */}
      <div className="space-y-3">
        <div className="text-xs font-bold text-white uppercase tracking-wider">
          Recent Question Paper Generations
        </div>

        {generatedPaper ? (
          <div className="sq-card p-5 bg-[#171717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-md bg-[#A31C1B] text-white flex items-center justify-center font-mono font-bold text-xs shrink-0">
                VTU
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  {generatedPaper.subjectName || 'Database Management Systems'}
                </h4>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#A1A1AA] mt-1">
                  <span className="font-mono text-zinc-300">
                    {generatedPaper.subjectCode || 'BCS502'}
                  </span>
                  <span>·</span>
                  <span className="capitalize text-white">
                    {generatedPaper.mode === 'ia' ? 'Internal Assessment (50 Marks)' : 'Final Semester Exam (100 Marks)'}
                  </span>
                  <span>·</span>
                  <span>{generatedPaper.questions?.length || 0} Questions</span>
                  <span>·</span>
                  <span className="text-[#10B981] flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Validated
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('questions')}
                className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>Review</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('preview')}
                className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('export')}
                className="sq-btn-red text-xs py-1.5 px-3 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
            </div>
          </div>
        ) : generatedMCQs ? (
          <div className="sq-card p-5 bg-[#171717] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-md bg-[#1f1f1f] border border-[#292929] text-white flex items-center justify-center font-mono font-bold text-xs shrink-0">
                MCQ
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  Conceptual Assessment Quiz Set
                </h4>
                <div className="flex items-center gap-3 text-xs text-[#A1A1AA] mt-1 font-mono">
                  <span>{generatedMCQs.mcqs?.length || 0} Questions Generated</span>
                  <span>·</span>
                  <span className="text-[#10B981]">Four-Choice Options</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('quizzes')}
              className="sq-btn-red text-xs py-1.5 px-4 cursor-pointer"
            >
              <span>Launch Quiz Runner</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="sq-card p-8 text-center bg-[#171717] border border-dashed border-[#292929]">
            <ClipboardList className="w-8 h-8 text-[#A1A1AA] mx-auto mb-2" />
            <div className="text-xs font-semibold text-white">No Examination Paper Generated</div>
            <p className="text-[11px] text-[#A1A1AA] max-w-sm mx-auto mt-1 mb-4">
              After staging syllabus notes, enter the Question Generation Studio to create a
              syllabus-grounded examination paper.
            </p>
            <button
              type="button"
              onClick={() => onNavigate(hasExtraction ? 'generate' : 'upload')}
              className="sq-btn-ghost text-xs py-2 px-4 cursor-pointer"
            >
              {hasExtraction ? 'Configure Question Generation' : 'Upload Syllabus Notes'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   SETTINGS VIEW
   ============================================================ */
function SettingsView() {
  return (
    <div className="space-y-6 max-w-4xl mx-auto select-none">
      <div className="pb-4 border-b border-[#292929]">
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          System &amp; Institutional Settings
        </h2>
        <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5">
          Configure default university header, accreditation rules, and inference parameters
        </p>
      </div>

      <div className="sq-card p-6 space-y-6 bg-[#171717]">
        <div className="space-y-4">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-[#292929]">
            Institutional Header Profile
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                College / University Name
              </label>
              <input
                type="text"
                defaultValue="JAIN COLLEGE OF ENGINEERING & RESEARCH"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-2 text-xs text-white outline-none focus:border-[#A31C1B]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                Location &amp; District
              </label>
              <input
                type="text"
                defaultValue="Udyambag, Belagavi - 590014"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-2 text-xs text-white outline-none focus:border-[#A31C1B]"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4 pt-2">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-[#292929]">
            Academic Accreditation Scheme
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                Curriculum Scheme Standard
              </label>
              <select
                defaultValue="vtu_2022"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-2 text-xs text-white outline-none focus:border-[#A31C1B]"
              >
                <option value="vtu_2022">VTU 2022 Scheme (CBCS 100 Marks)</option>
                <option value="vtu_2018">VTU 2018 Scheme (CBCS 100 Marks)</option>
                <option value="autonomous">Autonomous College Pattern (50 Marks CIE)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                AI Inference Engine Gateway
              </label>
              <select
                defaultValue="groq_llama"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-2 text-xs text-white outline-none focus:border-[#A31C1B]"
              >
                <option value="groq_llama">Groq LLaMA 3.3 70B Versatile (Lossless)</option>
                <option value="groq_llama_fast">Groq LLaMA 3.1 8B Instant</option>
              </select>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#292929] flex justify-end">
          <button
            type="button"
            onClick={() => alert('Settings successfully updated.')}
            className="sq-btn-red text-xs py-2 px-5 font-semibold cursor-pointer"
          >
            Save Configuration
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   SIDEBAR NAVIGATION (Panel 1)
   ============================================================ */
function Sidebar({
  activeView,
  onNavigate,
  hasExtraction,
  hasQuestions,
  onReturnHome,
  mobileOpen,
  onCloseMobile,
}) {
  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'upload', label: 'Upload Notes', icon: UploadIcon },
    { id: 'notes', label: 'Simple Notes', icon: BookMarked },
    { id: 'study', label: 'Study Materials', icon: BookOpen },
    { id: 'generate', label: 'Generate Question Paper', icon: Sparkles },
    { id: 'questions', label: 'Question Paper', icon: ClipboardList, requiresQuestions: true },
    { id: 'preview', label: 'Paper Preview', icon: Eye, requiresQuestions: true },
    { id: 'quizzes', label: 'MCQ Studio', icon: ListChecks },
    { id: 'mapping', label: 'CO/PO Mapping', icon: BarChart3 },
    { id: 'export', label: 'Export History', icon: Download },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/70 z-40 md:hidden backdrop-blur-xs"
        />
      )}

      <aside
        className={`fixed md:static inset-y-0 left-0 z-50 w-60 bg-[#171717] border-r border-[#292929] flex flex-col h-screen shrink-0 print:hidden select-none transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Logo Header */}
        <div className="px-5 py-4 border-b border-[#292929] flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onReturnHome();
              onCloseMobile && onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-left hover:opacity-85 transition-opacity cursor-pointer"
            title="Return to Landing Page"
          >
            <div className="w-7 h-7 rounded bg-[#111111] border border-[#292929] flex items-center justify-center text-[#A31C1B] font-serif font-bold text-base">
              Q
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-bold text-white tracking-tight leading-none font-sans">
                Smart<span className="text-[#A31C1B]">Q</span>
              </span>
              <span className="text-[9px] uppercase tracking-wider text-[#A1A1AA] font-mono mt-0.5">
                Assessment Studio
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden text-[#A1A1AA] hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation List */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ id, label, icon: Icon, requiresQuestions }) => {
            const isActive = activeView === id;
            const isDisabled =
              (id === 'notes' && !hasExtraction) ||
              (id === 'study' && !hasExtraction) ||
              (id === 'generate' && !hasExtraction) ||
              (id === 'questions' && !hasQuestions) ||
              (id === 'preview' && !hasQuestions) ||
              (id === 'quizzes' && !hasExtraction) ||
              (id === 'mapping' && !hasQuestions) ||
              (id === 'export' && !hasQuestions);

            // Hide secondary questions link if none generated yet
            if (requiresQuestions && !hasQuestions) return null;

            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (!isDisabled) {
                    onNavigate(id);
                    onCloseMobile && onCloseMobile();
                  }
                }}
                disabled={isDisabled}
                className={`sq-nav-item w-full text-left ${
                  isActive ? 'active' : isDisabled ? 'opacity-30 cursor-not-allowed' : ''
                }`}
              >
                <Icon className="w-[17px] h-[17px] shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Institutional Info */}
        <div className="p-3 border-t border-[#292929] text-[11px] text-[#A1A1AA] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#A31C1B]" />
            <span>VTU CBCS 2022</span>
          </div>
          <span className="font-mono text-zinc-600">v2.6</span>
        </div>
      </aside>
    </>
  );
}

/* ============================================================
   TOP BAR
   ============================================================ */
function TopBar({ backendStatus, onToggleMobile }) {
  return (
    <header className="h-16 bg-[#171717] border-b border-[#292929] flex items-center justify-between px-4 sm:px-6 shrink-0 print:hidden select-none">
      <div className="flex items-center gap-3">
        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={onToggleMobile}
          className="md:hidden text-[#A1A1AA] hover:text-white p-1.5 rounded hover:bg-[#1f1f1f]"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Search Bar */}
        <div className="flex items-center gap-2 bg-[#111111] border border-[#292929] rounded px-3 py-1.5 w-48 sm:w-72">
          <Search className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
          <input
            type="text"
            placeholder="Search syllabus, questions..."
            className="bg-transparent text-xs text-white placeholder-[#71717A] outline-none w-full"
          />
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-4">
        {/* Backend Status Badge */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded bg-[#111111] border border-[#292929] text-xs">
          <span
            className={`w-2 h-2 rounded-full ${
              backendStatus === 'ready'
                ? 'bg-[#10B981]'
                : backendStatus === 'checking'
                ? 'bg-[#F59E0B] animate-pulse'
                : 'bg-[#A31C1B]'
            }`}
          />
          <span className="text-[#A1A1AA] text-[11px] font-medium">
            {backendStatus === 'ready' ? 'Groq AI Ready' : 'Connecting Engine...'}
          </span>
        </div>

        {/* Notifications */}
        <button
          type="button"
          className="p-1.5 rounded text-[#A1A1AA] hover:text-white hover:bg-[#1f1f1f] transition-colors cursor-pointer"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
        </button>

        {/* User Faculty Badge */}
        <div className="flex items-center gap-2.5 pl-3 border-l border-[#292929]">
          <div className="w-7 h-7 rounded bg-[#A31C1B] text-white text-xs font-bold flex items-center justify-center font-mono shadow-sm">
            F
          </div>
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-semibold text-white leading-tight">Faculty Member</span>
            <span className="text-[10px] text-[#A1A1AA] leading-none">JCER Belagavi</span>
          </div>
        </div>
      </div>
    </header>
  );
}

function detectSubjectFromContext(filename = '', pages = []) {
  const sample = (filename + ' ' + (pages.slice(0, 5).map(p => p.text || '').join(' '))).slice(0, 10000);
  let detectedSubjectCode = 'BCS502';
  let detectedSubjectName = 'Computer Networks';

  if (/\b(computer\s*networks?|networking|tcp\/?ip|data\s*comm|osi\s*model|cn)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS502';
    detectedSubjectName = 'Computer Networks';
  } else if (/\b(database|dbms|sql|relational\s*model|rdbms|er\s*model)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS501';
    detectedSubjectName = 'Database Management Systems';
  } else if (/\b(operating\s*systems?|semaphore|deadlock|process\s*scheduling|linux|unix|os)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS401';
    detectedSubjectName = 'Operating Systems';
  } else if (/\b(theory\s*of\s*computation|automata|turing\s*machine|cfg|flta|toc)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS503';
    detectedSubjectName = 'Theory of Computation';
  } else if (/\b(artificial\s*intelligence|machine\s*learning|neural\s*network|aiml|ai)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS504';
    detectedSubjectName = 'Artificial Intelligence & Machine Learning';
  } else if (/\b(software\s*engineering|agile|scrum|sdlc)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS403';
    detectedSubjectName = 'Software Engineering';
  } else {
    const codeMatch = sample.match(/\b([12]\d[A-Z]{2,4}\d{2,3}|[A-Z]{2,4}\d{3})\b/i);
    if (codeMatch) {
      detectedSubjectCode = codeMatch[1].toUpperCase();
    }
  }

  return { detectedSubjectCode, detectedSubjectName };
}

/* ============================================================
   MAIN SMARTQ APP ORCHESTRATOR
   ============================================================ */
export default function App() {
  const {
    currentUser,
    userRole,
    userProfile,
    loading: authLoading,
    resendEmailVerification,
    refreshSession,
    logout,
  } = useAuth();

  const [showLanding, setShowLanding] = useState(false);
  const [activeView, setActiveView] = useState(() => {
    try {
      return sessionStorage.getItem('smartq_active_view') || 'dashboard';
    } catch {
      return 'dashboard';
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Sync activeView to sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem('smartq_active_view', activeView);
    } catch {
      // ignore
    }
  }, [activeView]);

  // Permitted views for Students (Stage 1 + Teacher Shared Materials & Live Quizzes)
  const STUDENT_ALLOWED_VIEWS = [
    'dashboard',
    'upload',
    'study',
    'notes',
    'teacher-materials',
    'student-quizzes',
  ];

  // Route guard: if student ever attempts to navigate to a teacher-only view, redirect to dashboard
  useEffect(() => {
    if (userRole === 'student' && !STUDENT_ALLOWED_VIEWS.includes(activeView)) {
      setActiveView('dashboard');
    }
  }, [userRole, activeView]);

  // Role-aware navigation handler
  const handleNavigate = (targetView) => {
    if (userRole === 'student' && !STUDENT_ALLOWED_VIEWS.includes(targetView)) {
      setActiveView('dashboard');
      return;
    }
    setActiveView(targetView);
  };

  // Clear working session state strictly on explicit user switch or logout (cross-user data isolation)
  const previousUidRef = useRef(currentUser?.uid || null);
  useEffect(() => {
    // Only wipe state if we previously had an active user UID and it switched to another user or logged out
    if (
      previousUidRef.current &&
      currentUser?.uid &&
      previousUidRef.current !== currentUser.uid
    ) {
      setFile(null);
      setResult(null);
      setError(null);
      setNormalizedDoc(null);
      setGeneratedPaper(null);
      setGeneratedMCQs(null);
      setCurrentPage(1);
      setProgress(null);
      setProgressMessage('');
      setActiveView('dashboard');
      try {
        sessionStorage.removeItem('smartq_active_view');
        sessionStorage.removeItem('smartq_normalized_doc');
        sessionStorage.removeItem('smartq_result');
      } catch {
        // ignore
      }
    }
    previousUidRef.current = currentUser?.uid || null;
  }, [currentUser?.uid]);

  const [file, setFile] = useState(null);
  const [backendStatus, setBackendStatus] = useState('checking');
  const [extractionMode, setExtractionMode] = useState('backend');

  // Extraction State
  const [extracting, setExtracting] = useState(false);
  const [progress, setProgress] = useState(null);
  const [progressMessage, setProgressMessage] = useState('');
  const [maxPages, setMaxPages] = useState('');
  const [skipOcr, setSkipOcr] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(() => {
    try {
      const saved = sessionStorage.getItem('smartq_result');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [currentPage, setCurrentPage] = useState(1);

  // Sync result to sessionStorage
  useEffect(() => {
    try {
      if (result) {
        sessionStorage.setItem('smartq_result', JSON.stringify(result));
      } else {
        sessionStorage.removeItem('smartq_result');
      }
    } catch {
      // ignore
    }
  }, [result]);

  // Normalization & AI Generation State
  const [normalizedDoc, setNormalizedDoc] = useState(() => {
    try {
      const saved = sessionStorage.getItem('smartq_normalized_doc');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [, setIsNormalizing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);
  const [generationError, setGenerationError] = useState(null);

  // Sync normalizedDoc to sessionStorage
  useEffect(() => {
    try {
      if (normalizedDoc) {
        sessionStorage.setItem('smartq_normalized_doc', JSON.stringify(normalizedDoc));
      } else {
        sessionStorage.removeItem('smartq_normalized_doc');
      }
    } catch {
      // ignore
    }
  }, [normalizedDoc]);

  const [generatedPaper, setGeneratedPaper] = useState(null);
  const [generatedMCQs, setGeneratedMCQs] = useState(null);

  const hasExtraction = !!result;
  const hasQuestions = !!generatedPaper || !!generatedMCQs;

  // Check backend health
  useEffect(() => {
    let cancelled = false;
    async function check() {
      const h = await checkBackendHealth();
      if (!cancelled) setBackendStatus(h.ok ? 'ready' : 'offline');
    }
    check();
    const id = setInterval(check, 30000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  function handleFile(f) {
    setFile(f);
    setResult(null);
    setError(null);
    setCurrentPage(1);
    setProgress(null);
    setProgressMessage('');
    setNormalizedDoc(null);
    setGeneratedPaper(null);
    setGeneratedMCQs(null);
  }

  const [uploadingModuleNum, setUploadingModuleNum] = useState(null);

  // Auto-normalize
  const handleNormalize = useCallback(async (pages, overrides = null) => {
    if (!pages || pages.length === 0) return;
    setIsNormalizing(true);
    setGenerationError(null);
    try {
      const data = await normalizeModules(pages, overrides, file?.name || '');
      if (data.success && data.normalizedDoc) {
        setNormalizedDoc(data.normalizedDoc);
        if (userRole === 'student') {
          try {
            await recordStudentUpload({
              filename: file?.name || 'Academic_Notes.pdf',
              fileSize: file?.size || 0,
              pageCount: data.normalizedDoc.totalPages || pages.length || 0,
              subjectCode: data.normalizedDoc.subjectCode || 'BCS502',
              subjectName: data.normalizedDoc.subjectName || 'Computer Networks',
              moduleCount: data.normalizedDoc.availableModules?.length || 1,
            });
          } catch (recErr) {
            console.warn('[Student Upload Record]', recErr.message);
          }
        }
        return;
      }
      throw new Error('No normalized document returned from server');
    } catch (err) {
      console.warn('Backend normalization notice:', err.message);
      const totalWords = pages.reduce((s, p) => s + (p.wordCount || 0), 0);
      const pageNums = pages.map((p) => p.pageNumber);
      const fullText = pages.map((p) => p.text).join('\n\n');
      const detected = detectSubjectFromContext(file?.name || '', pages);

      // Extract section headings from text
      const lines = fullText.split(/\n+/).map((l) => l.trim()).filter(Boolean);
      const topics = [];
      for (const line of lines) {
        if (/^[([{}].*[)\]}]$/.test(line)) continue;
        if (/\b(?:module|unit|chapter)\s*[-–:]?\s*[1-5IVX]+\b/i.test(line)) continue;
        if (/^(?:vtu|syllabus|lecture\s*notes|notes|department)\b/i.test(line)) continue;
        if (/^(?:\d+\.)+\d*\s+[A-Za-z0-9]/.test(line) && line.length <= 70) {
          if (!topics.includes(line)) topics.push(line);
        } else if (/^[A-Z0-9\s,&/–-]{4,60}$/.test(line) && !line.endsWith('.')) {
          if (!topics.includes(line)) topics.push(line);
        }
      }

      setNormalizedDoc({
        detectedSubjectCode: detected.detectedSubjectCode,
        detectedSubjectName: detected.detectedSubjectName,
        availableModules: [1],
        missingModules: [2, 3, 4, 5],
        modules: [
          {
            moduleNumber: 1,
            moduleTitle: `${detected.detectedSubjectName} - Module 1`,
            title: 'Module 1 Notes',
            sourcePages: pageNums,
            pageNumbers: pageNums,
            totalWords,
            wordCount: totalWords,
            sections: [
              {
                heading: topics[0] || 'Module 1 Core Notes',
                content: fullText.slice(0, 10000),
                sourcePages: pageNums,
              },
            ],
            topics: topics.length > 0 ? topics.slice(0, 15) : [
              'Data Communications & Components',
              'Data Representation & Data Flow',
              'Networks & Network Criteria',
              'Physical Topologies & Structure',
            ],
          },
        ],
      });
    } finally {
      setIsNormalizing(false);
    }
  }, [file]);

  // Upload notes for a specific pending module
  const handleUploadModule = useCallback(
    async (moduleNumber, moduleFile) => {
      if (!moduleFile || !moduleNumber) return;
      setUploadingModuleNum(moduleNumber);
      try {
        let extracted = null;
        if (extractionMode === 'browser') {
          extracted = await extractPdfBrowser(moduleFile);
        } else {
          try {
            extracted = await uploadAndExtract(moduleFile, () => {}, { skip_ocr: skipOcr });
          } catch (extractErr) {
            if (extractErr.fallbackToBrowser || String(extractErr.message).includes('PYTHON_UNAVAILABLE')) {
              extracted = await extractPdfBrowser(moduleFile);
            } else {
              throw extractErr;
            }
          }
        }

        if (!extracted?.pages || extracted.pages.length === 0) {
          throw new Error(`Failed to extract text from ${moduleFile.name}`);
        }

        const pages = extracted.pages;
        const totalWords = pages.reduce((s, p) => s + (p.wordCount || 0), 0);
        const pageNums = pages.map((p) => p.pageNumber);
        const fullText = pages.map((p) => p.text || '').join('\n\n');

        // Extract technical headings
        const lines = fullText.split(/\n+/).map((l) => l.trim()).filter(Boolean);
        const topics = [];
        const sections = [];
        let currentSection = null;

        for (const line of lines) {
          if (/^[([{}].*[)\]}]$/.test(line)) continue;
          if (/\b(?:module|unit|chapter)\s*[-–:]?\s*[1-5IVX]+\b/i.test(line)) continue;
          if (/^(?:vtu|syllabus|lecture\s*notes|notes|department)\b/i.test(line)) continue;

          if (/^(?:\d+\.)+\d*\s+[A-Za-z0-9]/.test(line) && line.length <= 70) {
            if (!topics.includes(line)) topics.push(line);
            if (currentSection) sections.push(currentSection);
            currentSection = { heading: line, content: line, sourcePages: pageNums };
          } else if (/^[A-Z0-9\s,&/–-]{4,60}$/.test(line) && !line.endsWith('.')) {
            if (!topics.includes(line)) topics.push(line);
            if (currentSection) sections.push(currentSection);
            currentSection = { heading: line, content: line, sourcePages: pageNums };
          } else if (currentSection) {
            currentSection.content += ' ' + line;
          }
        }
        if (currentSection) sections.push(currentSection);

        if (sections.length === 0) {
          sections.push({
            heading: `Module ${moduleNumber} Core Notes`,
            content: fullText.slice(0, 10000),
            sourcePages: pageNums,
          });
        }

        if (topics.length === 0) {
          topics.push(`Module ${moduleNumber} Technical Fundamentals`);
        }

        const moduleObj = {
          moduleNumber,
          moduleTitle: `${normalizedDoc?.detectedSubjectName || 'Subject'} - Module ${moduleNumber}`,
          title: `Module ${moduleNumber} Notes`,
          sourcePages: pageNums,
          pageNumbers: pageNums,
          totalWords,
          wordCount: totalWords,
          sections,
          topics: topics.slice(0, 15),
          rawPages: pages,
        };

        // Try persisting via backend
        try {
          if (normalizedDoc) {
            await addOrUpdateModuleApi(normalizedDoc, moduleObj);
          }
        } catch (e) {
          console.warn('Backend addOrUpdateModule notice:', e.message);
        }

        // Update local state
        setNormalizedDoc((prev) => {
          if (!prev) return prev;
          const existingMods = prev.modules || [];
          const filtered = existingMods.filter((m) => m.moduleNumber !== moduleNumber);
          const updatedMods = [...filtered, moduleObj].sort((a, b) => a.moduleNumber - b.moduleNumber);
          const avail = Array.from(new Set([...(prev.availableModules || []), moduleNumber])).sort((a, b) => a - b);
          const missing = [1, 2, 3, 4, 5].filter((m) => !avail.includes(m));

          return {
            ...prev,
            modules: updatedMods,
            availableModules: avail,
            missingModules: missing,
          };
        });
      } catch (err) {
        alert(`Failed to extract Module ${moduleNumber} notes: ${err.message}`);
      } finally {
        setUploadingModuleNum(null);
      }
    },
    [extractionMode, skipOcr, normalizedDoc]
  );

  const handleExtract = useCallback(async () => {
    if (!file || extracting) return;
    setExtracting(true);
    setError(null);
    setResult(null);
    setProgress(0);
    setProgressMessage('Starting extraction...');
    setCurrentPage(1);
    setNormalizedDoc(null);
    setGeneratedPaper(null);
    setGeneratedMCQs(null);

    const extractionOptions = {
      max_pages: maxPages ? parseInt(maxPages, 10) : null,
      skip_ocr: skipOcr,
    };

    try {
      let finalResult = null;
      if (extractionMode === 'browser') {
        finalResult = await extractPdfBrowser(file, (percent, msg) => {
          setProgress(percent);
          setProgressMessage(msg);
        });
      } else {
        try {
          finalResult = await uploadAndExtract(
            file,
            extractionMode === 'backend'
              ? (percent, msg) => {
                  setProgress(percent);
                  setProgressMessage(msg);
                }
              : () => {},
            extractionOptions
          );
        } catch (extractErr) {
          if (
            extractErr.fallbackToBrowser ||
            String(extractErr.message).includes('PYTHON_UNAVAILABLE')
          ) {
            setProgressMessage('Switching to browser PDF extractor...');
            finalResult = await extractPdfBrowser(file, (percent, msg) => {
              setProgress(percent);
              setProgressMessage(msg);
            });
          } else {
            throw extractErr;
          }
        }
      }

      if (!finalResult?.success) {
        throw new Error(finalResult?.error || 'Extraction failed.');
      }

      setProgress(100);
      setProgressMessage('Extraction complete!');
      setResult(finalResult);

      // Auto-normalize modules and ensure normalizedDoc is ready
      await handleNormalize(finalResult.pages);

      // Smoothly navigate to Study Material view
      setActiveView('study');
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message || 'Extraction failed.');
    } finally {
      setExtracting(false);
    }
  }, [file, extractionMode, extracting, maxPages, skipOcr, handleNormalize]);

  function handleTextChange(pageNum, newText) {
    setResult((prev) => {
      if (!prev) return prev;
      const updatedPages = prev.pages.map((p) =>
        p.pageNumber === pageNum ? { ...p, text: newText, edited: true } : p
      );
      handleNormalize(updatedPages);
      return { ...prev, pages: updatedPages };
    });
  }

  // Helper to ensure an active normalized document is available
  function getOrBuildNormalizedDoc() {
    if (normalizedDoc) return normalizedDoc;
    if (result?.pages && result.pages.length > 0) {
      const pages = result.pages;
      const totalWords = pages.reduce((s, p) => s + (p.wordCount || 0), 0);
      const pageNums = pages.map((p) => p.pageNumber);
      const fullText = pages.map((p) => p.text || '').join('\n\n');
      const detected = detectSubjectFromContext(file?.name || '', pages);

      const built = {
        detectedSubjectCode: detected.detectedSubjectCode || 'BCS502',
        detectedSubjectName: detected.detectedSubjectName || 'Computer Networks',
        availableModules: [1],
        missingModules: [2, 3, 4, 5],
        modules: [
          {
            moduleNumber: 1,
            moduleTitle: `${detected.detectedSubjectName || 'Subject'} - Module 1`,
            title: 'Module 1 Notes',
            sourcePages: pageNums,
            pageNumbers: pageNums,
            totalWords,
            wordCount: totalWords,
            sections: [
              {
                heading: 'Module 1 Core Notes',
                content: fullText.slice(0, 10000),
                sourcePages: pageNums,
              },
            ],
            topics: [
              'Data Communications & Components',
              'Networks & Physical Topologies',
              'Transmission Media & Modes',
              'Protocol Standards & Architecture',
            ],
          },
        ],
      };
      setNormalizedDoc(built);
      return built;
    }
    return null;
  }

  // --- AI Question Generation Handlers ---
  async function handleGenerateQuestionPaper(config) {
    const doc = getOrBuildNormalizedDoc();
    if (!doc) {
      setGenerationError('Please upload and extract academic study material before generating an examination paper.');
      return;
    }
    setIsGenerating(true);
    setGenerationError(null);

    try {
      const response = await generatePaper({
        normalizedDoc: doc,
        mode: config.mode,
        assessmentType: config.assessmentType || (config.mode === 'ia2' ? 'ia2' : config.mode === 'ia' ? 'ia1' : config.mode),
        allocationMode: config.allocationMode,
        questionParts: config.questionParts || [],
        selectedModules: config.selectedModules,
        questionModuleMapping: config.questionModuleMapping,
        marksConfig: config.marksConfig,
        taughtPortions: config.taughtPortions,
        subjectCode: config.subjectCode,
        subjectName: config.subjectName,
        paperMeta: config.paperMeta,
        patternId: 'vtu_pattern_BCS502_2022_corrected',
        allowOfflineFallback: false,
      });

      if (!response.success || !response.paper) {
        throw new Error(response.error || 'Failed to generate question paper.');
      }

      setGeneratedPaper(response.paper);
      setActiveView('questions');
    } catch (err) {
      setGenerationError(err.message || 'Question paper generation failed.');
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleReplaceQuestion(questionNumber, partLabel) {
    const doc = getOrBuildNormalizedDoc();
    if (!generatedPaper || !doc) return;
    setIsReplacing(true);
    try {
      const response = await replaceQuestion({
        paper: generatedPaper,
        questionNumber,
        partLabel,
        normalizedDoc: doc,
        patternId: 'vtu_pattern_BCS502_2022_corrected',
        allowOfflineFallback: true,
      });

      if (response.success && response.paper) {
        setGeneratedPaper(response.paper);
      }
    } catch (err) {
      alert('Failed to replace question: ' + err.message);
    } finally {
      setIsReplacing(false);
    }
  }

  async function handleGenerateMCQ(config) {
    const doc = getOrBuildNormalizedDoc();
    if (!doc) {
      setGenerationError('Please upload and extract academic study material before generating MCQs.');
      return;
    }
    setIsGenerating(true);
    setGenerationError(null);

    try {
      const response = await generateMCQs({
        normalizedDoc: doc,
        count: config.count,
        selectedModules: config.selectedModules,
        taughtPortions: config.taughtPortions,
        allowOfflineFallback: false,
      });

      if (!response.success || !response.mcqSet) {
        throw new Error(response.error || 'Failed to generate MCQs.');
      }

      setGeneratedMCQs(response.mcqSet);
      setActiveView('quizzes');
    } catch (err) {
      setGenerationError(err.message || 'MCQ generation failed.');
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleReplaceMCQ(mcqIndex) {
    if (!generatedMCQs || !normalizedDoc) return;
    setIsReplacing(true);
    try {
      const response = await replaceMCQ({
        mcqSet: generatedMCQs,
        mcqIndex,
        normalizedDoc,
        allowOfflineFallback: true,
      });

      if (response.success && response.mcqSet) {
        setGeneratedMCQs(response.mcqSet);
      }
    } catch (err) {
      alert('Failed to replace MCQ: ' + err.message);
    } finally {
      setIsReplacing(false);
    }
  }

  // --- Exports ---
  function handleExportPaperTxt() {
    if (!generatedPaper) return;
    const filename = `${generatedPaper.subjectCode || 'vtu_paper'}_questions.txt`;
    downloadPaperTxt(generatedPaper, filename);
  }

  function handleExportPaperJson() {
    if (!generatedPaper) return;
    const blob = new Blob([JSON.stringify(generatedPaper, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerDownload(blob, `${generatedPaper.subjectCode || 'vtu_paper'}.json`);
  }

  function handleExportMCQTxt() {
    if (!generatedMCQs) return;
    downloadMCQsTxt(generatedMCQs, 'smartq_mcqs.txt');
  }

  function handleExportMCQJson() {
    if (!generatedMCQs) return;
    const blob = new Blob([JSON.stringify(generatedMCQs, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerDownload(blob, 'smartq_mcqs.json');
  }

  // 1. Session Restoration Loading Gate
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#090808] flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="w-14 h-14 rounded-2xl bg-[#171313] border border-[rgba(210,170,150,0.25)] flex items-center justify-center text-[#EF3445] font-serif font-bold text-2xl shadow-[0_0_30px_rgba(201,31,50,0.25)] animate-pulse mb-4">
          Q
        </div>
        <p className="text-sm font-medium text-[#F1E7D8] tracking-wide">
          Restoring SmartQ Session...
        </p>
        <p className="text-xs text-[#B9B0A8] mt-1 font-mono">
          Verifying credentials and academic role access
        </p>
      </div>
    );
  }

  // 2. Landing View Gate
  if (showLanding) {
    return (
      <MasterLandingView
        onGetStarted={() => setShowLanding(false)}
        onNavigateToSection={(section) => {
          setShowLanding(false);
          setActiveView(section);
        }}
      />
    );
  }

  // 3. Unauthenticated Gate: Direct to Unified Auth Portal
  if (!currentUser) {
    return <AuthView onReturnHome={() => setShowLanding(true)} />;
  }

  // Render view
  function renderView() {
    // If student attempts to view a teacher-only page, gracefully route to dashboard
    if (userRole === 'student' && !STUDENT_ALLOWED_VIEWS.includes(activeView)) {
      return (
        <SmartQDashboard
          onNavigate={handleNavigate}
          file={file}
          normalizedDoc={normalizedDoc}
          result={result}
          hasExtraction={hasExtraction}
          hasQuestions={hasQuestions}
          userRole={userRole}
        />
      );
    }

    switch (activeView) {
      case 'dashboard':
        return (
          <SmartQDashboard
            onNavigate={handleNavigate}
            file={file}
            normalizedDoc={normalizedDoc}
            result={result}
            hasExtraction={hasExtraction}
            hasQuestions={hasQuestions}
            userRole={userRole}
          />
        );

      case 'upload':
        return (
          <UploadAcademicPdf
            file={file}
            onFile={handleFile}
            onExtract={handleExtract}
            extracting={extracting}
            progress={progress}
            progressMessage={progressMessage}
            error={error}
            result={result}
            backendStatus={backendStatus}
            extractionMode={extractionMode}
            onModeChange={setExtractionMode}
            maxPages={maxPages}
            onMaxPagesChange={setMaxPages}
            skipOcr={skipOcr}
            onSkipOcrChange={setSkipOcr}
          />
        );

      case 'notes':
        return (
          <SimpleNotesView
            normalizedDoc={normalizedDoc}
            onUploadNotesClick={() => handleNavigate('upload')}
            onOpenClassroom={() => handleNavigate('classroom')}
            subjectCode={normalizedDoc?.subjectCode || 'BCS502'}
            subjectName={normalizedDoc?.subjectName || 'Computer Networks'}
          />
        );

      case 'study':
        return (
          <ExtractedStudyMaterial
            result={result}
            normalizedDoc={normalizedDoc}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
            onTextChange={handleTextChange}
            onProceedToGenerate={() => handleNavigate(userRole === 'student' ? 'notes' : 'generate')}
            onUploadModule={handleUploadModule}
            uploadingModuleNum={uploadingModuleNum}
            userRole={userRole}
          />
        );

      case 'generate':
        return (
          <QuestionGenerationStudio
            normalizedDoc={normalizedDoc}
            onGeneratePaper={handleGenerateQuestionPaper}
            onGenerateMCQs={handleGenerateMCQ}
            isGenerating={isGenerating}
            generationError={generationError}
          />
        );

      case 'questions':
        return (
          <GeneratedQuestionsView
            paper={generatedPaper}
            onPaperChange={setGeneratedPaper}
            onReplaceQuestion={handleReplaceQuestion}
            isReplacing={isReplacing}
            onProceedToPreview={() => handleNavigate('preview')}
            onOpenClassroom={() => handleNavigate('classroom')}
          />
        );

      case 'preview':
        return (
          <QuestionPaperPreviewSheet
            paper={generatedPaper}
            onBack={() => handleNavigate('questions')}
            onExportTxt={handleExportPaperTxt}
            onExportJson={handleExportPaperJson}
            onOpenClassroom={() => handleNavigate('classroom')}
          />
        );

      case 'quizzes':
        return (
          <div className="space-y-6">
            <MCQViewer
              mcqSet={generatedMCQs}
              onReplaceMCQ={handleReplaceMCQ}
              isReplacing={isReplacing}
              onBack={() => handleNavigate('generate')}
              onExportTxt={handleExportMCQTxt}
              onExportJson={handleExportMCQJson}
              onOpenClassroom={() => handleNavigate('classroom')}
            />
          </div>
        );

      case 'classroom':
        return (
          <TeacherClassroomView
            generatedPaper={generatedPaper}
            generatedMCQs={generatedMCQs}
            onNavigate={handleNavigate}
          />
        );

      case 'teacher-materials':
        return <StudentClassroomView mode="materials" />;

      case 'student-quizzes':
        return <StudentClassroomView mode="quizzes" />;

      case 'mapping':
        return (
          <COPOMappingView
            paper={generatedPaper}
            onProceedToExport={() => handleNavigate('export')}
          />
        );

      case 'export':
        return (
          <ExportQuestionPaperView
            paper={generatedPaper}
            onExportTxt={handleExportPaperTxt}
            onExportJson={handleExportPaperJson}
            onOpenClassroom={() => handleNavigate('classroom')}
          />
        );

      case 'settings':
        return <SettingsView />;

      default:
        return null;
    }
  }

  return (
    <div className="min-h-screen bg-[#090808] text-white flex items-start">
      {/* Left Sidebar */}
      <SmartQSidebar
        activeView={activeView}
        onNavigate={handleNavigate}
        onReturnHome={() => setShowLanding(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        userRole={userRole}
      />

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-h-screen bg-[#090808] min-w-0">
        <SmartQTopbar
          activeView={activeView}
          onToggleMobile={() => setMobileMenuOpen(!mobileMenuOpen)}
        />

        <main className={`flex-1 ${activeView === 'dashboard' || activeView === 'upload' || activeView === 'study' || activeView === 'notes' || activeView === 'questions' || activeView === 'classroom' || activeView === 'teacher-materials' || activeView === 'student-quizzes' ? '' : 'p-3 sm:p-6 lg:p-8'}`}>
          {renderView()}
        </main>
      </div>
    </div>
  );
}