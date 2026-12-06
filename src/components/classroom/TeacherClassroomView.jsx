import { useState, useEffect, useCallback } from 'react';
import {
  Award,
  BookOpen,
  FileText,
  Users,
  RefreshCw,
  Plus,
  Trash2,
  Download,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  Unlock,
  Send,
  X,
  Loader2,
  AlertCircle,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  fetchTeacherClassroomOverview,
  updateQuizStatusApi,
  deletePublishedQuizApi,
  deleteSharedNotesApi,
  deleteSharedPaperApi,
  publishQuizToStudents,
} from '../../lib/apiClient';
import ClassroomShareModal from './ClassroomShareModal';
import ClassroomInviteCode from './ClassroomInviteCode';
import QuestionPaperPreviewSheet from '../QuestionPaperPreviewSheet';

function formatDuration(sec) {
  const s = Math.max(0, Number(sec || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function TeacherClassroomView({
  generatedPaper,
  generatedMCQs,
  onNavigate,
}) {
  const [activeTab, setActiveTab] = useState('quizzes'); // 'quizzes' | 'notes' | 'papers'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState({
    classroom: null,
    sharedNotes: [],
    sharedPapers: [],
    quizzes: [],
    totalSubmissions: 0,
  });

  const [selectedQuizId, setSelectedQuizId] = useState(null);
  const [expandedSubId, setExpandedSubId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  // Preview modals
  const [previewPaperRecord, setPreviewPaperRecord] = useState(null);
  const [previewNotesRecord, setPreviewNotesRecord] = useState(null);
  const [shareCurrentPaperOpen, setShareCurrentPaperOpen] = useState(false);

  // Custom Quiz Builder Modal
  const [builderOpen, setBuilderOpen] = useState(false);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizSubjCode, setQuizSubjCode] = useState('BCS502');
  const [quizSubjName, setQuizSubjName] = useState('Computer Networks');
  const [quizDuration, setQuizDuration] = useState(15);
  const [quizMarksPerQ, setQuizMarksPerQ] = useState(1);
  const quizInstructions = 'Answer all questions carefully before submitting.';
  const [quizQuestions, setQuizQuestions] = useState([
    {
      question: '',
      options: { A: '', B: '', C: '', D: '' },
      correctAnswer: 'A',
      explanation: '',
    },
  ]);
  const [creatingQuiz, setCreatingQuiz] = useState(false);
  const [builderError, setBuilderError] = useState('');

  const applyOverviewData = useCallback((data) => {
    setOverview({
      classroom: data.classroom ?? null,
      sharedNotes: data.sharedNotes || [],
      sharedPapers: data.sharedPapers || [],
      quizzes: data.quizzes || [],
      totalSubmissions: data.totalSubmissions || 0,
    });
    setSelectedQuizId((prev) => {
      if (prev && (data.quizzes || []).some((q) => q.id === prev)) return prev;
      return data.quizzes?.[0]?.id || null;
    });
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchTeacherClassroomOverview();
      applyOverviewData(data);
    } catch (err) {
      setError(err.message || 'Failed to load classroom data.');
    } finally {
      setLoading(false);
    }
  }, [applyOverviewData]);

  useEffect(() => {
    let cancelled = false;
    fetchTeacherClassroomOverview()
      .then((data) => {
        if (!cancelled) applyOverviewData(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load classroom data.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyOverviewData]);

  const selectedQuiz =
    overview.quizzes.find((q) => q.id === selectedQuizId) || overview.quizzes[0] || null;

  const activeQuizCount = overview.quizzes.filter((q) => q.status === 'active').length;

  async function handleToggleQuizField(quiz, field, nextVal) {
    setBusyId(quiz.id);
    try {
      await updateQuizStatusApi(quiz.id, { [field]: nextVal });
      await loadOverview();
    } catch (err) {
      alert(err.message || 'Failed to update quiz');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteQuiz(quizId) {
    if (!window.confirm('Delete this quiz and all student marks for it?')) return;
    setBusyId(quizId);
    try {
      await deletePublishedQuizApi(quizId);
      await loadOverview();
    } catch (err) {
      alert(err.message || 'Failed to delete quiz');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteNotes(id) {
    if (!window.confirm('Remove this shared notes package from Student Portal?')) return;
    setBusyId(id);
    try {
      await deleteSharedNotesApi(id);
      await loadOverview();
    } catch (err) {
      alert(err.message || 'Failed to remove shared notes');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeletePaper(id) {
    if (!window.confirm('Remove this shared question paper from Student Portal?')) return;
    setBusyId(id);
    try {
      await deleteSharedPaperApi(id);
      await loadOverview();
    } catch (err) {
      alert(err.message || 'Failed to remove shared paper');
    } finally {
      setBusyId(null);
    }
  }

  function handleExportMarksCsv(quiz) {
    if (!quiz) return;
    const rows = [
      ['Rank/No', 'Student Name', 'Student Email', 'Score', 'Total Marks', 'Percentage', 'Time Taken (s)', 'Submitted At'],
      ...(quiz.submissions || []).map((s, idx) => [
        idx + 1,
        `"${String(s.studentName || '').replace(/"/g, '""')}"`,
        `"${String(s.studentEmail || '').replace(/"/g, '""')}"`,
        s.score,
        s.totalMarks,
        `${s.percentage}%`,
        s.timeTakenSeconds || 0,
        `"${s.submittedAt}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${quiz.quizCode || 'quiz'}_student_marks.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function openCustomQuizBuilder(useSessionMcqs = false) {
    setBuilderError('');
    if (useSessionMcqs && generatedMCQs?.mcqs?.length > 0) {
      setQuizTitle(`${generatedMCQs.subjectCode || 'SmartQ'} Assessment Quiz`);
      setQuizSubjCode(generatedMCQs.subjectCode || 'BCS502');
      setQuizSubjName(generatedMCQs.subjectName || 'Computer Networks');
      setQuizQuestions(
        generatedMCQs.mcqs.map((m) => ({
          question: m.question || '',
          options: m.options && !Array.isArray(m.options)
            ? { A: m.options.A || '', B: m.options.B || '', C: m.options.C || '', D: m.options.D || '' }
            : { A: '', B: '', C: '', D: '' },
          correctAnswer: m.correctAnswer || 'A',
          explanation: m.explanation || '',
        }))
      );
    } else {
      setQuizTitle('');
      setQuizQuestions([
        {
          question: '',
          options: { A: '', B: '', C: '', D: '' },
          correctAnswer: 'A',
          explanation: '',
        },
      ]);
    }
    setBuilderOpen(true);
  }

  async function handlePublishBuiltQuiz(e) {
    e.preventDefault();
    setBuilderError('');
    setCreatingQuiz(true);
    try {
      const cleaned = quizQuestions.map((q, idx) => {
        if (!q.question.trim()) throw new Error(`Question ${idx + 1} text is required.`);
        if (!q.options.A.trim() || !q.options.B.trim()) {
          throw new Error(`Question ${idx + 1} must have at least Options A and B.`);
        }
        return {
          question: q.question.trim(),
          options: {
            A: q.options.A.trim(),
            B: q.options.B.trim(),
            ...(q.options.C.trim() ? { C: q.options.C.trim() } : {}),
            ...(q.options.D.trim() ? { D: q.options.D.trim() } : {}),
          },
          correctAnswer: q.correctAnswer || 'A',
          explanation: q.explanation.trim(),
        };
      });

      const created = await publishQuizToStudents({
        title: quizTitle.trim() || `${quizSubjCode} Live Quiz`,
        subjectCode: quizSubjCode.trim(),
        subjectName: quizSubjName.trim(),
        instructions: quizInstructions.trim(),
        durationMinutes: Number(quizDuration || 0),
        marksPerQuestion: Number(quizMarksPerQ || 1),
        showAnswersAfterSubmit: true,
        allowRetake: false,
        mcqs: cleaned,
      });

      setBuilderOpen(false);
      await loadOverview();
      if (created?.id) setSelectedQuizId(created.id);
    } catch (err) {
      setBuilderError(err.message || 'Failed to publish quiz.');
    } finally {
      setCreatingQuiz(false);
    }
  }

  return (
    <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-[1600px] mx-auto space-y-5 sm:space-y-6 select-none font-sans">
      {/* 1. Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#170D0E] via-[#120B0C] to-[#0D0708] border border-[rgba(210,170,150,0.18)] p-4 sm:p-7 shadow-[0_12px_36px_rgba(0,0,0,0.65)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="absolute top-0 right-0 w-80 h-40 bg-[#C91F32]/10 blur-[60px] pointer-events-none rounded-full" />

        <div className="relative z-10 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#B9B0A8]">
            <span className="w-2 h-2 rounded-full bg-[#EF3445] shadow-[0_0_8px_#EF3445]" />
            <span className="text-[#F1E7D8] font-semibold">Faculty Distribution &amp; Assessment Control</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
            Classroom <span className="text-[#EF3445]">&amp; Quiz Marks</span> Center
          </h1>
          <p className="text-xs sm:text-[13px] text-[#B9B0A8] max-w-2xl leading-relaxed">
            Manage study notes &amp; question papers sent to students, conduct live MCQ quizzes, and inspect student marks in real time.
          </p>
          {overview.classroom?.inviteCode && (
            <div className="space-y-2 rounded-xl border border-white/15 p-3">
              <ClassroomInviteCode code={overview.classroom.inviteCode} />
              <p className="text-xs text-[#B9B0A8]">{overview.classroom.memberCount} enrolled</p>
            </div>
          )}
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#EF3445] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {generatedPaper && (
            <button
              type="button"
              onClick={() => setShareCurrentPaperOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#0D2418] hover:bg-[#123322] border border-[rgba(25,185,120,0.45)] text-[#19B978] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Current Paper</span>
            </button>
          )}

          {generatedMCQs?.mcqs?.length > 0 && (
            <button
              type="button"
              onClick={() => openCustomQuizBuilder(true)}
              className="px-3.5 py-2 rounded-xl bg-[#1A1113] hover:bg-[#2E1015] border border-[rgba(239,52,69,0.5)] text-[#F1E7D8] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#EF3445]" />
              <span>Publish Generated MCQs ({generatedMCQs.mcqs.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openCustomQuizBuilder(false)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_16px_rgba(201,31,50,0.45)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Conduct New Quiz</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] flex items-center justify-between">
          <div>
            <span className="text-[11px] text-[#B9B0A8] block">Live Quizzes</span>
            <strong className="text-xl sm:text-2xl font-bold text-white font-mono">
              {activeQuizCount}
              <span className="text-xs text-[#B9B0A8] font-normal ml-1">/ {overview.quizzes.length}</span>
            </strong>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#2E1015] border border-[#C91F32]/50 flex items-center justify-center text-[#EF3445]">
            <Award className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] flex items-center justify-between">
          <div>
            <span className="text-[11px] text-[#B9B0A8] block">Quiz Marks Recorded</span>
            <strong className="text-xl sm:text-2xl font-bold text-white font-mono">
              {overview.totalSubmissions}
            </strong>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0D2418] border border-[#19B978]/40 flex items-center justify-center text-[#19B978]">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] flex items-center justify-between">
          <div>
            <span className="text-[11px] text-[#B9B0A8] block">Notes Sent</span>
            <strong className="text-xl sm:text-2xl font-bold text-white font-mono">
              {overview.sharedNotes.length}
            </strong>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] flex items-center justify-center text-[#F1E7D8]">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] flex items-center justify-between">
          <div>
            <span className="text-[11px] text-[#B9B0A8] block">Papers Sent</span>
            <strong className="text-xl sm:text-2xl font-bold text-white font-mono">
              {overview.sharedPapers.length}
            </strong>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] flex items-center justify-center text-[#F1E7D8]">
            <FileText className="w-5 h-5" />
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* 3. Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[rgba(210,170,150,0.14)] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('quizzes')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'quizzes'
              ? 'bg-gradient-to-r from-[#7E1523] to-[#4D0E16] border border-[#EF3445]/70 text-white'
              : 'bg-[#141011] border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>Quizzes &amp; Student Marks ({overview.quizzes.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('notes')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'notes'
              ? 'bg-gradient-to-r from-[#7E1523] to-[#4D0E16] border border-[#EF3445]/70 text-white'
              : 'bg-[#141011] border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Shared Notes ({overview.sharedNotes.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('papers')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'papers'
              ? 'bg-gradient-to-r from-[#7E1523] to-[#4D0E16] border border-[#EF3445]/70 text-white'
              : 'bg-[#141011] border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Shared Question Papers ({overview.sharedPapers.length})</span>
        </button>
      </div>

      {/* 4. Tab Content */}
      {activeTab === 'quizzes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Conducted Quizzes List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[#B9B0A8] px-1">
              Conducted Quizzes
            </div>

            {overview.quizzes.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.16)] text-center space-y-3">
                <Award className="w-8 h-8 text-[#EF3445] mx-auto" />
                <div className="text-sm font-semibold text-white">No Quizzes Conducted Yet</div>
                <p className="text-xs text-[#B9B0A8] leading-relaxed">
                  Create a custom quiz here or generate MCQs in MCQ Studio and click &quot;Conduct Live Quiz&quot;.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openCustomQuizBuilder(false)}
                    className="px-3.5 py-2 rounded-xl bg-[#C91F32] text-white text-xs font-semibold cursor-pointer"
                  >
                    + Create Quiz
                  </button>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate('generate')}
                      className="px-3.5 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] text-xs cursor-pointer"
                    >
                      Generate AI MCQs
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
                {overview.quizzes.map((quiz) => {
                  const isSelected = selectedQuiz?.id === quiz.id;
                  const isActive = quiz.status === 'active';
                  return (
                    <button
                      key={quiz.id}
                      type="button"
                      onClick={() => {
                        setSelectedQuizId(quiz.id);
                        setExpandedSubId(null);
                      }}
                      className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#2D0B12] via-[#1B0F12] to-[#141011] border-[#EF3445]/80 shadow-[0_0_16px_rgba(201,31,50,0.25)]'
                          : 'bg-[#141011] border-[rgba(210,170,150,0.16)] hover:border-[rgba(210,170,150,0.35)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-bold text-white truncate">{quiz.title}</h4>
                          <p className="text-[11px] text-[#B9B0A8] truncate mt-0.5">
                            {quiz.subjectCode} · {quiz.subjectName}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                            isActive
                              ? 'bg-[#0D2418] text-[#19B978] border-[#19B978]/40'
                              : 'bg-[#1F1A1B] text-[#B9B0A8] border-[rgba(210,170,150,0.2)]'
                          }`}
                        >
                          {isActive ? 'LIVE' : 'CLOSED'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono text-[#B9B0A8] pt-1 border-t border-[rgba(210,170,150,0.1)]">
                        <span className="text-[#EF3445] font-semibold">{quiz.quizCode}</span>
                        <span>{quiz.totalQuestions} Qs · {quiz.totalMarks} M</span>
                        <span className="text-white font-semibold">
                          {quiz.stats?.attemptCount || 0} Marks
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Selected Quiz Marks & Controls */}
          <div className="lg:col-span-8">
            {selectedQuiz ? (
              <div className="rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] p-4 sm:p-6 space-y-5 shadow-lg">
                {/* Quiz Header & Actions */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[rgba(210,170,150,0.14)]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="px-2.5 py-0.5 rounded-md bg-[#2E1015] border border-[#C91F32]/60 text-[#EF3445] font-bold">
                        {selectedQuiz.quizCode}
                      </span>
                      <span className="text-[#F1E7D8]">{selectedQuiz.subjectCode}</span>
                      <span className="text-[#B9B0A8]">·</span>
                      <span className="text-[#B9B0A8]">
                        {selectedQuiz.durationMinutes > 0
                          ? `${selectedQuiz.durationMinutes} min`
                          : 'Untimed'}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold font-serif text-white">
                      {selectedQuiz.title}
                    </h3>
                    <p className="text-xs text-[#B9B0A8]">
                      Published {formatDate(selectedQuiz.createdAt)} · {selectedQuiz.totalQuestions}{' '}
                      Questions ({selectedQuiz.totalMarks} Total Marks)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === selectedQuiz.id}
                      onClick={() =>
                        handleToggleQuizField(
                          selectedQuiz,
                          'status',
                          selectedQuiz.status === 'active' ? 'closed' : 'active'
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                        selectedQuiz.status === 'active'
                          ? 'bg-[#0D2418] border-[#19B978]/50 text-[#19B978]'
                          : 'bg-[#1A1113] border-[rgba(210,170,150,0.22)] text-[#F1E7D8]'
                      }`}
                    >
                      {selectedQuiz.status === 'active' ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Close Quiz</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Reopen Quiz</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={busyId === selectedQuiz.id}
                      onClick={() =>
                        handleToggleQuizField(
                          selectedQuiz,
                          'allowRetake',
                          !selectedQuiz.allowRetake
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] cursor-pointer"
                    >
                      Retakes: {selectedQuiz.allowRetake ? 'ON' : 'OFF'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportMarksCsv(selectedQuiz)}
                      disabled={(selectedQuiz.submissions || []).length === 0}
                      className="px-3 py-1.5 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5 text-[#19B978]" />
                      <span>Export CSV</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteQuiz(selectedQuiz.id)}
                      className="p-2 rounded-xl bg-[#1A1113] hover:bg-red-950/50 border border-[rgba(210,170,150,0.18)] hover:border-red-700/60 text-[#B9B0A8] hover:text-red-400 cursor-pointer"
                      title="Delete Quiz"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Analytics Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.1)]">
                    <span className="text-[#B9B0A8] block text-[11px]">Students Attended</span>
                    <strong className="text-lg font-bold text-white font-mono">
                      {selectedQuiz.stats?.attemptCount || 0}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.1)]">
                    <span className="text-[#B9B0A8] block text-[11px]">Average Marks</span>
                    <strong className="text-lg font-bold text-white font-mono">
                      {selectedQuiz.stats?.avgScore || 0}
                      <span className="text-xs text-[#B9B0A8] font-normal">
                        {' '}
                        / {selectedQuiz.totalMarks}
                      </span>
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.1)]">
                    <span className="text-[#B9B0A8] block text-[11px]">Highest Marks</span>
                    <strong className="text-lg font-bold text-[#19B978] font-mono">
                      {selectedQuiz.stats?.highestScore || 0}
                      <span className="text-xs text-[#B9B0A8] font-normal">
                        {' '}
                        / {selectedQuiz.totalMarks}
                      </span>
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.1)]">
                    <span className="text-[#B9B0A8] block text-[11px]">Pass Rate (&ge;40%)</span>
                    <strong className="text-lg font-bold text-[#F1E7D8] font-mono">
                      {selectedQuiz.stats?.passRate || 0}%
                    </strong>
                  </div>
                </div>

                {/* Student Marks Table */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#F1E7D8]">
                    Student Marks Sheet ({selectedQuiz.submissions?.length || 0})
                  </h4>

                  {!selectedQuiz.submissions || selectedQuiz.submissions.length === 0 ? (
                    <div className="p-8 rounded-xl bg-[#1B1516] border border-dashed border-[rgba(210,170,150,0.2)] text-center space-y-2">
                      <Clock className="w-7 h-7 text-[#B9B0A8] mx-auto" />
                      <div className="text-sm font-semibold text-white">
                        Waiting for Student Submissions
                      </div>
                      <p className="text-xs text-[#B9B0A8] max-w-md mx-auto">
                        Students who have joined your classroom can open this quiz under Attend Quizzes. Their marks will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedQuiz.submissions.map((sub, idx) => {
                        const isExpanded = expandedSubId === sub.id;
                        const pct = Number(sub.percentage || 0);
                        const badgeClass =
                          pct >= 75
                            ? 'bg-[#0D2418] text-[#19B978] border-[#19B978]/40'
                            : pct >= 40
                            ? 'bg-amber-950/50 text-amber-300 border-amber-600/40'
                            : 'bg-red-950/50 text-red-300 border-red-600/40';

                        return (
                          <div
                            key={sub.id}
                            className="rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.12)] overflow-hidden"
                          >
                            <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <span className="w-7 h-7 rounded-lg bg-[#2E1015] border border-[#C91F32]/50 text-[#EF3445] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                                  {idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-white truncate">
                                    {sub.studentName || 'Student'}
                                  </div>
                                  <div className="text-[11px] text-[#B9B0A8] font-mono truncate">
                                    {sub.studentEmail}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-xs">
                                <div className="text-right">
                                  <div className="font-mono font-bold text-white text-sm">
                                    {sub.score} / {sub.totalMarks}
                                  </div>
                                  <div className="text-[10px] text-[#B9B0A8]">
                                    {sub.correctCount}/{sub.totalQuestions} correct ·{' '}
                                    {formatDuration(sub.timeTakenSeconds)}
                                  </div>
                                </div>

                                <span
                                  className={`px-2.5 py-1 rounded-full border font-mono font-bold text-xs ${badgeClass}`}
                                >
                                  {pct}%
                                </span>

                                <span className="hidden sm:inline text-[11px] text-[#B9B0A8] font-mono">
                                  {formatDate(sub.submittedAt)}
                                </span>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedSubId(isExpanded ? null : sub.id)
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#141011] border border-[rgba(210,170,150,0.2)] text-[11px] text-[#F1E7D8] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <span>Answers</span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {/* Expanded Answer Review */}
                            {isExpanded && (
                              <div className="px-4 pb-4 pt-2 border-t border-[rgba(210,170,150,0.1)] bg-[#120D0E] space-y-2">
                                {(sub.questionResults || []).map((qr, qIdx) => (
                                  <div
                                    key={qIdx}
                                    className="p-2.5 rounded-lg bg-[#1A1314] border border-[rgba(210,170,150,0.08)] flex items-start justify-between gap-3 text-xs"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <span className="font-mono font-bold text-[#F1E7D8] mr-1.5">
                                        Q{qIdx + 1}.
                                      </span>
                                      <span className="text-[#B9B0A8]">{qr.question}</span>
                                    </div>
                                    <div className="shrink-0 flex items-center gap-2 font-mono text-[11px]">
                                      <span className="text-[#B9B0A8]">
                                        Ans:{' '}
                                        <strong className="text-white">
                                          {qr.selectedAnswer || '—'}
                                        </strong>
                                      </span>
                                      <span className="text-[#19B978]">
                                        Key: <strong>{qr.correctAnswer}</strong>
                                      </span>
                                      {qr.isCorrect ? (
                                        <CheckCircle2 className="w-4 h-4 text-[#19B978]" />
                                      ) : (
                                        <XCircle className="w-4 h-4 text-[#EF3445]" />
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-10 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.16)] text-center text-xs text-[#B9B0A8]">
                Select or create a quiz to view student attendance and marks.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'notes' && (
        <div className="space-y-4">
          {overview.sharedNotes.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.16)] text-center space-y-3">
              <BookOpen className="w-9 h-9 text-[#EF3445] mx-auto" />
              <div className="text-base font-bold text-white font-serif">
                No Study Notes Sent Yet
              </div>
              <p className="text-xs text-[#B9B0A8] max-w-md mx-auto">
                Open Simple Notes, generate learning notes from your PDF, and click &quot;Send to Students&quot; to publish them directly to students.
              </p>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('notes')}
                  className="px-4 py-2 rounded-xl bg-[#C91F32] text-white text-xs font-semibold cursor-pointer"
                >
                  Open Simple Notes
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {overview.sharedNotes.map((item) => (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-[#2E1015] text-[#EF3445] border border-[#C91F32]/50 font-bold">
                        {item.subjectCode}
                      </span>
                      <span className="text-[#B9B0A8]">{formatDate(item.createdAt)}</span>
                    </div>
                    <h4 className="text-base font-bold font-serif text-white">{item.title}</h4>
                    <p className="text-xs text-[#B9B0A8]">
                      {item.subjectName} · <strong className="text-[#F1E7D8]">{item.topicsCount} Topics</strong>
                    </p>
                    {item.description && (
                      <p className="text-xs text-[#B9B0A8]/80 line-clamp-2">{item.description}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[rgba(210,170,150,0.1)]">
                    <button
                      type="button"
                      onClick={() => setPreviewNotesRecord(item)}
                      className="px-3 py-1.5 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#EF3445]" />
                      <span>Inspect Topics</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleDeleteNotes(item.id)}
                      className="p-2 rounded-xl bg-[#1A1113] hover:bg-red-950/40 border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-red-400 cursor-pointer"
                      title="Delete Shared Notes"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'papers' && (
        <div className="space-y-4">
          {overview.sharedPapers.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.16)] text-center space-y-3">
              <FileText className="w-9 h-9 text-[#EF3445] mx-auto" />
              <div className="text-base font-bold text-white font-serif">
                No Question Papers Sent Yet
              </div>
              <p className="text-xs text-[#B9B0A8] max-w-md mx-auto">
                Generate a VTU or IA question paper and click &quot;Send to Students&quot; on Review Questions, Preview, or Export to share it with your class.
              </p>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(generatedPaper ? 'questions' : 'generate')}
                  className="px-4 py-2 rounded-xl bg-[#C91F32] text-white text-xs font-semibold cursor-pointer"
                >
                  {generatedPaper ? 'Review Generated Paper' : 'Generate Question Paper'}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {overview.sharedPapers.map((item) => (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-[#2E1015] text-[#EF3445] border border-[#C91F32]/50 font-bold">
                        {item.subjectCode}
                      </span>
                      <span className="text-[#B9B0A8]">{formatDate(item.createdAt)}</span>
                    </div>
                    <h4 className="text-base font-bold font-serif text-white">{item.title}</h4>
                    <p className="text-xs text-[#B9B0A8]">
                      {item.subjectName} ·{' '}
                      <strong className="text-[#F1E7D8]">
                        {item.questionCount || item.paper?.questions?.length || 0} Questions
                      </strong>
                    </p>
                    {item.instructions && (
                      <p className="text-xs text-[#B9B0A8]/80 line-clamp-2">{item.instructions}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[rgba(210,170,150,0.1)]">
                    <button
                      type="button"
                      onClick={() => setPreviewPaperRecord(item)}
                      className="px-3 py-1.5 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#EF3445]" />
                      <span>Preview Paper</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleDeletePaper(item.id)}
                      className="p-2 rounded-xl bg-[#1A1113] hover:bg-red-950/40 border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-red-400 cursor-pointer"
                      title="Delete Shared Paper"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Preview Shared Notes Modal */}
      {previewNotesRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewNotesRecord(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.25)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[rgba(210,170,150,0.15)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-lg text-white">{previewNotesRecord.title}</h3>
                <p className="text-xs text-[#B9B0A8]">
                  {previewNotesRecord.subjectCode} · {previewNotesRecord.topicsCount} Topics Shared
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewNotesRecord(null)}
                className="p-1.5 rounded-lg text-[#B9B0A8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3">
              {(previewNotesRecord.notes || []).map((n, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.14)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-white">{n.topicTitle || `Topic ${i + 1}`}</strong>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#2E1015] text-[#EF3445]">
                      Module {n.moduleNumber || 1}
                    </span>
                  </div>
                  <p className="text-xs text-[#B9B0A8] leading-relaxed">
                    {n.levels?.intuitive?.summary ||
                      n.levels?.examReady?.definition ||
                      n.summary ||
                      'Full interactive notes included.'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Preview Shared Question Paper Modal */}
      {previewPaperRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs overflow-y-auto p-4 sm:p-8"
          onClick={() => setPreviewPaperRecord(null)}
        >
          <div className="max-w-5xl mx-auto space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewPaperRecord(null)}
                className="px-4 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.3)] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Close Preview</span>
              </button>
            </div>
            <QuestionPaperPreviewSheet paper={previewPaperRecord.paper} readOnly />
          </div>
        </div>
      )}

      {/* Share Current Session Paper Modal */}
      <ClassroomShareModal
        isOpen={shareCurrentPaperOpen}
        onClose={() => {
          setShareCurrentPaperOpen(false);
          loadOverview();
        }}
        mode="paper"
        paper={generatedPaper}
      />

      {/* Custom Quiz Builder Modal */}
      {builderOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setBuilderOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] rounded-2xl bg-gradient-to-b from-[#170F10] to-[#0D0708] border border-[rgba(239,52,69,0.45)] flex flex-col overflow-hidden text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[rgba(210,170,150,0.14)] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold font-serif text-white">Conduct Live Quiz</h3>
                <p className="text-xs text-[#B9B0A8]">
                  Create MCQ questions and publish immediately to students
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                className="p-1.5 rounded-lg text-[#B9B0A8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePublishBuiltQuiz} className="p-5 overflow-y-auto space-y-4 text-xs">
              {builderError && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-700/60 text-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{builderError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-semibold text-[#F1E7D8] block">Quiz Title</label>
                  <input
                    type="text"
                    required
                    value={quizTitle}
                    onChange={(e) => setQuizTitle(e.target.value)}
                    placeholder="e.g., Unit 1 Surprise Quiz"
                    className="w-full px-3 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white outline-none focus:border-[#EF3445]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[#F1E7D8] block">Subject Code</label>
                  <input
                    type="text"
                    value={quizSubjCode}
                    onChange={(e) => setQuizSubjCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white font-mono outline-none focus:border-[#EF3445]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[#F1E7D8] block">Subject Name</label>
                  <input
                    type="text"
                    value={quizSubjName}
                    onChange={(e) => setQuizSubjName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white outline-none focus:border-[#EF3445]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[#F1E7D8] block">Time Limit</label>
                  <select
                    value={quizDuration}
                    onChange={(e) => setQuizDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white cursor-pointer"
                  >
                    <option value={0}>Untimed</option>
                    <option value={5}>5 Minutes</option>
                    <option value={10}>10 Minutes</option>
                    <option value={15}>15 Minutes</option>
                    <option value={30}>30 Minutes</option>
                    <option value={60}>60 Minutes</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[#F1E7D8] block">Marks Per Question</label>
                  <select
                    value={quizMarksPerQ}
                    onChange={(e) => setQuizMarksPerQ(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white cursor-pointer"
                  >
                    <option value={1}>1 Mark</option>
                    <option value={2}>2 Marks</option>
                    <option value={5}>5 Marks</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <strong className="text-xs uppercase tracking-wider text-[#F1E7D8]">
                    Quiz Questions ({quizQuestions.length})
                  </strong>
                  <button
                    type="button"
                    onClick={() =>
                      setQuizQuestions((prev) => [
                        ...prev,
                        {
                          question: '',
                          options: { A: '', B: '', C: '', D: '' },
                          correctAnswer: 'A',
                          explanation: '',
                        },
                      ])
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#2E1015] border border-[#EF3445]/50 text-[#EF3445] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Question</span>
                  </button>
                </div>

                {quizQuestions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="p-4 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.18)] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#EF3445]">Question {qIdx + 1}</span>
                      {quizQuestions.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setQuizQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                          }
                          className="text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      required
                      value={q.question}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuizQuestions((prev) =>
                          prev.map((item, i) => (i === qIdx ? { ...item, question: val } : item))
                        );
                      }}
                      placeholder="Type the question..."
                      className="w-full px-3 py-2 rounded-lg bg-[#120B0C] border border-[rgba(210,170,150,0.2)] text-white outline-none focus:border-[#EF3445]"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {['A', 'B', 'C', 'D'].map((optKey) => (
                        <div key={optKey} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${qIdx}`}
                            checked={q.correctAnswer === optKey}
                            onChange={() =>
                              setQuizQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === qIdx ? { ...item, correctAnswer: optKey } : item
                                )
                              )
                            }
                            title={`Mark ${optKey} as Correct Answer`}
                            className="accent-[#19B978] cursor-pointer"
                          />
                          <span className="font-mono font-bold text-[#B9B0A8] w-4">{optKey}.</span>
                          <input
                            type="text"
                            value={q.options[optKey] || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setQuizQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === qIdx
                                    ? { ...item, options: { ...item.options, [optKey]: val } }
                                    : item
                                )
                              );
                            }}
                            placeholder={`Option ${optKey}${optKey === 'A' || optKey === 'B' ? ' (required)' : ''}`}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#120B0C] border border-[rgba(210,170,150,0.18)] text-white outline-none focus:border-[#EF3445]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[rgba(210,170,150,0.14)] flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setBuilderOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-[#B9B0A8] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingQuiz}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] border border-[#EF3445]/80 text-white font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {creatingQuiz ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{creatingQuiz ? 'Publishing...' : 'Publish Live Quiz'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
