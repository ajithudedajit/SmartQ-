import { lazy, Suspense, useEffect, useRef, useState } from 'react';

// Specialized Component Panels
import SmartQSidebar from './components/dashboard/SmartQSidebar';
import SmartQTopbar from './components/dashboard/SmartQTopbar';

import { extractDocument } from './lib/documentExtraction';
import { buildLocalDocument } from './lib/documentAnalysis';
import SettingsView from './components/SettingsView';
import { readInstitutionSettings } from './lib/institutionSettings';
import {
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
import { LandingScreen, WorkspaceLoading } from './components/LandingScreen';

const UploadAcademicPdf = lazy(() => import('./components/UploadAcademicPdf'));
const ExtractedStudyMaterial = lazy(() => import('./components/ExtractedStudyMaterial'));
const QuestionGenerationStudio = lazy(() => import('./components/QuestionGenerationStudio'));
const GeneratedQuestionsView = lazy(() => import('./components/GeneratedQuestionsView'));
const QuestionPaperPreviewSheet = lazy(() => import('./components/QuestionPaperPreviewSheet'));
const COPOMappingView = lazy(() => import('./components/COPOMappingView'));
const ExportQuestionPaperView = lazy(() => import('./components/ExportQuestionPaperView'));
const MCQViewer = lazy(() => import('./components/MCQViewer'));
const SimpleNotesView = lazy(() => import('./components/SimpleNotesView'));
const SmartQDashboard = lazy(() => import('./components/dashboard/SmartQDashboard'));
const TeacherClassroomView = lazy(() => import('./components/classroom/TeacherClassroomView'));
const StudentClassroomView = lazy(() => import('./components/classroom/StudentClassroomView'));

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

const STUDENT_ALLOWED_VIEWS = ['dashboard', 'upload', 'study', 'notes', 'teacher-materials', 'student-quizzes'];

export default function Workspace({ currentUser, userRole, requestedView }) {
  const [showWorkspaceLanding, setShowWorkspaceLanding] = useState(false);
  const viewKey = 'smartq_active_view_' + currentUser.uid;
  const resultKey = 'smartq_result_' + currentUser.uid;
  const documentKey = 'smartq_normalized_doc_' + currentUser.uid;
  const [selectedView, setActiveView] = useState(() => {
    try {
      return requestedView || sessionStorage.getItem(viewKey) || 'dashboard';
    } catch {
      return requestedView || 'dashboard';
    }
  });
  const activeView = userRole === 'student' && !STUDENT_ALLOWED_VIEWS.includes(selectedView) ? 'dashboard' : selectedView;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(viewKey, activeView);
    } catch {
      // Browser storage can be disabled.
    }
  }, [activeView, viewKey]);

  function handleNavigate(targetView) {
    setActiveView(userRole === 'student' && !STUDENT_ALLOWED_VIEWS.includes(targetView) ? 'dashboard' : targetView);
  }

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
  const [normalizationNotice, setNormalizationNotice] = useState('');
  const normalizationVersion = useRef(0);
  const [result, setResult] = useState(() => {
    try {
      const saved = sessionStorage.getItem(resultKey);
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
        sessionStorage.setItem(resultKey, JSON.stringify(result));
      } else {
        sessionStorage.removeItem(resultKey);
      }
    } catch {
      // ignore
    }
  }, [result, resultKey]);

  // Normalization & AI Generation State
  const [normalizedDoc, setNormalizedDoc] = useState(() => {
    try {
      const saved = sessionStorage.getItem(documentKey);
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
        sessionStorage.setItem(documentKey, JSON.stringify(normalizedDoc));
      } else {
        sessionStorage.removeItem(documentKey);
      }
    } catch {
      // ignore
    }
  }, [normalizedDoc, documentKey]);

  const [generatedPaper, setGeneratedPaper] = useState(null);
  const [generatedMCQs, setGeneratedMCQs] = useState(null);

  // Check backend health
  useEffect(() => {
    let cancelled = false;
    async function check() {
      const h = await checkBackendHealth();
      if (!cancelled) {
        const status = h.ocrAvailable === false ? 'text-only' : 'ready';
        setBackendStatus(h.ok ? (h.pythonAvailable ? status : 'browser') : 'offline');
      }
    }
    check();
    const id = setInterval(check, 30000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  function handleFile(f) {
    normalizationVersion.current += 1;
    setFile(f);
    setResult(null);
    setError(null);
    setNormalizationNotice('');
    setCurrentPage(1);
    setProgress(null);
    setProgressMessage('');
    setNormalizedDoc(null);
    setGeneratedPaper(null);
    setGeneratedMCQs(null);
  }

  const [uploadingModuleNum, setUploadingModuleNum] = useState(null);

  // Auto-normalize
  async function handleNormalize(pages, overrides = null) {
    if (!pages || pages.length === 0) return;
    const version = ++normalizationVersion.current;
    setIsNormalizing(true);
    setNormalizationNotice('');
    setGenerationError(null);
    try {
      const data = await normalizeModules(pages, overrides, file?.name || '');
      if (version !== normalizationVersion.current) return;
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
      if (version !== normalizationVersion.current) return;
      console.warn('Backend normalization notice:', err.message);
      const filename = file?.name || '';
      setNormalizedDoc(buildLocalDocument(pages, filename, detectSubjectFromContext(filename, pages)));
      setNormalizationNotice('Server normalization was unavailable. Review the detected modules and source pages before generating an assessment.');
    } finally {
      if (version === normalizationVersion.current) setIsNormalizing(false);
    }
  }

  // Upload notes for a specific pending module
  async function handleUploadModule(moduleNumber, moduleFile) {
    if (!moduleFile || !moduleNumber) return;
    setUploadingModuleNum(moduleNumber);
    try {
      const extracted = await extractDocument(moduleFile, extractionMode, { skip_ocr: skipOcr });
      if (!extracted.success) throw new Error(extracted.error || 'Could not read this PDF.');
      const pages = extracted.pages;
      const { modules } = buildLocalDocument(
        pages, moduleFile.name, detectSubjectFromContext(moduleFile.name, pages), moduleNumber
      );
      const [module] = modules;
      if (!module) throw new Error(extracted.extractionNotice || 'The PDF contains no readable text.');
      setNormalizationNotice(extracted.extractionNotice || '');

      try {
        if (normalizedDoc) await addOrUpdateModuleApi(normalizedDoc, module);
      } catch (error) {
        console.warn('Backend module update:', error.message);
      }

      setNormalizedDoc(previous => {
        if (!previous) return previous;
        const modules = [...previous.modules.filter(item => item.moduleNumber !== moduleNumber), module]
          .sort((a, b) => a.moduleNumber - b.moduleNumber);
        const availableModules = modules.map(item => item.moduleNumber);
        const missingModules = [1, 2, 3, 4, 5].filter(number => !availableModules.includes(number));
        return { ...previous, modules, availableModules, missingModules };
      });
    } catch (error) {
      setNormalizationNotice(`Failed to extract Module ${moduleNumber}: ${error.message}`);
    } finally {
      setUploadingModuleNum(null);
    }
  }

  async function handleExtract() {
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
      const finalResult = await extractDocument(file, extractionMode, extractionOptions, (percent, message) => {
        setProgress(percent);
        setProgressMessage(message);
      });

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
  }

  function handleTextChange(pageNum, newText, moduleNumber) {
    const editPage = page => page.pageNumber === pageNum
      ? { ...page, text: newText, wordCount: newText.trim().split(/\s+/).filter(Boolean).length, edited: true }
      : page;

    if (moduleNumber) {
      setNormalizedDoc(previous => {
        if (!previous) return previous;
        const modules = previous.modules.map(module => {
          if (module.moduleNumber !== moduleNumber || !module.rawPages) return module;
          const editedPages = module.rawPages.map(editPage);
          return buildLocalDocument(editedPages, '', {}, moduleNumber).modules[0] ||
            { ...module, rawPages: editedPages, sections: [], topics: [], totalWords: 0, wordCount: 0 };
        });
        return { ...previous, modules };
      });
      return;
    }
    if (!result) return;
    const updatedPages = result.pages.map(editPage);
    setResult({ ...result, pages: updatedPages, comparison: undefined });
    void handleNormalize(updatedPages);
  }

  function getOrBuildNormalizedDoc() {
    if (normalizedDoc) return normalizedDoc.modules?.length ? normalizedDoc : null;
    if (!result?.pages?.length) return null;
    const filename = file?.name || '';
    const built = buildLocalDocument(result.pages, filename, detectSubjectFromContext(filename, result.pages));
    return built.modules.length ? built : null;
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
        paperMeta: { ...config.paperMeta, ...readInstitutionSettings(currentUser?.uid) },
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

  if (showWorkspaceLanding) {
    return (
      <LandingScreen
        onGetStarted={() => setShowWorkspaceLanding(false)}
        onNavigateToSection={section => {
          handleNavigate(section);
          setShowWorkspaceLanding(false);
        }}
      />
    );
  }

  function renderView() {
    switch (activeView) {
      case 'dashboard':
        return (
          <SmartQDashboard
            onNavigate={handleNavigate}
            file={file}
            normalizedDoc={normalizedDoc}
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
            normalizationNotice={normalizationNotice}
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
        return <SettingsView key={currentUser.uid} userId={currentUser.uid} />;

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
        onReturnHome={() => setShowWorkspaceLanding(true)}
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
          <Suspense fallback={<WorkspaceLoading />}>{renderView()}</Suspense>
        </main>
      </div>
    </div>
  );
}
