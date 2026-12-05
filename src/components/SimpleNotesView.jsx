/**
 * SimpleNotesView.jsx — SmartQ Advanced Interactive AI Learning System
 *
 * Upgraded strictly within the existing Simple Notes page scope:
 *   - Direct PDF upload inside Simple Notes OR seamless ingestion of staged normalizedDoc
 *   - Document Intelligence Engine (topic hierarchy, formulas, terms, prerequisites, simulations, knowledge graph)
 *   - Multi-Level Explanation System (Levels 1–5) + targeted single-component regeneration
 *   - Interactive Diagram Engine + Textbook Diagram Intelligence + Chapter Knowledge Graph
 *   - Algorithmic Interactive Simulation Lab (DS, Algorithms, OS, Networks, Automata, DB)
 *   - Interactive Knowledge Checks + Mistake Review + Adaptive Mastery & Remediation
 *   - Contextual AI Teacher (Direct / Guided / Exam + 11 Quick Actions + Voice + Diagram Upload)
 *   - Flashcards + Spaced Repetition (SM-2) + Active Recall + Quick Revision Planner + Exam Prep + Personal Notebook
 *   - Preserves A4 Print-to-PDF export, Markdown Copy, Continuous View, and SmartQ crimson/ivory theme
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  BookOpen,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  FileText,
  Copy,
  Check,
  Layers,
  Printer,
  CheckSquare,
  Download,
  Upload,
  Network,
  Cpu,
  HelpCircle,
  Bot,
  Clock,
  XCircle,
  ExternalLink,
  Bookmark,
  Send,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractPdfBrowser } from '../lib/browserExtractor';
import ClassroomShareModal from './classroom/ClassroomShareModal';
import {
  analyzeDocumentLearning,
  generateTopicLearning,
  regenerateLearningComponent,
  fetchLearningStateApi,
  saveLearningProgressApi,
  saveNotebookItemApi,
  uploadAndExtract,
  normalizeModules,
  recordStudentNotes,
} from './simpleNotes/simpleNotesApi';
import ExplanationWorkspace from './simpleNotes/ExplanationWorkspace';
import InteractiveDiagramEngine from './simpleNotes/InteractiveDiagramEngine';
import SimulationLab from './simpleNotes/SimulationLab';
import KnowledgeCheckStudio from './simpleNotes/KnowledgeCheckStudio';
import AITeacherPanel from './simpleNotes/AITeacherPanel';
import RevisionNotebookStudio from './simpleNotes/RevisionNotebookStudio';

const CACHE_PREFIX = 'smartq_learning_notes_v3_';

const WORKSPACE_TABS = [
  { id: 'learn', label: 'Learn & Explanations', icon: BookOpen },
  { id: 'visuals', label: 'Diagrams & Graph', icon: Network },
  { id: 'sim', label: 'Simulation Lab', icon: Cpu },
  { id: 'checks', label: 'Knowledge Checks', icon: HelpCircle },
  { id: 'teacher', label: 'AI Teacher', icon: Bot },
  { id: 'revision', label: 'Revision & Notebook', icon: Clock },
];

export default function SimpleNotesView({
  normalizedDoc,
  onUploadNotesClick,
  onOpenClassroom,
  subjectCode = 'BCS502',
  subjectName = 'Computer Networks',
}) {
  const { currentUser, userRole } = useAuth();
  const studentUid = currentUser?.uid || '';

  // Allow direct PDF upload right inside Simple Notes if user uploads here
  const [localDoc, setLocalDoc] = useState(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ percent: 0, message: '' });
  const [uploadError, setUploadError] = useState('');
  const pdfInputRef = useRef(null);

  const effectiveDoc = localDoc || normalizedDoc;

  // Document Intelligence State
  const [topics, setTopics] = useState([]);
  const [knowledgeGraph, setKnowledgeGraph] = useState({ nodes: [], edges: [] });
  const [docProfile, setDocProfile] = useState(null);
  const [docHash, setDocHash] = useState('');
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [topicError, setTopicError] = useState(null);

  // Learning Controls State
  const [difficulty, setDifficulty] = useState('intermediate');
  const [learningMode, setLearningMode] = useState('deep_understanding');
  const [chapterFilter, setChapterFilter] = useState('all');
  const [selectedTopicIds, setSelectedTopicIds] = useState(new Set());
  const [activeTopicId, setActiveTopicId] = useState(null);
  const [workspaceTab, setWorkspaceTab] = useState('learn');
  const [viewMode, setViewMode] = useState('single'); // 'single' | 'continuous'

  // Notes & Generation Status
  const [notesMap, setNotesMap] = useState({});
  const [statusMap, setStatusMap] = useState({});
  const [errorMap, setErrorMap] = useState({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ completed: 0, total: 0 });
  const [processingLabel, setProcessingLabel] = useState('');
  const [regeneratingAction, setRegeneratingAction] = useState('');
  const [remediationMap, setRemediationMap] = useState({});
  const abortControllerRef = useRef(null);

  // Adaptive Learning State (synced with backend Simple Notes store)
  const [learningState, setLearningState] = useState({
    completedTopicIds: [],
    mastery: {},
    mistakes: [],
    flashcards: [],
    notebook: { notes: [], bookmarks: [], highlights: [] },
    revisionSummary: { dueFlashcardCount: 0, difficultTopics: [], masteredTopics: [] },
  });

  // UI Helpers
  const [copiedTopicId, setCopiedTopicId] = useState(null);
  const [printScope, setPrintScope] = useState('selected');
  const [pendingTeacherPrompt, setPendingTeacherPrompt] = useState('');
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  // Reset localDoc if parent passes a new normalizedDoc
  useEffect(() => {
    if (normalizedDoc) setLocalDoc(null);
  }, [normalizedDoc]);

  // Direct PDF Upload Handler inside Simple Notes (strict validation)
  const handleDirectPdfUpload = async (file) => {
    if (!file) return;
    setUploadError('');
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setUploadError('Invalid file type. Please upload a valid PDF document.');
      return;
    }
    if (file.size === 0) {
      setUploadError('The uploaded PDF file is empty.');
      return;
    }
    if (file.size > 30 * 1024 * 1024) {
      setUploadError('File exceeds the 30MB limit. Please upload a smaller chapter PDF.');
      return;
    }

    setUploadingPdf(true);
    setUploadProgress({ percent: 8, message: 'Uploading and extracting PDF text & figures...' });
    try {
      let extracted = null;
      try {
        extracted = await uploadAndExtract(file, (pct, msg) => {
          if (isMountedRef.current) setUploadProgress({ percent: pct, message: msg });
        });
      } catch (extractErr) {
        if (
          extractErr.fallbackToBrowser ||
          String(extractErr.message).includes('PYTHON_UNAVAILABLE')
        ) {
          extracted = await extractPdfBrowser(file, (pct, msg) => {
            if (isMountedRef.current) setUploadProgress({ percent: pct, message: msg });
          });
        } else {
          throw extractErr;
        }
      }
      if (!extracted?.pages || extracted.pages.length === 0) {
        throw new Error('No readable pages were extracted from this PDF.');
      }
      setUploadProgress({ percent: 85, message: 'Organizing academic modules and topic hierarchy...' });
      const normRes = await normalizeModules(extracted.pages, null, file.name);
      if (!normRes?.normalizedDoc) {
        throw new Error('Could not structure modules from this PDF.');
      }
      if (isMountedRef.current) {
        setLocalDoc({ ...normRes.normalizedDoc, documentTitle: file.name });
        setUploadProgress({ percent: 100, message: 'Document ready!' });
      }
    } catch (err) {
      if (isMountedRef.current) setUploadError(err.message || 'Failed to process uploaded PDF.');
    } finally {
      if (isMountedRef.current) setUploadingPdf(false);
    }
  };

  // Step 1: Run Document Intelligence Analysis whenever effectiveDoc changes
  useEffect(() => {
    if (!effectiveDoc) {
      setTopics([]);
      setDocHash('');
      setKnowledgeGraph({ nodes: [], edges: [] });
      setDocProfile(null);
      setSelectedTopicIds(new Set());
      return;
    }

    let cancelled = false;
    async function analyzeDoc() {
      setLoadingTopics(true);
      setTopicError(null);
      setProcessingLabel('Analyzing document structure, topics, formulas, diagrams & prerequisites...');

      try {
        const res = await analyzeDocumentLearning(effectiveDoc);
        if (cancelled) return;

        if (!res.success || !Array.isArray(res.topics) || res.topics.length === 0) {
          throw new Error('No structured topics could be identified from this document.');
        }

        const hash = res.docHash || 'default_doc';
        setDocHash(hash);
        setTopics(res.topics);
        setKnowledgeGraph(res.knowledgeGraph || { nodes: [], edges: [] });
        setDocProfile(res.documentProfile || null);

        const allIds = new Set(res.topics.map((t) => t.topicId));
        setSelectedTopicIds(allIds);
        setActiveTopicId((prev) => (prev && allIds.has(prev) ? prev : res.topics[0]?.topicId ?? null));

        // Restore per-user cached notes from localStorage
        const cacheKey = `${CACHE_PREFIX}${studentUid ? studentUid + '_' : ''}${hash}`;
        let cached = {};
        try {
          const raw = localStorage.getItem(cacheKey);
          if (raw) cached = JSON.parse(raw);
        } catch {
          // ignore
        }

        const initNotes = {};
        const initStatus = {};
        res.topics.forEach((t) => {
          if (cached[t.topicId]) {
            initNotes[t.topicId] = cached[t.topicId];
            initStatus[t.topicId] = 'completed';
          } else {
            initStatus[t.topicId] = 'pending';
          }
        });
        setNotesMap(initNotes);
        setStatusMap(initStatus);

        // Fetch persisted learning state (mastery, flashcards, notebook, progress)
        try {
          const stateRes = await fetchLearningStateApi(hash);
          if (!cancelled && stateRes?.state) {
            setLearningState(stateRes.state);
          }
        } catch {
          // continue with clean default state
        }
      } catch (err) {
        if (!cancelled) setTopicError(err.message || 'Document analysis failed.');
      } finally {
        if (!cancelled) {
          setLoadingTopics(false);
          setProcessingLabel('');
        }
      }
    }

    analyzeDoc();
    return () => { cancelled = true; };
  }, [effectiveDoc, studentUid]);

  const saveNotesCache = useCallback(
    (updatedNotes, hash) => {
      if (!hash) return;
      try {
        const cacheKey = `${CACHE_PREFIX}${studentUid ? studentUid + '_' : ''}${hash}`;
        localStorage.setItem(cacheKey, JSON.stringify(updatedNotes));
      } catch {
        // ignore quota errors
      }
    },
    [studentUid]
  );

  // Group topics by module
  const moduleGroupedTopics = useMemo(() => {
    const map = new Map();
    topics.forEach((t) => {
      const mNum = t.moduleNumber || 1;
      if (!map.has(mNum)) {
        map.set(mNum, {
          moduleNumber: mNum,
          moduleTitle: t.moduleTitle || `Module ${mNum}`,
          topics: [],
        });
      }
      map.get(mNum).topics.push(t);
    });
    return Array.from(map.values()).sort((a, b) => a.moduleNumber - b.moduleNumber);
  }, [topics]);

  const visibleModuleGroups = useMemo(() => {
    if (chapterFilter === 'all') return moduleGroupedTopics;
    return moduleGroupedTopics.filter((g) => String(g.moduleNumber) === String(chapterFilter));
  }, [moduleGroupedTopics, chapterFilter]);

  const activeTopic = useMemo(() => {
    return topics.find((t) => t.topicId === activeTopicId) || topics[0] || null;
  }, [topics, activeTopicId]);

  const activeNote = activeTopic ? notesMap[activeTopic.topicId] : null;
  const selectedTopics = useMemo(() => topics.filter((t) => selectedTopicIds.has(t.topicId)), [topics, selectedTopicIds]);
  const totalTopicsCount = topics.length;
  const selectedCount = selectedTopicIds.size;
  const completedSelectedCount = useMemo(
    () => selectedTopics.filter((t) => statusMap[t.topicId] === 'completed').length,
    [selectedTopics, statusMap]
  );
  const allCompletedNotesList = useMemo(
    () =>
      topics
        .filter((t) => statusMap[t.topicId] === 'completed' && notesMap[t.topicId])
        .map((t) => ({
          ...notesMap[t.topicId],
          topicId: t.topicId,
          topicTitle: t.topicTitle,
          moduleNumber: t.moduleNumber,
        })),
    [topics, statusMap, notesMap]
  );
  const selectedCompletedNotesList = useMemo(
    () =>
      selectedTopics
        .filter((t) => statusMap[t.topicId] === 'completed' && notesMap[t.topicId])
        .map((t) => ({
          ...notesMap[t.topicId],
          topicId: t.topicId,
          topicTitle: t.topicTitle,
          moduleNumber: t.moduleNumber,
        })),
    [selectedTopics, statusMap, notesMap]
  );

  // Track active study time subtly every 30s for active topic
  useEffect(() => {
    if (!docHash || !activeTopic?.topicId) return;
    const timer = setInterval(() => {
      saveLearningProgressApi({
        docHash,
        topicId: activeTopic.topicId,
        topicTitle: activeTopic.topicTitle,
        addTimeSec: 30,
      }).catch(() => {});
    }, 30000);
    return () => clearInterval(timer);
  }, [docHash, activeTopic?.topicId, activeTopic?.topicTitle]);

  // Topic selection handlers
  const handleToggleTopic = (topicId) => {
    setSelectedTopicIds((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) next.delete(topicId);
      else next.add(topicId);
      return next;
    });
  };

  const handleToggleModule = (moduleNumber) => {
    const ids = topics.filter((t) => t.moduleNumber === moduleNumber).map((t) => t.topicId);
    const allSelected = ids.every((id) => selectedTopicIds.has(id));
    setSelectedTopicIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (allSelected ? next.delete(id) : next.add(id)));
      return next;
    });
  };

  // Modular Single-Topic Generator (controlled concurrency = 2, supports cancellation)
  const generateSingleTopic = async (topic, signal) => {
    setStatusMap((prev) => ({ ...prev, [topic.topicId]: 'generating' }));
    setProcessingLabel(`Generating interactive learning module for "${topic.topicTitle}"...`);
    try {
      const res = await generateTopicLearning(
        {
          topic,
          subjectCode: effectiveDoc?.subjectCode || subjectCode,
          subjectName: effectiveDoc?.subjectName || subjectName,
          difficulty,
          learningMode,
          documentTitle: effectiveDoc?.documentTitle || docProfile?.title || 'Course Notes',
        },
        signal
      );

      if (!res.success || !res.note) {
        throw new Error(res.error || 'Topic generation returned empty payload.');
      }

      if (isMountedRef.current) {
        setNotesMap((prev) => {
          const next = { ...prev, [topic.topicId]: res.note };
          saveNotesCache(next, docHash);
          return next;
        });
        setStatusMap((prev) => ({ ...prev, [topic.topicId]: 'completed' }));
        setErrorMap((prev) => {
          const next = { ...prev };
          delete next[topic.topicId];
          return next;
        });
        setBatchProgress((prev) => ({ ...prev, completed: prev.completed + 1 }));
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        if (isMountedRef.current) {
          setStatusMap((prev) => ({ ...prev, [topic.topicId]: notesMap[topic.topicId] ? 'completed' : 'pending' }));
        }
        return;
      }
      if (isMountedRef.current) {
        setStatusMap((prev) => ({ ...prev, [topic.topicId]: 'failed' }));
        setErrorMap((prev) => ({ ...prev, [topic.topicId]: err.message || 'Generation failed' }));
      }
    }
  };

  const handleGenerateSelected = async () => {
    if (selectedTopics.length === 0 || isGenerating) return;
    const pending = selectedTopics.filter((t) => statusMap[t.topicId] !== 'completed');
    const targets = pending.length > 0 ? pending : selectedTopics;

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGenerating(true);
    setBatchProgress({ completed: 0, total: targets.length });
    setProcessingLabel(`Preparing modular learning pipeline for ${targets.length} topic(s)...`);

    let nextIdx = 0;
    const worker = async () => {
      while (nextIdx < targets.length && !controller.signal.aborted && isMountedRef.current) {
        const current = targets[nextIdx++];
        await generateSingleTopic(current, controller.signal);
      }
    };

    const concurrency = Math.min(2, targets.length);
    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    if (isMountedRef.current) {
      setIsGenerating(false);
      setProcessingLabel('');
      if (userRole === 'student' && !controller.signal.aborted) {
        recordStudentNotes({
          topicCount: targets.length,
          subjectCode: effectiveDoc?.subjectCode || subjectCode,
          subjectName: effectiveDoc?.subjectName || subjectName,
        }).catch(() => {});
      }
    }
  };

  const handleCancelGeneration = () => {
    abortControllerRef.current?.abort();
    setIsGenerating(false);
    setProcessingLabel('Generation cancelled by user.');
    setTimeout(() => setProcessingLabel(''), 2500);
  };

  // Targeted Single-Component Regeneration (NEVER regenerates the entire chapter!)
  const handleRegenerateComponent = async (action) => {
    if (!activeTopic || !activeNote || regeneratingAction) return;
    setRegeneratingAction(action);
    try {
      const weakConcepts = learningState?.mastery?.[activeTopic.topicId]?.weakConcepts || [];
      const res = await regenerateLearningComponent({
        topic: activeTopic,
        currentNote: activeNote,
        action,
        subjectName: effectiveDoc?.subjectName || subjectName,
        weakConcepts,
      });

      if (res.success && res.patch) {
        if (action === 'remediation' && res.patch.remediation) {
          setRemediationMap((prev) => ({ ...prev, [activeTopic.topicId]: res.patch.remediation }));
        } else {
          setNotesMap((prev) => {
            const cur = prev[activeTopic.topicId] || {};
            const updated = { ...cur };

            if (action === 'simpler' && res.patch.level1Simple) {
              updated.explanations = { ...cur.explanations, level1Simple: res.patch.level1Simple };
              updated.understandConcept = res.patch.level1Simple;
            } else if (action === 'deeper' && res.patch.level3Deep) {
              updated.explanations = { ...cur.explanations, level3Deep: res.patch.level3Deep };
            } else if (action === 'analogy' && res.patch.realWorldAnalogy) {
              updated.pedagogy = { ...cur.pedagogy, realWorldAnalogy: res.patch.realWorldAnalogy };
            } else if (action === 'example' && res.patch.example) {
              updated.examples = [res.patch.example, ...(cur.examples || [])];
            } else if (action === 'visualization' && res.patch.visualization) {
              updated.visualization = res.patch.visualization;
            } else if (action === 'harder_quiz' && Array.isArray(res.patch.knowledgeChecks)) {
              updated.knowledgeChecks = [...res.patch.knowledgeChecks, ...(cur.knowledgeChecks || [])].slice(0, 8);
            }

            const next = { ...prev, [activeTopic.topicId]: updated };
            saveNotesCache(next, docHash);
            return next;
          });
        }
      }
    } catch (err) {
      console.error('[Regenerate component error]', err);
    } finally {
      if (isMountedRef.current) setRegeneratingAction('');
    }
  };

  // Mark Active Topic Complete / Incomplete
  const handleToggleTopicCompleted = async () => {
    if (!activeTopic) return;
    const isDone = (learningState.completedTopicIds || []).includes(activeTopic.topicId);
    try {
      const res = await saveLearningProgressApi({
        docHash,
        topicId: activeTopic.topicId,
        topicTitle: activeTopic.topicTitle,
        completed: !isDone,
      });
      if (res.state) setLearningState(res.state);
    } catch {
      // fallback local toggle
      setLearningState((prev) => ({
        ...prev,
        completedTopicIds: isDone
          ? prev.completedTopicIds.filter((id) => id !== activeTopic.topicId)
          : [...prev.completedTopicIds, activeTopic.topicId],
      }));
    }
  };

  // Save Bookmark to Personal Notebook
  const handleBookmarkItem = async (item) => {
    try {
      const res = await saveNotebookItemApi({
        docHash,
        type: 'bookmark',
        item,
      });
      if (res.notebook) {
        setLearningState((prev) => ({ ...prev, notebook: res.notebook }));
      }
    } catch {
      // ignore
    }
  };

  // Jump to another topic by name/keyword
  const handleJumpToTopicByName = (name) => {
    if (!name) return;
    const lower = name.toLowerCase();
    const found = topics.find((t) => t.topicTitle.toLowerCase().includes(lower) || lower.includes(t.topicTitle.toLowerCase()));
    if (found) {
      setActiveTopicId(found.topicId);
      setWorkspaceTab('learn');
    }
  };

  // Copy Markdown (Preserved)
  const handleCopyNotes = (topic, note) => {
    if (!note) return;
    const text = `# ${note.topicTitle} (Module ${note.moduleNumber})
Source Pages: [${(note.sourcePages || [1]).join(', ')}]

## Level 1 — Explain Simply
${note.explanations?.level1Simple || note.understandConcept}

## Level 2 — Build Intuition
${note.explanations?.level2Intuition || note.pedagogy?.whyWeNeedIt || ''}

## Level 3 — Deep Understanding
${note.explanations?.level3Deep || ''}

## How It Works
${(note.pedagogy?.howItWorks || note.howItWorks || []).map((s, i) => `${i + 1}. ${s}`).join('\n')}

## Remember This
${(note.pedagogy?.rememberThis || note.rememberThis || []).map((p) => `- ${p}`).join('\n')}
`;
    navigator.clipboard.writeText(text);
    setCopiedTopicId(topic.topicId);
    setTimeout(() => setCopiedTopicId(null), 2200);
  };

  const handleDownloadPdf = (scope = 'selected') => {
    setPrintScope(scope);
    setTimeout(() => window.print(), 120);
  };

  // =========================================================================
  // EMPTY STATE: Allow Direct PDF Upload inside Simple Notes OR Staged Upload
  // =========================================================================
  if (!effectiveDoc) {
    return (
      <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-[1600px] mx-auto font-sans">
        <div className="relative rounded-2xl border-2 border-dashed border-[#C91F32]/65 hover:border-[#EF3445] bg-gradient-to-b from-[#140D0E] via-[#100A0B] to-[#0D0708] p-5 sm:p-14 text-center max-w-2xl mx-auto my-8 shadow-[0_12px_40px_rgba(0,0,0,0.7)] space-y-5 overflow-hidden transition-all">
          <div className="w-16 h-16 rounded-2xl bg-[#2E1015] border border-[#C91F32]/70 flex items-center justify-center text-[#EF3445] shadow-[0_0_25px_rgba(201,31,50,0.4)] mx-auto">
            <BookOpen className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-bold font-serif text-white tracking-tight">
              Simple Notes — Interactive AI Learning Studio
            </h1>
            <p className="text-xs sm:text-[13px] text-[#B9B0A8] max-w-md mx-auto leading-relaxed">
              Upload any academic chapter PDF right here to unlock 5-level explanations, interactive diagrams,
              real algorithmic simulations, adaptive quizzes, an AI Professor, and spaced-repetition flashcards.
            </p>
          </div>

          {uploadError && (
            <div className="p-3 rounded-xl bg-red-950/40 border border-red-700/50 text-xs text-red-200 flex items-center justify-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadingPdf && (
            <div className="p-3.5 rounded-xl bg-[#1A1113] border border-[#C91F32]/40 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#F1E7D8]">
                <span className="flex items-center gap-2">
                  <RotateCcw className="w-3.5 h-3.5 animate-spin text-[#EF3445]" />
                  {uploadProgress.message}
                </span>
                <span className="font-mono">{uploadProgress.percent}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#0D0708] overflow-hidden">
                <div className="h-full bg-[#EF3445] transition-all" style={{ width: `${uploadProgress.percent}%` }} />
              </div>
            </div>
          )}

          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => handleDirectPdfUpload(e.target.files?.[0])}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={uploadingPdf}
              onClick={() => pdfInputRef.current?.click()}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#C91F32] via-[#B21B2B] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_20px_rgba(201,31,50,0.5)] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              <span>Upload PDF Directly Here</span>
            </button>

            {onUploadNotesClick && (
              <button
                type="button"
                onClick={onUploadNotesClick}
                className="px-5 py-3 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.22)] text-[#F1E7D8] text-xs font-semibold cursor-pointer inline-flex items-center gap-2"
              >
                <FileText className="w-4 h-4 text-[#EF3445]" />
                <span>Open Full PDF Uploader</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const topicsToPrint = printScope === 'selected'
    ? selectedTopics.filter((t) => notesMap[t.topicId])
    : topics.filter((t) => notesMap[t.topicId]);

  const completedTopicsCount = (learningState.completedTopicIds || []).length;
  const activeIsCompleted = activeTopic && (learningState.completedTopicIds || []).includes(activeTopic.topicId);
  const activeMastery = activeTopic ? learningState.mastery?.[activeTopic.topicId] : null;

  return (
    <div className="w-full min-h-full bg-[#090808] text-white px-3 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-[1600px] mx-auto space-y-4 sm:space-y-5 font-sans">
      {/* =====================================================================
          PRINTABLE A4 STUDY GUIDE (Preserved intact for @media print)
         ===================================================================== */}
      <div className="hidden print:block notes-printable-study-guide">
        <div className="border-b-2 border-black pb-4 mb-6 text-center">
          <div className="text-xs uppercase tracking-wider font-mono font-bold text-zinc-700">
            SmartQ Interactive AI Learning Platform
          </div>
          <h1 className="text-2xl font-bold font-serif uppercase tracking-tight mt-1 text-black">
            Interactive Visual Study Guide &amp; Exam Notes
          </h1>
          <div className="text-sm font-semibold mt-1 text-zinc-800">
            {effectiveDoc?.subjectName || subjectName} ({effectiveDoc?.subjectCode || subjectCode})
          </div>
          <div className="text-xs text-zinc-600 mt-0.5">
            Document: {effectiveDoc?.documentTitle || 'Course Notes'} · Topics Included: {topicsToPrint.length}
          </div>
        </div>

        {topicsToPrint.map((topic, pIdx) => {
          const note = notesMap[topic.topicId];
          if (!note) return null;
          return (
            <div key={topic.topicId} className="notes-printable-topic text-black space-y-3 mb-6">
              <div className="border-b border-black pb-2 flex items-center justify-between">
                <div>
                  <span className="text-xs font-mono font-bold uppercase text-red-800">
                    Module {topic.moduleNumber} · Topic {pIdx + 1}
                  </span>
                  <h2 className="text-xl font-bold font-serif text-black mt-0.5">{topic.topicTitle}</h2>
                </div>
                <div className="text-xs font-mono text-zinc-600">Pages: [{(topic.sourcePages || [1]).join(', ')}]</div>
              </div>
              <div className="p-3 bg-zinc-50 border-l-4 border-l-red-800 border border-zinc-200 text-xs">
                <strong>Explain Simply:</strong> {note.explanations?.level1Simple || note.understandConcept}
              </div>
              <div className="text-xs">
                <strong>Deep Mechanism:</strong> {note.explanations?.level3Deep || (note.howItWorks || []).join(' ')}
              </div>
              {note.examDrawingGuide && (
                <div className="p-3 bg-zinc-50 border border-zinc-300 text-xs">
                  <strong>Exam Drawing Guide:</strong> {note.examDrawingGuide.whatToDraw} (Labels:{' '}
                  {(note.examDrawingGuide.componentsToLabel || []).join(', ')})
                </div>
              )}
              {(note.pedagogy?.rememberThis || note.rememberThis)?.length > 0 && (
                <ul className="list-disc list-inside text-xs">
                  {(note.pedagogy?.rememberThis || note.rememberThis).map((pt, i) => <li key={i}>{pt}</li>)}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* =====================================================================
          TOP WORKSPACE BANNER & DOCUMENT INPUT / LEARNING CONFIGURATION DECK
         ===================================================================== */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#170D0E] via-[#120B0C] to-[#0D0708] border border-[rgba(210,170,150,0.18)] p-4 sm:p-6 shadow-[0_12px_36px_rgba(0,0,0,0.65)] space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#B9B0A8]">
              <span className="w-2 h-2 rounded-full bg-[#EF3445]" />
              <span className="text-[#F1E7D8] font-semibold">
                {effectiveDoc?.documentTitle || docProfile?.title || 'Uploaded Notes'}
              </span>
              <span>·</span>
              <span>{effectiveDoc?.subjectName || subjectName} ({effectiveDoc?.subjectCode || subjectCode})</span>
              {docProfile && (
                <>
                  <span>·</span>
                  <span>{docProfile.totalPages} pages · {docProfile.totalImages} figures · ~{docProfile.estimatedMinutes} min study</span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
              Simple <span className="text-[#EF3445]">Notes</span> Interactive Learning System
            </h1>
          </div>

          {/* Primary Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => handleDirectPdfUpload(e.target.files?.[0])}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              disabled={uploadingPdf}
              className="text-xs py-2 px-3 rounded-xl bg-[#1A1112] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer"
              title="Upload another PDF directly inside Simple Notes"
            >
              <Upload className="w-3.5 h-3.5 text-[#EF3445]" />
              <span>{uploadingPdf ? `${uploadProgress.percent}%` : 'Upload PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadPdf('selected')}
              disabled={completedSelectedCount === 0}
              className="text-xs py-2 px-3 rounded-xl bg-[#1A1112] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Printer className="w-3.5 h-3.5 text-[#EF3445]" />
              <span>PDF ({completedSelectedCount})</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadPdf('all')}
              disabled={Object.values(statusMap).filter((s) => s === 'completed').length === 0}
              className="text-xs py-2 px-3 rounded-xl bg-[#1A1112] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>All PDF</span>
            </button>

            {userRole === 'teacher' && (
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                disabled={allCompletedNotesList.length === 0}
                className="text-xs py-2 px-3.5 rounded-xl bg-[#0D2418] hover:bg-[#123322] border border-[rgba(25,185,120,0.45)] text-[#19B978] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors"
                title="Send generated study notes to all students"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send to Students ({allCompletedNotesList.length})</span>
              </button>
            )}

            {isGenerating ? (
              <button
                type="button"
                onClick={handleCancelGeneration}
                className="px-4 py-2 rounded-xl bg-red-950/80 hover:bg-red-900 border border-red-500/60 text-red-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Cancel ({batchProgress.completed}/{batchProgress.total})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGenerateSelected}
                disabled={loadingTopics || selectedCount === 0}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C91F32] via-[#B21B2B] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_18px_rgba(201,31,50,0.45)] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {completedSelectedCount === selectedCount && selectedCount > 0
                    ? `Regenerate Selected (${selectedCount})`
                    : `Generate Learning Notes (${selectedCount})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Learning Configuration Bar: Chapter, Difficulty, Mode, Overall Progress */}
        <div className="pt-3 border-t border-[rgba(210,170,150,0.14)] flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <label htmlFor="sn-chapter-select" className="text-[#B9B0A8] text-[11px]">Chapter:</label>
            <select
              id="sn-chapter-select"
              value={chapterFilter}
              onChange={(e) => setChapterFilter(e.target.value)}
              className="bg-[#1A1113] border border-[rgba(210,170,150,0.2)] rounded-lg px-2.5 py-1 text-white text-xs cursor-pointer"
            >
              <option value="all">All Modules ({moduleGroupedTopics.length})</option>
              {moduleGroupedTopics.map((g) => (
                <option key={g.moduleNumber} value={g.moduleNumber}>Module {g.moduleNumber}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="sn-difficulty-select" className="text-[#B9B0A8] text-[11px]">Difficulty:</label>
            <select
              id="sn-difficulty-select"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="bg-[#1A1113] border border-[rgba(210,170,150,0.2)] rounded-lg px-2.5 py-1 text-white text-xs cursor-pointer"
            >
              <option value="beginner">Beginner (Fundamentals)</option>
              <option value="intermediate">Intermediate (Balanced)</option>
              <option value="advanced">Advanced (Deep Technical)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="sn-mode-select" className="text-[#B9B0A8] text-[11px]">Learning Mode:</label>
            <select
              id="sn-mode-select"
              value={learningMode}
              onChange={(e) => setLearningMode(e.target.value)}
              className="bg-[#1A1113] border border-[rgba(210,170,150,0.2)] rounded-lg px-2.5 py-1 text-white text-xs cursor-pointer"
            >
              <option value="deep_understanding">Deep Understanding</option>
              <option value="visual_interactive">Visual &amp; Simulation</option>
              <option value="exam_mastery">Exam Mastery</option>
              <option value="quick_revision">Quick Revision</option>
            </select>
          </div>

          <div className="w-full sm:w-auto sm:ml-auto flex items-center justify-between sm:justify-end gap-3 font-mono text-[11px] text-[#B9B0A8]">
            <span className="flex items-center gap-1">
              <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
              Completed: <strong className="text-white">{completedTopicsCount}/{totalTopicsCount}</strong>
            </span>
            {learningState?.revisionSummary?.dueFlashcardCount > 0 && (
              <button
                type="button"
                onClick={() => setWorkspaceTab('revision')}
                className="px-2 py-0.5 rounded-full bg-[#2E1015] border border-[#EF3445]/60 text-[#EF3445] cursor-pointer"
              >
                {learningState.revisionSummary.dueFlashcardCount} cards due
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Processing Status Ribbon (Real Stages) */}
      {(loadingTopics || isGenerating || uploadingPdf || processingLabel) && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-2xl bg-[#170D0E] border border-[#C91F32]/45 flex flex-col gap-2 print:hidden"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-semibold text-white">
              <RotateCcw className="w-3.5 h-3.5 animate-spin text-[#EF3445]" />
              <span>{uploadingPdf ? uploadProgress.message : processingLabel || 'Processing learning content...'}</span>
            </span>
            {isGenerating && (
              <span className="font-mono text-[#F1E7D8]">
                {batchProgress.completed} / {batchProgress.total} topics
              </span>
            )}
          </div>
          {isGenerating && batchProgress.total > 0 && (
            <div className="w-full h-1.5 rounded-full bg-[#0D0708] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#C91F32] to-[#EF3445] transition-all duration-300"
                style={{ width: `${Math.round((batchProgress.completed / batchProgress.total) * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {(topicError || uploadError) && (
        <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-800/50 text-xs text-red-200 flex items-center gap-2 print:hidden">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{topicError || uploadError}</span>
        </div>
      )}

      {/* =====================================================================
          MAIN SPLIT WORKSPACE: INTERNAL TOPIC HIERARCHY + INTERACTIVE STUDIO
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start print:hidden">
        {/* LEFT COLUMN: STRUCTURED TOPIC HIERARCHY & MASTERY NAVIGATOR (col-span-3) */}
        <aside
          aria-label="Chapter topics navigation"
          className="lg:col-span-3 rounded-2xl bg-gradient-to-b from-[#140D0E] via-[#100A0B] to-[#0D0708] border border-[rgba(210,170,150,0.18)] p-4 shadow-lg space-y-3.5 max-h-[380px] lg:max-h-[900px] overflow-y-auto"
        >
          <div className="space-y-2 pb-3 border-b border-[rgba(210,170,150,0.16)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
                <Layers className="w-4 h-4 text-[#EF3445]" />
                <span>Topic Hierarchy</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#1A1113] text-[#F1E7D8]">
                {totalTopicsCount}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedTopicIds(new Set(topics.map((t) => t.topicId)))}
                className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-[#1A1112] hover:bg-[#241618] border border-[rgba(210,170,150,0.18)] text-white cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedTopicIds(new Set())}
                className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-[#1A1112] hover:bg-[#241618] border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] cursor-pointer"
              >
                Clear
              </button>
              <span className="ml-auto text-[10px] font-mono text-[#B9B0A8]">{selectedCount} sel</span>
            </div>
          </div>

          <div className="space-y-3.5">
            {visibleModuleGroups.map((group) => {
              const ids = group.topics.map((t) => t.topicId);
              const allChecked = ids.length > 0 && ids.every((id) => selectedTopicIds.has(id));
              return (
                <div key={group.moduleNumber} className="space-y-1.5">
                  <div className="px-2.5 py-1.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.14)] flex items-center justify-between text-[11px]">
                    <label className="flex items-center gap-2 cursor-pointer font-bold text-white">
                      <input
                        type="checkbox"
                        checked={allChecked}
                        onChange={() => handleToggleModule(group.moduleNumber)}
                        className="w-3.5 h-3.5 accent-[#EF3445] cursor-pointer"
                      />
                      <span>Module {group.moduleNumber}</span>
                    </label>
                    <span className="text-[10px] font-mono text-[#B9B0A8]">
                      {group.topics.filter((t) => statusMap[t.topicId] === 'completed').length}/{group.topics.length}
                    </span>
                  </div>

                  <div className="space-y-1 pl-0.5">
                    {group.topics.map((topic) => {
                      const isActive = activeTopic?.topicId === topic.topicId;
                      const isChecked = selectedTopicIds.has(topic.topicId);
                      const status = statusMap[topic.topicId] || 'pending';
                      const mScore = learningState?.mastery?.[topic.topicId]?.score;
                      const isDone = (learningState.completedTopicIds || []).includes(topic.topicId);

                      return (
                        <div
                          key={topic.topicId}
                          className={`px-2.5 py-2 rounded-xl text-xs border transition-all flex items-start gap-2 ${
                            isActive
                              ? 'bg-gradient-to-r from-[#7E1523]/75 via-[#4D0E16]/70 to-[#29080D]/60 border-[rgba(239,52,69,0.7)] text-white'
                              : 'bg-[#1A1112]/50 border-transparent text-[#B9B0A8] hover:bg-[#1A1112] hover:text-white'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleTopic(topic.topicId)}
                            aria-label={`Select ${topic.topicTitle}`}
                            className="w-3.5 h-3.5 accent-[#EF3445] mt-0.5 shrink-0 cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() => setActiveTopicId(topic.topicId)}
                            className="flex-1 text-left min-w-0 cursor-pointer space-y-0.5"
                          >
                            <div className="flex items-center gap-1.5">
                              {status === 'completed' ? (
                                <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                              ) : status === 'generating' ? (
                                <RotateCcw className="w-3 h-3 text-[#EF3445] animate-spin shrink-0" />
                              ) : status === 'failed' ? (
                                <AlertCircle className="w-3 h-3 text-red-400 shrink-0" />
                              ) : (
                                <span className="w-2 h-2 rounded-full bg-[#B9B0A8]/40 shrink-0" />
                              )}
                              <span className="truncate font-medium text-[11.5px]">{topic.topicTitle}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#B9B0A8]/80">
                              <span>p.{topic.sourcePages?.[0] || 1}</span>
                              {topic.recommendedSimulations?.length > 0 && <span className="text-sky-400">· Sim</span>}
                              {topic.hasDiagrams && <span className="text-amber-300">· Fig</span>}
                              {typeof mScore === 'number' && (
                                <span className={mScore >= 80 ? 'text-emerald-400' : mScore < 60 ? 'text-red-400' : 'text-amber-300'}>
                                  · {mScore}%
                                </span>
                              )}
                              {isDone && <span className="text-emerald-400">✓</span>}
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* RIGHT COLUMN: INTERACTIVE LEARNING WORKSPACE (col-span-9) */}
        <div className="lg:col-span-9 space-y-4">
          {/* Active Topic Header + Single/Continuous Toggle */}
          {activeTopic && (
            <div className="rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.18)] p-4 sm:p-5 space-y-3 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-md bg-[#2E1015] border border-[#C91F32]/50 text-[#EF3445] font-bold">
                    Module {activeTopic.moduleNumber}
                  </span>
                  <span className="text-[10px] font-mono text-[#B9B0A8] bg-[#1A1113] px-2.5 py-0.5 rounded-md border border-[rgba(210,170,150,0.16)]">
                    Pages: [{(activeTopic.sourcePages || [1]).join(', ')}]
                  </span>
                  {activeTopic.estimatedMinutes && (
                    <span className="text-[10px] font-mono text-[#B9B0A8]">~{activeTopic.estimatedMinutes} min</span>
                  )}
                  {activeMastery && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#1A1113] text-emerald-300 border border-emerald-700/40">
                      Mastery: {activeMastery.score}%
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleTopicCompleted}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer border ${
                      activeIsCompleted
                        ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                        : 'bg-[#1A1113] border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{activeIsCompleted ? 'Completed' : 'Mark Complete'}</span>
                  </button>

                  {activeNote && (
                    <button
                      type="button"
                      onClick={() => handleCopyNotes(activeTopic, activeNote)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.18)] text-[11px] text-[#F1E7D8] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedTopicId === activeTopic.topicId ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => generateSingleTopic(activeTopic)}
                    disabled={statusMap[activeTopic.topicId] === 'generating'}
                    className="px-2.5 py-1.5 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.18)] text-[11px] text-[#F1E7D8] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${statusMap[activeTopic.topicId] === 'generating' ? 'animate-spin text-[#EF3445]' : ''}`} />
                    <span>{activeNote ? 'Regenerate' : 'Generate'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode((v) => (v === 'single' ? 'continuous' : 'single'))}
                    className="px-2.5 py-1.5 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.18)] text-[11px] text-[#B9B0A8] hover:text-white cursor-pointer"
                  >
                    {viewMode === 'single' ? 'Continuous View' : 'Interactive Studio'}
                  </button>
                </div>
              </div>

              <h2 className="text-xl sm:text-2xl font-bold font-serif text-white tracking-tight">
                {activeTopic.topicTitle}
              </h2>

              {/* Primary Internal Learning Workspace Tabs (Single Scrollable Row) */}
              {viewMode === 'single' && (
                <div
                  role="tablist"
                  aria-label="Simple Notes Learning Workspace"
                  className="flex items-center gap-1 overflow-x-auto flex-nowrap pt-1 border-t border-[rgba(210,170,150,0.14)]"
                >
                  {WORKSPACE_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const selected = workspaceTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setWorkspaceTab(tab.id)}
                        className={`flex-none px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          selected
                            ? 'text-white border-b-2 border-b-[#EF3445] bg-[#241215]/70'
                            : 'text-[#B9B0A8] hover:text-white border-b-2 border-b-transparent'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${selected ? 'text-[#EF3445]' : 'text-[#B9B0A8]'}`} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* CONTINUOUS VIEW MODE (Preserved for uninterrupted reading of selected topics) */}
          {viewMode === 'continuous' ? (
            <div className="space-y-5">
              {selectedTopics.map((t) => {
                const n = notesMap[t.topicId];
                return (
                  <div
                    key={t.topicId}
                    className="rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.18)] p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-[rgba(210,170,150,0.14)] pb-2">
                      <h3 className="text-lg font-bold font-serif text-white">{t.topicTitle}</h3>
                      <span className="text-[11px] font-mono text-[#B9B0A8]">
                        Module {t.moduleNumber} · p.{(t.sourcePages || [1]).join(',')}
                      </span>
                    </div>
                    {!n ? (
                      <button
                        type="button"
                        onClick={() => generateSingleTopic(t)}
                        className="px-4 py-2 rounded-xl bg-[#C91F32] text-white text-xs font-semibold cursor-pointer"
                      >
                        Generate Notes for {t.topicTitle}
                      </button>
                    ) : (
                      <ExplanationWorkspace
                        topic={t}
                        note={n}
                        onBookmarkItem={handleBookmarkItem}
                        onJumpToTopicByName={handleJumpToTopicByName}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            /* SINGLE-TOPIC INTERACTIVE STUDIO TABS */
            activeTopic && (
              <div className="space-y-4">
                {/* Tab: Learn & Explanations */}
                {workspaceTab === 'learn' && (
                  <>
                    {statusMap[activeTopic.topicId] === 'generating' ? (
                      <div className="p-12 rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.18)] text-center space-y-3">
                        <RotateCcw className="w-8 h-8 animate-spin text-[#EF3445] mx-auto" />
                        <div className="text-sm font-semibold text-white">
                          Building 5-Level Explanations, Analogies, Diagrams &amp; Exercises...
                        </div>
                        <p className="text-xs text-[#B9B0A8]">
                          Grounding strictly in pages [{(activeTopic.sourcePages || [1]).join(', ')}].
                        </p>
                      </div>
                    ) : !activeNote ? (
                      <div className="p-10 rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.18)] text-center space-y-4">
                        <div className="text-sm font-semibold text-white">
                          Ready to Transform &quot;{activeTopic.topicTitle}&quot; into an Interactive Lesson
                        </div>
                        {errorMap[activeTopic.topicId] && (
                          <div className="text-xs text-red-300">{errorMap[activeTopic.topicId]}</div>
                        )}
                        <p className="text-xs text-[#B9B0A8] max-w-md mx-auto">
                          Generate 5-level explanations (Simple → Intuition → Deep Tech → Engineering Example → Exam Answer),
                          interactive diagrams, exercises, and flashcards on demand for this topic.
                        </p>
                        <button
                          type="button"
                          onClick={() => generateSingleTopic(activeTopic)}
                          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>Generate Interactive Lesson for This Topic</span>
                        </button>
                      </div>
                    ) : (
                      <ExplanationWorkspace
                        topic={activeTopic}
                        note={activeNote}
                        onRegenerateComponent={handleRegenerateComponent}
                        regeneratingAction={regeneratingAction}
                        onBookmarkItem={handleBookmarkItem}
                        onJumpToTopicByName={handleJumpToTopicByName}
                      />
                    )}
                  </>
                )}

                {/* Tab: Interactive Diagrams, Textbook Figures & Knowledge Graph */}
                {workspaceTab === 'visuals' && (
                  <InteractiveDiagramEngine
                    key={activeTopic.topicId}
                    topic={activeTopic}
                    note={activeNote}
                    knowledgeGraph={knowledgeGraph}
                    masteryMap={learningState.mastery || {}}
                    subjectName={effectiveDoc?.subjectName || subjectName}
                    onRegenerateVisual={() => handleRegenerateComponent('visualization')}
                    regeneratingVisual={regeneratingAction === 'visualization'}
                    onSelectTopicId={(id) => {
                      setActiveTopicId(id);
                      setWorkspaceTab('learn');
                    }}
                    onBookmarkItem={handleBookmarkItem}
                  />
                )}

                {/* Tab: Algorithmic Simulation Lab */}
                {workspaceTab === 'sim' && (
                  <SimulationLab
                    key={activeTopic.topicId}
                    topic={activeTopic}
                    recommendedSimulations={activeTopic.recommendedSimulations || activeNote?.recommendedSimulations || []}
                  />
                )}

                {/* Tab: Interactive Knowledge Checks & Adaptive Mastery */}
                {workspaceTab === 'checks' && (
                  <KnowledgeCheckStudio
                    key={activeTopic.topicId}
                    docHash={docHash}
                    topic={activeTopic}
                    note={activeNote}
                    mastery={activeMastery}
                    onMasteryUpdated={(updatedMastery, updatedMistakes) => {
                      setLearningState((prev) => ({
                        ...prev,
                        mastery: { ...(prev.mastery || {}), [activeTopic.topicId]: updatedMastery },
                        mistakes: updatedMistakes || prev.mistakes,
                      }));
                    }}
                    onRegenerateComponent={handleRegenerateComponent}
                    regeneratingAction={regeneratingAction}
                    remediationPlan={remediationMap[activeTopic.topicId] || null}
                    onAskTeacherAboutMistake={(prompt) => {
                      setPendingTeacherPrompt(prompt);
                      setWorkspaceTab('teacher');
                    }}
                  />
                )}

                {/* Tab: Contextual AI Teacher */}
                {workspaceTab === 'teacher' && (
                  <AITeacherPanel
                    topic={activeTopic}
                    note={activeNote}
                    documentTitle={effectiveDoc?.documentTitle || docProfile?.title || 'Course Notes'}
                    subjectName={effectiveDoc?.subjectName || subjectName}
                    recentMistakes={learningState.mistakes || []}
                    pendingPrompt={pendingTeacherPrompt}
                    onClearPendingPrompt={() => setPendingTeacherPrompt('')}
                  />
                )}

                {/* Tab: Flashcards, Spaced Repetition, Quick Revision, Exam Prep & Personal Notebook */}
                {workspaceTab === 'revision' && (
                  <RevisionNotebookStudio
                    docHash={docHash}
                    topics={topics}
                    notesMap={notesMap}
                    activeTopic={activeTopic}
                    learningState={learningState}
                    onLearningStateUpdated={(nextState) => setLearningState(nextState)}
                    onSelectTopicId={(id) => {
                      setActiveTopicId(id);
                      setWorkspaceTab('learn');
                    }}
                  />
                )}

                {/* Preserved Supplementary YouTube Walkthrough Strip */}
                <div className="p-3.5 rounded-xl bg-[#140D0E] border border-[rgba(210,170,150,0.16)] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 text-[#B9B0A8]">
                    <Bookmark className="w-4 h-4 text-[#EF3445]" />
                    <span>Want a supplementary video lecture walkthrough for <strong className="text-white">{activeTopic.topicTitle}</strong>?</span>
                  </div>
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                      `${effectiveDoc?.subjectName || subjectName} ${activeTopic.topicTitle} engineering lecture`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] inline-flex items-center gap-1.5"
                  >
                    <span>Search YouTube</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )
          )}
        </div>
      </div>

      <ClassroomShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        mode="notes"
        defaultTitle={`${effectiveDoc?.subjectCode || subjectCode} Study Notes (${allCompletedNotesList.length} Topics)`}
        subjectCode={effectiveDoc?.subjectCode || subjectCode}
        subjectName={effectiveDoc?.subjectName || subjectName}
        allCompletedNotes={allCompletedNotesList}
        selectedCompletedNotes={selectedCompletedNotesList}
        onOpenClassroom={onOpenClassroom}
      />
    </div>
  );
}
