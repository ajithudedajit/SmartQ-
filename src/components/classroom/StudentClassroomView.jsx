import { useState, useEffect, useCallback, useRef } from 'react';
import {
  BookOpen,
  FileText,
  Award,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Printer,
  Play,
  Eye,
  AlertCircle,
  Loader2,
  UserCheck,
} from 'lucide-react';
import {
  fetchStudentClassroomFeed,
  submitStudentQuizAttempt,
  startStudentQuizAttempt,
  joinStudentClassroom,
} from '../../lib/apiClient';
import { downloadPaperTxt } from '../../lib/exportUtils';
import QuestionPaperPreviewSheet from '../QuestionPaperPreviewSheet';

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

function formatTimer(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function StudentClassroomView({ mode = 'materials' }) {
  const [loading, setLoading] = useState(true);
  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinStatus, setJoinStatus] = useState('');
  const [error, setError] = useState('');
  const [feed, setFeed] = useState({
    sharedNotes: [],
    sharedPapers: [],
    quizzes: [],
  });

  // Materials sub-tab ('notes' | 'papers')
  const [materialTabChoice, setMaterialTab] = useState(null);
  const materialTab = materialTabChoice ?? (feed.sharedPapers.length && !feed.sharedNotes.length ? 'papers' : 'notes');
  const [activeNotesPkg, setActiveNotesPkg] = useState(null);
  const [activeNoteTopicIdx, setActiveNoteTopicIdx] = useState(0);
  const [activePaperRecord, setActivePaperRecord] = useState(null);

  // Quiz Runner state
  const [runningQuiz, setRunningQuiz] = useState(null);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizError, setQuizError] = useState('');
  const [resultView, setResultView] = useState(null); // { quiz, submission }
  const [secondsLeft, setSecondsLeft] = useState(null);
  const submitLock = useRef(false);
  const autoSubmittedRef = useRef(false);
  const [startingQuiz, setStartingQuiz] = useState(false);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchStudentClassroomFeed();
      setFeed({
        sharedNotes: data.sharedNotes || [],
        sharedPapers: data.sharedPapers || [],
        quizzes: data.quizzes || [],
      });
    } catch (err) {
      setError(err.message || 'Failed to load materials from faculty.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchStudentClassroomFeed()
      .then((data) => {
        if (!cancelled) {
          setFeed({
            sharedNotes: data.sharedNotes || [],
            sharedPapers: data.sharedPapers || [],
            quizzes: data.quizzes || [],
          });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load materials from faculty.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmitQuiz = useCallback(
    async (autoSubmitted = false) => {
      if (!runningQuiz || submitLock.current) return;
      submitLock.current = true;
      setSubmittingQuiz(true);
      setQuizError('');
      try {
        const submission = await submitStudentQuizAttempt(runningQuiz.id, {
          answers,
          attemptId: runningQuiz.attemptId,
        });

        const completedQuiz = runningQuiz;
        setRunningQuiz(null);
        setSecondsLeft(null);
        setResultView({ quiz: completedQuiz, submission, autoSubmitted });
        await loadFeed();
      } catch (err) {
        setQuizError(err.message || 'Failed to submit quiz.');
      } finally {
        submitLock.current = false;
        setSubmittingQuiz(false);
      }
    },
    [runningQuiz, answers, loadFeed]
  );

  useEffect(() => {
    if (runningQuiz?.localDeadline == null) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((runningQuiz.localDeadline - performance.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0 && !autoSubmittedRef.current && !submitLock.current) {
        autoSubmittedRef.current = true;
        void handleSubmitQuiz(true);
      }
    };
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [runningQuiz, handleSubmitQuiz]);

  async function startQuiz(quiz) {
    setStartingQuiz(true);
    setError('');
    try {
      const attempt = await startStudentQuizAttempt(quiz.id);
      const remainingMs = attempt.deadline === null ? null : Math.max(0, attempt.deadline - attempt.serverNow);
      autoSubmittedRef.current = false;
      setQuizError('');
      setResultView(null);
      setRunningQuiz({ ...quiz, mcqs: attempt.questions, attemptId: attempt.id, localDeadline: attempt.localDeadline });
      setCurrentQIdx(0);
      setAnswers({});
      setSecondsLeft(remainingMs === null ? null : Math.ceil(remainingMs / 1000));
    } catch (err) {
      setError(err.message || 'Failed to start quiz.');
    } finally {
      setStartingQuiz(false);
    }
  }

  async function joinClassroom(event) {
    event.preventDefault();
    setError('');
    setJoinStatus('');
    const code = inviteCode.trim();
    if (/^SQ[\s-]*\d+$/i.test(code)) {
      setError('That code identifies a quiz. Ask your teacher for the Classroom invite code to join.');
      return;
    }
    setJoining(true);
    try {
      await joinStudentClassroom(code);
      setInviteCode('');
      setJoinStatus('Classroom joined. Find papers under Teacher Materials and MCQs under Attend Quizzes.');
      await loadFeed();
    } catch (err) {
      setError(err.message);
    } finally {
      setJoining(false);
    }
  }

  // -------------------------------------------------------------------------
  // Sub-view 1: Reading a Shared Question Paper
  // -------------------------------------------------------------------------
  if (activePaperRecord) {
    return (
      <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-[1600px] mx-auto space-y-4">
        <div className="flex items-center justify-between print:hidden">
          <button
            type="button"
            onClick={() => setActivePaperRecord(null)}
            className="px-3.5 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Teacher Materials</span>
          </button>

          <span className="text-xs font-mono text-[#B9B0A8]">
            Sent by {activePaperRecord.teacherName || 'Faculty'} ·{' '}
            {formatDate(activePaperRecord.createdAt)}
          </span>
        </div>

        <QuestionPaperPreviewSheet
          paper={activePaperRecord.paper}
          readOnly
          onExportTxt={() =>
            downloadPaperTxt(
              activePaperRecord.paper,
              `${activePaperRecord.subjectCode || 'paper'}_questions.txt`
            )
          }
        />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Sub-view 2: Reading a Shared Notes Package
  // -------------------------------------------------------------------------
  if (activeNotesPkg) {
    const noteTopics = activeNotesPkg.notes || [];
    const currentNote = noteTopics[activeNoteTopicIdx] || noteTopics[0];
    const lv = currentNote?.levels || {};

    return (
      <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-[1600px] mx-auto space-y-5 font-sans">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={() => {
              setActiveNotesPkg(null);
              setActiveNoteTopicIdx(0);
            }}
            className="px-3.5 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Teacher Materials</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] border border-[#EF3445]/70 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save Notes PDF</span>
          </button>
        </div>

        <div className="rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.2)] p-5 space-y-1 print:hidden">
          <div className="text-xs font-mono text-[#EF3445]">
            {activeNotesPkg.subjectCode} · {activeNotesPkg.subjectName} · Shared by{' '}
            {activeNotesPkg.teacherName || 'Faculty'}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-serif text-white">
            {activeNotesPkg.title}
          </h2>
          {activeNotesPkg.description && (
            <p className="text-xs text-[#B9B0A8]">{activeNotesPkg.description}</p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Topic Selector */}
          <div className="lg:col-span-4 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] p-4 space-y-2 print:hidden">
            <div className="text-xs font-bold uppercase tracking-wider text-[#B9B0A8] pb-2 border-b border-[rgba(210,170,150,0.12)]">
              Topics ({noteTopics.length})
            </div>
            {noteTopics.map((nt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveNoteTopicIdx(idx)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  idx === activeNoteTopicIdx
                    ? 'bg-gradient-to-r from-[#7E1523] to-[#4D0E16] border border-[#EF3445]/70 text-white font-semibold'
                    : 'bg-[#1B1516] text-[#B9B0A8] hover:text-white border border-transparent'
                }`}
              >
                <span className="truncate">{nt.topicTitle || `Topic ${idx + 1}`}</span>
                <span className="text-[10px] font-mono shrink-0 opacity-80">
                  M{nt.moduleNumber || 1}
                </span>
              </button>
            ))}
          </div>

          {/* Note Reader Content */}
          <div className="lg:col-span-8 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] p-5 sm:p-7 space-y-5 print:border-none print:bg-white print:text-black">
            {currentNote ? (
              <>
                <div className="pb-3 border-b border-[rgba(210,170,150,0.14)]">
                  <span className="text-[11px] font-mono text-[#EF3445] uppercase">
                    Module {currentNote.moduleNumber || 1}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold font-serif text-white mt-0.5 print:text-black">
                    {currentNote.topicTitle || 'Study Topic'}
                  </h3>
                </div>

                {lv.intuitive && (
                  <div className="p-4 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.14)] space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#EF3445]">
                      Intuitive Overview
                    </h4>
                    {lv.intuitive.summary && (
                      <p className="text-sm text-[#F1E7D8] leading-relaxed print:text-black">
                        {lv.intuitive.summary}
                      </p>
                    )}
                    {lv.intuitive.analogy && (
                      <p className="text-xs text-[#B9B0A8] italic">
                        Analogy: {lv.intuitive.analogy}
                      </p>
                    )}
                    {Array.isArray(lv.intuitive.intuitionBullets) &&
                      lv.intuitive.intuitionBullets.length > 0 && (
                        <ul className="list-disc list-inside space-y-1 text-xs text-[#F1E7D8]/90 pt-1">
                          {lv.intuitive.intuitionBullets.map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      )}
                  </div>
                )}

                {lv.examReady && (
                  <div className="p-4 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.14)] space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#19B978]">
                      Exam-Ready Explanation
                    </h4>
                    {lv.examReady.definition && (
                      <p className="text-sm text-white leading-relaxed print:text-black">
                        <strong>Definition:</strong> {lv.examReady.definition}
                      </p>
                    )}
                    {Array.isArray(lv.examReady.keyPoints) &&
                      lv.examReady.keyPoints.length > 0 && (
                        <ul className="list-disc list-inside space-y-1 text-xs text-[#F1E7D8]/90">
                          {lv.examReady.keyPoints.map((kp, i) => (
                            <li key={i}>{kp}</li>
                          ))}
                        </ul>
                      )}
                  </div>
                )}

                {lv.stepByStep && Array.isArray(lv.stepByStep.steps) && lv.stepByStep.steps.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.14)] space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#F1E7D8]">
                      Step-by-Step Working
                    </h4>
                    <ol className="space-y-2 text-xs text-[#F1E7D8]/90">
                      {lv.stepByStep.steps.map((st, i) => (
                        <li key={i} className="leading-relaxed">
                          <strong className="text-white">
                            {i + 1}. {st.title || `Step ${i + 1}`}:
                          </strong>{' '}
                          {st.detail}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {lv.technical && (lv.technical.formalSpec || lv.technical.tradeOffs) && (
                  <div className="p-4 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.14)] space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#F1E7D8]">
                      Technical Details
                    </h4>
                    {lv.technical.formalSpec && (
                      <p className="text-xs text-[#F1E7D8]/90 leading-relaxed">
                        {lv.technical.formalSpec}
                      </p>
                    )}
                    {lv.technical.tradeOffs && (
                      <p className="text-xs text-[#B9B0A8] leading-relaxed">
                        <strong>Trade-offs:</strong> {lv.technical.tradeOffs}
                      </p>
                    )}
                  </div>
                )}

                {Array.isArray(currentNote.formulas) && currentNote.formulas.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.14)] space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#EF3445]">
                      Key Formulas
                    </h4>
                    <div className="space-y-2 text-xs">
                      {currentNote.formulas.map((f, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-[#120B0C] font-mono">
                          <div className="text-white font-semibold">{f.name}: {f.expression}</div>
                          {f.meaning && <div className="text-[#B9B0A8] text-[11px] font-sans mt-0.5">{f.meaning}</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(currentNote.pedagogy?.rememberThis || currentNote.rememberThis)?.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#0D2418]/50 border border-[#19B978]/30 space-y-1.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#19B978]">
                      Key Takeaways
                    </h4>
                    <ul className="list-disc list-inside space-y-1 text-xs text-[#F1E7D8]">
                      {(currentNote.pedagogy?.rememberThis || currentNote.rememberThis).map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-[#B9B0A8]">No topic content in this package.</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Sub-view 3: Attending a Live Quiz (Quiz Runner)
  // -------------------------------------------------------------------------
  if (runningQuiz) {
    const mcqs = runningQuiz.mcqs || [];
    const currentQ = mcqs[currentQIdx] || {};
    const optionsList = Array.isArray(currentQ.options)
      ? currentQ.options
      : Object.entries(currentQ.options || {}).map(([key, text]) => ({
          key: key.toUpperCase(),
          text,
        }));
    const answeredCount = Object.keys(answers).length;
    const selectedOpt = answers[currentQIdx];

    return (
      <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-4xl mx-auto space-y-5 font-sans select-none">
        {/* Quiz Runner Header */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#170D0E] to-[#100A0B] border border-[rgba(239,52,69,0.4)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-[#EF3445] font-bold">
              {runningQuiz.quizCode} · {runningQuiz.subjectCode}
            </div>
            <h2 className="text-lg sm:text-xl font-bold font-serif text-white">
              {runningQuiz.title}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {secondsLeft !== null && (
              <div
                className={`px-3.5 py-1.5 rounded-xl font-mono text-sm font-bold border flex items-center gap-1.5 ${
                  secondsLeft <= 60
                    ? 'bg-red-950/70 border-red-500 text-red-300 animate-pulse'
                    : 'bg-[#1A1113] border-[rgba(210,170,150,0.25)] text-[#F1E7D8]'
                }`}
              >
                <Clock className="w-4 h-4 text-[#EF3445]" />
                <span>{formatTimer(secondsLeft)}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (window.confirm('Exit quiz without submitting your answers?')) {
                  setRunningQuiz(null);
                  setSecondsLeft(null);
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-xs text-[#B9B0A8] hover:text-white cursor-pointer"
            >
              Exit
            </button>
          </div>
        </div>

        {quizError && (
          <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-700/60 text-xs text-red-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{quizError}</span>
          </div>
        )}

        {/* Question Palette */}
        <div className="p-3 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.16)] flex items-center gap-2 overflow-x-auto">
          <span className="text-[11px] text-[#B9B0A8] font-mono shrink-0 mr-1">Questions:</span>
          {mcqs.map((_, idx) => {
            const isCurr = idx === currentQIdx;
            const isAns = answers[idx] !== undefined;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentQIdx(idx)}
                className={`w-8 h-8 rounded-lg text-xs font-mono font-bold border shrink-0 cursor-pointer transition-all ${
                  isCurr
                    ? 'bg-[#C91F32] border-[#EF3445] text-white'
                    : isAns
                    ? 'bg-[#0D2418] border-[#19B978]/50 text-[#19B978]'
                    : 'bg-[#1B1516] border-[rgba(210,170,150,0.18)] text-[#B9B0A8]'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
          <span className="ml-auto text-[11px] font-mono text-[#B9B0A8] shrink-0">
            {answeredCount}/{mcqs.length} Answered
          </span>
        </div>

        {/* Question Card */}
        <div className="p-5 sm:p-7 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] space-y-5">
          <div className="flex items-center justify-between text-xs font-mono text-[#B9B0A8] pb-3 border-b border-[rgba(210,170,150,0.12)]">
            <span className="px-2.5 py-1 rounded-lg bg-[#2E1015] text-[#EF3445] font-bold">
              Question {currentQIdx + 1} of {mcqs.length}
            </span>
            <span>{runningQuiz.marksPerQuestion || 1} Mark(s)</span>
          </div>

          <div className="text-base sm:text-lg font-medium text-white leading-relaxed">
            {currentQ.question}
          </div>

          <div className="space-y-3">
            {optionsList.map((opt) => {
              const isSelected = selectedOpt === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => ({ ...prev, [currentQIdx]: opt.key }))
                  }
                  className={`w-full text-left p-3.5 sm:p-4 rounded-xl border flex items-center gap-3.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#2E1015] border-[#EF3445] text-white shadow-[0_0_14px_rgba(201,31,50,0.3)]'
                      : 'bg-[#1B1516] border-[rgba(210,170,150,0.16)] text-[#F1E7D8] hover:border-[rgba(210,170,150,0.35)]'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 border ${
                      isSelected
                        ? 'bg-[#EF3445] border-[#EF3445] text-white'
                        : 'bg-[#141011] border-[rgba(210,170,150,0.2)] text-[#B9B0A8]'
                    }`}
                  >
                    {opt.key}
                  </span>
                  <span className="text-sm flex-1">{opt.text}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[rgba(210,170,150,0.14)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentQIdx === 0}
                onClick={() => setCurrentQIdx((p) => Math.max(0, p - 1))}
                className="px-3.5 py-2 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={currentQIdx === mcqs.length - 1}
                onClick={() => setCurrentQIdx((p) => Math.min(mcqs.length - 1, p + 1))}
                className="px-3.5 py-2 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSubmitQuiz(false)}
              disabled={submittingQuiz || answeredCount === 0}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] border border-[#EF3445]/80 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
            >
              {submittingQuiz && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {submittingQuiz
                  ? 'Grading...'
                  : `Submit Quiz (${answeredCount}/${mcqs.length})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Sub-view 4: Quiz Graded Result Screen
  // -------------------------------------------------------------------------
  if (resultView) {
    const { quiz, submission } = resultView;
    const pct = Number(submission.percentage || 0);
    return (
      <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-4xl mx-auto space-y-5 font-sans">
        <button
          type="button"
          onClick={() => setResultView(null)}
          className="px-3.5 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-xs text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to All Quizzes</span>
        </button>

        <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-b from-[#0D2418]/70 to-[#141011] border border-[#19B978]/40 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#0D2418] border border-[#19B978]/50 flex items-center justify-center text-[#19B978] mx-auto">
            <Award className="w-8 h-8" />
          </div>
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-[#19B978]">
              Quiz Marks Recorded Successfully
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif text-white mt-1">
              {quiz.title}
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto pt-2">
            <div className="p-3 rounded-xl bg-[#141011] border border-[rgba(210,170,150,0.16)]">
              <span className="text-[11px] text-[#B9B0A8] block">Your Score</span>
              <strong className="text-xl font-bold font-mono text-white">
                {submission.score} / {submission.totalMarks}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-[#141011] border border-[rgba(210,170,150,0.16)]">
              <span className="text-[11px] text-[#B9B0A8] block">Percentage</span>
              <strong className="text-xl font-bold font-mono text-[#19B978]">{pct}%</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#141011] border border-[rgba(210,170,150,0.16)]">
              <span className="text-[11px] text-[#B9B0A8] block">Correct</span>
              <strong className="text-xl font-bold font-mono text-white">
                {submission.correctCount}/{submission.totalQuestions}
              </strong>
            </div>
          </div>

          <p className="text-xs text-[#B9B0A8]">
            Your marks have been automatically sent to your teacher&apos;s Classroom Panel.
          </p>
        </div>

        {/* Question Breakdown (if teacher allows showing answers) */}
        {submission.questionResults?.some(question => question.correctAnswer) && (
            <div className="rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1E7D8]">
                Answer Review
              </h3>
              {submission.questionResults.map((qr, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.12)] space-y-1.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-white font-medium">
                      <span className="font-mono text-[#EF3445] mr-1.5">Q{i + 1}.</span>
                      {qr.question || quiz.mcqs?.[i]?.question}
                    </p>
                    {qr.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-[#19B978] shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#EF3445] shrink-0" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono">
                    <span className="text-[#B9B0A8]">
                      Your Answer:{' '}
                      <strong className="text-white">{qr.selectedAnswer || 'Skipped'}</strong>
                    </span>
                    {qr.correctAnswer && (
                      <span className="text-[#19B978]">
                        Correct Answer: <strong>{qr.correctAnswer}</strong>
                      </span>
                    )}
                  </div>
                  {qr.explanation && (
                    <p className="text-[11px] text-[#B9B0A8] pt-1 border-t border-[rgba(210,170,150,0.08)]">
                      {qr.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Main View: Teacher Materials OR Attend Quizzes
  // -------------------------------------------------------------------------
  const isQuizMode = mode === 'quizzes';

  return (
    <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-[1600px] mx-auto space-y-5 sm:space-y-6 select-none font-sans">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#170D0E] via-[#120B0C] to-[#0D0708] border border-[rgba(210,170,150,0.18)] p-4 sm:p-7 shadow-[0_12px_36px_rgba(0,0,0,0.65)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#B9B0A8]">
            <span className="w-2 h-2 rounded-full bg-[#19B978] shadow-[0_0_8px_#19B978]" />
            <span className="text-[#F1E7D8] font-semibold">
              {isQuizMode ? 'Student Assessment Portal' : 'Faculty Shared Resources'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
            {isQuizMode ? (
              <>
                Live <span className="text-[#EF3445]">Quizzes &amp; Scores</span>
              </>
            ) : (
              <>
                Materials <span className="text-[#EF3445]">From Teacher</span>
              </>
            )}
          </h1>
          <p className="text-xs sm:text-[13px] text-[#B9B0A8] max-w-2xl">
            {isQuizMode
              ? 'Attend live quizzes conducted by your faculty. Your scores are graded and submitted directly to your teacher.'
              : 'Access study notes and university question papers shared directly by your faculty.'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadFeed}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.22)] text-xs text-[#F1E7D8] inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#EF3445] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={joinClassroom} className="flex flex-wrap items-end gap-2">
        <label className="block text-xs text-[#B9B0A8]">
          Classroom invite code
          <input
            className="mt-1 block rounded-xl border border-white/20 bg-[#1A1113] px-3 py-2 text-white"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby="classroom-invite-help"
            value={inviteCode}
            onChange={event => setInviteCode(event.target.value)}
          />
        </label>
        <button type="submit" disabled={joining || !inviteCode.trim()} className="sq-btn-red px-3 py-2 text-xs disabled:opacity-50">
          Join classroom
        </button>
        <span role="status" className="text-xs text-[#19B978]">{joinStatus}</span>
        <p id="classroom-invite-help" className="basis-full text-xs text-[#B9B0A8]">
          Get the invite code from your teacher&apos;s Classroom &amp; Marks page.
        </p>
      </form>

      {isQuizMode ? (
        /* STUDENT QUIZZES LIST */
        feed.quizzes.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.16)] text-center space-y-3">
            <Award className="w-10 h-10 text-[#EF3445] mx-auto" />
            <div className="text-base font-bold font-serif text-white">
              No Quizzes Conducted Right Now
            </div>
            <p className="text-xs text-[#B9B0A8] max-w-md mx-auto">
              When your teacher conducts a quiz from the Teacher Panel, it will appear here for you to attend.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {feed.quizzes.map((quiz) => {
              const mySub = quiz.mySubmission;
              const isLive = quiz.status === 'active';
              const canAttempt = isLive && (!mySub || quiz.allowRetake);

              return (
                <div
                  key={quiz.id}
                  className="p-5 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] flex flex-col justify-between gap-4 shadow-lg"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-[#2E1015] border border-[#C91F32]/50 text-[#EF3445] font-bold">
                        {quiz.quizCode} · {quiz.subjectCode}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border font-bold ${
                          isLive
                            ? 'bg-[#0D2418] text-[#19B978] border-[#19B978]/40'
                            : 'bg-[#1F1A1B] text-[#B9B0A8] border-[rgba(210,170,150,0.2)]'
                        }`}
                      >
                        {isLive ? 'LIVE QUIZ' : 'CLOSED'}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold font-serif text-white">{quiz.title}</h3>
                    <p className="text-xs text-[#B9B0A8]">
                      {quiz.subjectName} · By {quiz.teacherName || 'Faculty'}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-[#F1E7D8] pt-1">
                      <span>{quiz.totalQuestions} Questions</span>
                      <span>·</span>
                      <span>{quiz.totalMarks} Marks</span>
                      <span>·</span>
                      <span>
                        {quiz.durationMinutes > 0 ? `${quiz.durationMinutes} min` : 'Untimed'}
                      </span>
                    </div>

                    {mySub && (
                      <div className="p-3 rounded-xl bg-[#0D2418] border border-[#19B978]/40 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-[#19B978] font-semibold">
                          <UserCheck className="w-4 h-4" />
                          <span>Attended</span>
                        </span>
                        <span className="font-mono font-bold text-white">
                          {mySub.score} / {mySub.totalMarks} ({mySub.percentage}%)
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[rgba(210,170,150,0.1)] flex items-center gap-2">
                    {canAttempt && (
                      <button
                        type="button"
                        onClick={() => startQuiz(quiz)}
                        disabled={startingQuiz}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[#EF3445]/80 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{mySub ? 'Retake Quiz' : 'Attend Quiz'}</span>
                      </button>
                    )}

                    {mySub && (
                      <button
                        type="button"
                        onClick={() => setResultView({ quiz, submission: mySub })}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.22)] text-[#F1E7D8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#19B978]" />
                        <span>View Marks</span>
                      </button>
                    )}

                    {!canAttempt && !mySub && (
                      <div className="w-full py-2 text-center text-xs text-[#B9B0A8] bg-[#1A1113] rounded-xl">
                        Quiz Closed by Teacher
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* STUDENT TEACHER MATERIALS (NOTES & QUESTION PAPERS) */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-[rgba(210,170,150,0.14)] pb-3">
            <button
              type="button"
              onClick={() => setMaterialTab('notes')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-all ${
                materialTab === 'notes'
                  ? 'bg-gradient-to-r from-[#7E1523] to-[#4D0E16] border border-[#EF3445]/70 text-white'
                  : 'bg-[#141011] border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Study Notes ({feed.sharedNotes.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setMaterialTab('papers')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-all ${
                materialTab === 'papers'
                  ? 'bg-gradient-to-r from-[#7E1523] to-[#4D0E16] border border-[#EF3445]/70 text-white'
                  : 'bg-[#141011] border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Question Papers ({feed.sharedPapers.length})</span>
            </button>
          </div>

          {materialTab === 'notes' ? (
            feed.sharedNotes.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.16)] text-center space-y-2">
                <BookOpen className="w-9 h-9 text-[#EF3445] mx-auto" />
                <div className="text-base font-bold font-serif text-white">
                  No Notes Shared by Teacher Yet
                </div>
                <p className="text-xs text-[#B9B0A8]">
                  Notes sent by your faculty will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {feed.sharedNotes.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="px-2 py-0.5 rounded bg-[#2E1015] border border-[#C91F32]/50 text-[#EF3445] font-bold">
                          {item.subjectCode}
                        </span>
                        <span className="text-[#B9B0A8]">{formatDate(item.createdAt)}</span>
                      </div>
                      <h3 className="text-base font-bold font-serif text-white">{item.title}</h3>
                      <p className="text-xs text-[#B9B0A8]">
                        {item.subjectName} · <strong className="text-[#F1E7D8]">{item.topicsCount} Topics</strong>
                      </p>
                      {item.description && (
                        <p className="text-xs text-[#B9B0A8]/80 line-clamp-2">{item.description}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveNotesPkg(item);
                        setActiveNoteTopicIdx(0);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] border border-[#EF3445]/70 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Read Study Notes</span>
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : feed.sharedPapers.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.16)] text-center space-y-2">
              <FileText className="w-9 h-9 text-[#EF3445] mx-auto" />
              <div className="text-base font-bold font-serif text-white">
                No Question Papers Shared by Teacher Yet
              </div>
              <p className="text-xs text-[#B9B0A8]">
                Question papers sent by your faculty will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {feed.sharedPapers.map((item) => (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl bg-[#141011] border border-[rgba(210,170,150,0.18)] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-[#2E1015] border border-[#C91F32]/50 text-[#EF3445] font-bold">
                        {item.subjectCode}
                      </span>
                      <span className="text-[#B9B0A8]">{formatDate(item.createdAt)}</span>
                    </div>
                    <h3 className="text-base font-bold font-serif text-white">{item.title}</h3>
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

                  <button
                    type="button"
                    onClick={() => setActivePaperRecord(item)}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] border border-[#EF3445]/70 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View &amp; Download Paper</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
