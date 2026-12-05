/**
 * MCQViewer.jsx
 * SmartQ — Academic Multiple Choice Examination Studio & Quiz Runner
 *
 * Clean Examination Interface:
 * - Question navigation rail (jump to any question)
 * - Selected answer indication in Crimson Red (#A31C1B)
 * - Correct answer highlighted in Forest Green (#06110C / #10B981)
 * - Previous, Next, and Submit Quiz workflow with full Results Summary
 * - Correct answer explanation and syllabus notes page references
 */
import { useState, useMemo, Fragment } from 'react';
import {
  Download,
  Code,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Eye,
  EyeOff,
  Award,
  BookOpen,
  HelpCircle,
  Loader2,
  FileText,
  Send,
} from 'lucide-react';
import jcerLogo from '../assets/jcer-logo.png';
import { useAuth } from '../context/AuthContext';
import ClassroomShareModal from './classroom/ClassroomShareModal';

export default function MCQViewer({
  mcqSet,
  onReplaceMCQ,
  isReplacing,
  onBack,
  onExportTxt,
  onExportJson,
  onOpenClassroom,
}) {
  const { userRole } = useAuth();
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [displayFormat, setDisplayFormat] = useState('quiz'); // 'quiz' | 'paper'
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [userAnswers, setUserAnswers] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showAllAnswers, setShowAllAnswers] = useState(false);
  const [replacingIndex, setReplacingIndex] = useState(null);

  const mcqs = useMemo(() => mcqSet?.mcqs || [], [mcqSet?.mcqs]);

  // Discrete A4 Pages Partitioner for MCQ Examination Paper View (must be declared before any early return)
  const mcqPages = useMemo(() => {
    if (!mcqs || mcqs.length === 0) return [];
    const pageSize = 10;
    const qChunks = [];
    for (let i = 0; i < mcqs.length; i += pageSize) {
      qChunks.push(mcqs.slice(i, i + pageSize));
    }
    const totalPages = qChunks.length + 1;

    const pages = qChunks.map((chunk, idx) => ({
      pageNum: idx + 1,
      totalPages,
      type: 'questions',
      questions: chunk,
      startIndex: idx * pageSize,
    }));

    // Add Answer Key Sheet as final discrete page
    pages.push({
      pageNum: totalPages,
      totalPages,
      type: 'answer_key',
      mcqs,
    });

    return pages;
  }, [mcqs]);

  if (!mcqSet || !mcqSet.mcqs || mcqSet.mcqs.length === 0) {
    return (
      <div className="sq-card p-12 text-center max-w-xl mx-auto">
        <HelpCircle className="w-10 h-10 text-[#A1A1AA] mx-auto mb-3" />
        <h3 className="text-base font-bold text-white mb-1">No MCQs Available</h3>
        <p className="text-xs text-[#A1A1AA]">
          Generate conceptual MCQs in the Question Generation Studio first.
        </p>
      </div>
    );
  }

  const currentMCQ = mcqs[activeQuestionIdx] || mcqs[0];

  function handleSelectOption(optionKey) {
    if (isSubmitted) return;
    setUserAnswers((prev) => ({ ...prev, [activeQuestionIdx]: optionKey }));
  }

  async function handleReplace(idx) {
    setReplacingIndex(idx);
    try {
      if (onReplaceMCQ) {
        await onReplaceMCQ(idx);
      }
    } finally {
      setReplacingIndex(null);
    }
  }

  function handlePrint() {
    window.print();
  }

  const answeredCount = Object.keys(userAnswers).length;
  let correctCount = 0;
  for (const [idx, choice] of Object.entries(userAnswers)) {
    if (mcqs[idx] && mcqs[idx].correctAnswer === choice) {
      correctCount += 1;
    }
  }

  const percentage = answeredCount > 0 ? Math.round((correctCount / mcqs.length) * 100) : 0;

  // Normalise options representation (can be object {A: '...', B: '...'} or array)
  function getOptionsList(mcq) {
    if (!mcq.options) return [];
    if (Array.isArray(mcq.options)) {
      return mcq.options.map((opt, i) => {
        if (typeof opt === 'string') {
          const letter = String.fromCharCode(65 + i);
          return { key: letter, text: opt };
        }
        return opt;
      });
    }
    return Object.entries(mcq.options).map(([key, text]) => ({
      key: key.toUpperCase(),
      text,
    }));
  }

  const currentOptions = getOptionsList(currentMCQ);
  const selectedChoice = userAnswers[activeQuestionIdx];
  const isRevealed = showAllAnswers || isSubmitted;

  return (
    <div className="space-y-6 max-w-5xl mx-auto select-none">
      {/* Studio Action Toolbar */}
      <div className="sq-card p-4 flex flex-wrap items-center justify-between gap-3 print:hidden bg-[#171717]">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Studio</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-white">
              {mcqs.length} Assessment Questions
            </span>
            <span className="text-[#292929]">|</span>
            <span className="text-xs text-[#A1A1AA]">
              Answered: <strong className="text-white">{answeredCount}</strong> / {mcqs.length}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Format Switcher */}
          <div className="flex items-center gap-1 bg-[#111111] border border-[#292929] rounded p-0.5">
            <button
              type="button"
              onClick={() => setDisplayFormat('quiz')}
              className={`text-xs px-3 py-1 rounded transition-colors cursor-pointer ${
                displayFormat === 'quiz'
                  ? 'bg-[#A31C1B] text-white font-semibold'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Interactive Quiz
            </button>
            <button
              type="button"
              onClick={() => setDisplayFormat('paper')}
              className={`text-xs px-3 py-1 rounded transition-colors cursor-pointer ${
                displayFormat === 'paper'
                  ? 'bg-[#A31C1B] text-white font-semibold'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Examination Paper View
            </button>
          </div>

          {displayFormat === 'quiz' && (
            <button
              type="button"
              onClick={() => setShowAllAnswers(!showAllAnswers)}
              className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
            >
              {showAllAnswers ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Hide Answer Keys</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Reveal Keys</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handlePrint}
            className="sq-btn-red text-xs py-1.5 px-3.5 font-semibold cursor-pointer flex items-center gap-1.5"
            title="Download MCQ Examination Paper as PDF"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download MCQ Paper (PDF)</span>
          </button>

          {userRole === 'teacher' && (
            <button
              type="button"
              onClick={() => setQuizModalOpen(true)}
              className="text-xs py-1.5 px-3.5 rounded bg-[#0D2418] hover:bg-[#123322] border border-[rgba(25,185,120,0.45)] text-[#19B978] font-semibold cursor-pointer flex items-center gap-1.5 transition-colors"
              title="Publish these MCQs as a Live Graded Quiz for Students"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Conduct Live Quiz</span>
            </button>
          )}

          {onExportTxt && (
            <button
              type="button"
              onClick={onExportTxt}
              className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>TXT</span>
            </button>
          )}

          {onExportJson && (
            <button
              type="button"
              onClick={onExportJson}
              className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
            >
              <Code className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          )}
        </div>
      </div>

      {displayFormat === 'paper' ? (
        /* University MCQ Examination Paper (Discrete Downloadable & Printable A4 Sheets) */
        <div className="flex flex-col items-center p-3 sm:p-8 bg-[#111111] rounded-lg border border-[#292929] overflow-x-auto print:p-0 print:border-none print:bg-white print:m-0 space-y-8 print:space-y-0">
          {mcqPages.map((page, pageIndex) => (
            <Fragment key={page.pageNum}>
              {/* Visual Page Break Indicator on Screen */}
              {pageIndex > 0 && (
                <div className="text-center text-xs text-[#A1A1AA] font-mono py-1 print:hidden flex items-center justify-center gap-3">
                  <span className="w-16 h-[1px] bg-[#292929]" />
                  <span className="bg-[#171717] px-3 py-1 rounded border border-[#292929] text-[11px]">
                    PAGE BREAK · Sheet {page.pageNum} of {page.totalPages}
                  </span>
                  <span className="w-16 h-[1px] bg-[#292929]" />
                </div>
              )}

              <div className="a4-sheet-page w-[210mm] max-w-[794px] min-h-[1123px] bg-white text-black p-8 sm:p-10 shadow-2xl rounded-xs select-text text-sm font-serif box-border print:shadow-none print:p-0 print:w-full print:max-w-none flex flex-col justify-between">
                <div>
                  {page.pageNum === 1 ? (
                    <>
                      {/* Institutional Header matching exact layout of Image 1 */}
                      <div className="pb-3 border-b-2 border-black mb-3">
                        <div className="flex items-center gap-4">
                          {/* Official Round JCER / JGI College Logo */}
                          <img
                            src={jcerLogo}
                            alt="Jain College of Engineering & Research Logo"
                            className="w-18 h-18 sm:w-20 sm:h-20 object-contain shrink-0"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = '/jcer-logo.png';
                            }}
                          />

                          {/* College Heading Lines */}
                          <div className="flex-1 text-center pr-4 sm:pr-8">
                            <h1 className="font-serif font-bold text-lg sm:text-2xl text-black tracking-tight leading-tight">
                              Jain College of Engineering &amp; Research
                            </h1>
                            <h2 className="font-sans font-bold text-xs sm:text-sm text-black mt-0.5">
                              Udyambag, Belagavi.
                            </h2>
                            <p className="font-sans text-[10px] sm:text-[11px] text-zinc-800 leading-tight mt-0.5">
                              (Approved by AICTE, New Delhi, Affiliated to VTU Belagavi &amp; Recognized by Govt. of Karnataka)
                            </p>
                            <p className="font-sans italic text-[10px] sm:text-[11px] text-zinc-700 leading-tight mt-0.5">
                              NBA Accredited Programs- ECE &amp; ME
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Sub-Header: Program and Evaluation Title */}
                      <div className="text-center space-y-1 mb-3">
                        <div>
                          <span className="font-sans font-bold text-xs sm:text-sm tracking-wide border-b border-black pb-0.5 inline-block">
                            Program: Computer Science and Engineering
                          </span>
                        </div>
                        <h2 className="font-sans font-bold text-xs sm:text-base tracking-wider uppercase text-black">
                          CONTINUOUS INTERNAL EVALUATION — MULTIPLE CHOICE ASSESSMENT
                        </h2>
                      </div>

                      {/* Three-row Metadata Grid */}
                      <div className="text-xs font-sans space-y-1.5 pb-2 mb-2 border-b border-zinc-300">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-bold">Semester: :</span> 5th [A,B]
                          </div>
                          <div>
                            <span className="font-bold">Date:</span> <span className="font-mono">10/11/2026</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 truncate">
                            <span className="font-bold">Course:</span> Computer Networks
                          </div>
                          <div className="text-center px-4">
                            <span className="font-bold">Code:</span> <span className="font-mono font-bold">BCS502</span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold">Max. Marks:</span> <span className="font-mono font-bold">{mcqs.length}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-bold">Course Coordinator:</span> Prof. Vijayalaxmi N
                          </div>
                          <div>
                            <span className="font-bold">Duration:</span> 1 Hour
                          </div>
                        </div>
                      </div>

                      {/* Instructions */}
                      <div className="text-xs font-sans italic pb-4 mb-5 border-b border-zinc-300 space-y-0.5">
                        <p>
                          <strong>Instructions to Candidates:</strong>
                        </p>
                        <p>1. Answer all {mcqs.length} questions. Each question carries exactly 1 mark.</p>
                        <p>2. Select the single best answer and mark the corresponding option (A, B, C, or D).</p>
                      </div>
                    </>
                  ) : (
                    /* Compact Continuation Header for Subsequent Pages */
                    <div className="pb-2 border-b border-black mb-3 text-xs font-sans">
                      <div className="flex items-center justify-between text-zinc-700 text-[11px] pb-1 border-b border-zinc-200">
                        <span className="font-bold text-black font-serif text-xs">
                          Jain College of Engineering &amp; Research, Belagavi
                        </span>
                        <span>Program: Computer Science &amp; Engineering</span>
                        <span className="font-semibold uppercase text-black">
                          {page.type === 'answer_key' ? 'ANSWER KEY & EVALUATION MATRIX' : 'MCQ ASSESSMENT'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <div><span className="font-bold">Course:</span> Computer Networks (BCS502)</div>
                        <div><span className="font-bold">Max Marks:</span> {mcqs.length}</div>
                        <div><span className="font-bold">Date:</span> 10/11/2026</div>
                      </div>
                    </div>
                  )}

                  {/* Page Content: Questions or Answer Key */}
                  {page.type === 'questions' ? (
                    <div className="space-y-4">
                      {page.questions.map((q, idx) => {
                        const globalIndex = page.startIndex + idx;
                        const opts = getOptionsList(q);
                        return (
                          <div key={globalIndex} className="space-y-1.5 border-b border-zinc-200 pb-3">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex items-start gap-2">
                                <span className="font-bold">{globalIndex + 1}.</span>
                                <p className="font-medium text-[13px] leading-relaxed text-black">
                                  {q.question}
                                </p>
                              </div>
                              <span className="text-[11px] font-sans text-zinc-600 shrink-0 font-medium">
                                [1M · {q.courseOutcome || `CO${q.moduleNumber || 1}`} · {q.bloomLevel || 'L2'}]
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-6 font-sans text-xs">
                              {opts.map((opt) => (
                                <div key={opt.key} className="flex items-start gap-1.5">
                                  <span className="font-bold">({opt.key})</span>
                                  <span>{opt.text}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* Official Answer Key & Justification Table on Final Sheet */
                    <div className="mt-2">
                      <h3 className="font-bold text-xs uppercase font-sans tracking-wider mb-3">
                        Official Answer Key &amp; Mapping Matrix
                      </h3>
                      <table className="w-full border-collapse border border-black text-xs font-sans">
                        <thead>
                          <tr className="bg-zinc-100">
                            <th className="border border-black p-1.5 text-center w-12">Q.No</th>
                            <th className="border border-black p-1.5 text-center w-16">Key</th>
                            <th className="border border-black p-1.5 text-left">Topic &amp; Justification</th>
                            <th className="border border-black p-1.5 text-center w-16">CO</th>
                            <th className="border border-black p-1.5 text-center w-16">Bloom</th>
                          </tr>
                        </thead>
                        <tbody>
                          {page.mcqs.map((q, idx) => (
                            <tr key={idx} className="border-b border-zinc-300">
                              <td className="border border-black p-1.5 text-center font-bold">{idx + 1}</td>
                              <td className="border border-black p-1.5 text-center font-bold font-mono">
                                ({q.correctAnswer})
                              </td>
                              <td className="border border-black p-1.5 text-left">
                                <div className="font-semibold text-[11px]">{q.topic || 'Technical Core'}</div>
                                <div className="text-[10px] text-zinc-700 leading-tight mt-0.5">
                                  {q.explanation || 'Verified from syllabus notes.'}
                                </div>
                              </td>
                              <td className="border border-black p-1.5 text-center font-mono text-[11px]">
                                {q.courseOutcome || `CO${q.moduleNumber || 1}`}
                              </td>
                              <td className="border border-black p-1.5 text-center font-mono text-[11px]">
                                {q.bloomLevel || 'L2'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <div className="mt-6 pt-3 border-t border-black text-center text-xs font-sans text-zinc-600">
                        *** End of Examination ***
                      </div>
                    </div>
                  )}
                </div>

                {/* Discrete A4 Page Footer */}
                <div className="pt-3 mt-4 border-t border-zinc-300 flex items-center justify-between text-[11px] font-sans text-zinc-600">
                  <span>Faculty / Examiner Signature: __________________</span>
                  <span className="font-semibold text-black">
                    Page {page.pageNum} of {page.totalPages}
                  </span>
                </div>
              </div>
            </Fragment>
          ))}
        </div>
      ) : (
        <>
          {/* Results Summary Banner when Submitted */}
      {isSubmitted && (
        <div className="p-5 rounded-lg bg-[#06110C] border border-[#14281f] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-md bg-[#0a2318] border border-[#16382a] flex items-center justify-center text-[#10B981]">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">Quiz Evaluation Completed</div>
              <div className="text-xs text-[#A1A1AA] mt-0.5">
                Score: <strong className="text-white">{correctCount}</strong> out of{' '}
                <strong className="text-white">{mcqs.length}</strong> ({percentage}%)
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsSubmitted(false);
              setUserAnswers({});
            }}
            className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer self-start sm:self-auto"
          >
            Reset Quiz
          </button>
        </div>
      )}

      {/* Question Number Navigation Strip */}
      <div className="sq-card p-3 flex items-center gap-2 overflow-x-auto bg-[#171717]">
        <span className="text-[11px] font-semibold text-[#A1A1AA] mr-2 shrink-0">
          Jump to:
        </span>
        {mcqs.map((q, idx) => {
          const isCurrent = activeQuestionIdx === idx;
          const isAnswered = userAnswers[idx] !== undefined;
          const isCorrect = userAnswers[idx] === q.correctAnswer;

          let badgeStyle = 'bg-[#111111] text-[#A1A1AA] border-[#292929]';
          if (isCurrent) {
            badgeStyle = 'bg-[#A31C1B] text-white border-[#A31C1B] font-bold shadow-sm';
          } else if (isSubmitted) {
            badgeStyle = isCorrect
              ? 'bg-[#06110C] text-[#10B981] border-[#14281f] font-bold'
              : 'bg-[#661211]/30 text-red-300 border-[#A31C1B]/40';
          } else if (isAnswered) {
            badgeStyle = 'bg-[#1f1f1f] text-white border-[#383838]';
          }

          return (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveQuestionIdx(idx)}
              className={`w-8 h-8 rounded shrink-0 text-xs font-mono border transition-all cursor-pointer flex items-center justify-center ${badgeStyle}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Active Question Card */}
      <div className="sq-card p-6 sm:p-8 space-y-6 bg-[#171717]">
        {/* Top Meta: Q Number, Module, AI Replace */}
        <div className="flex items-center justify-between pb-3 border-b border-[#292929]">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded bg-[#A31C1B] text-white font-mono font-bold text-xs flex items-center justify-center">
              Q{activeQuestionIdx + 1}
            </span>
            <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1AA]">
              <span>Module {currentMCQ.moduleNumber || 1}</span>
              {currentMCQ.bloomLevel && <span>· Bloom {currentMCQ.bloomLevel}</span>}
              {currentMCQ.co && <span>· {currentMCQ.co}</span>}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleReplace(activeQuestionIdx)}
            disabled={isReplacing}
            className="p-1.5 rounded bg-[#111111] hover:bg-[#1f1f1f] border border-[#292929] text-[#A1A1AA] hover:text-[#A31C1B] transition-colors cursor-pointer disabled:opacity-40"
            title="Regenerate this MCQ with AI"
          >
            {replacingIndex === activeQuestionIdx ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#A31C1B]" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Question Text */}
        <div className="text-base sm:text-lg font-medium text-white leading-relaxed font-sans">
          {currentMCQ.question}
        </div>

        {/* MCQ Options List */}
        <div className="space-y-3">
          {currentOptions.map((opt) => {
            const isSelected = selectedChoice === opt.key;
            const isCorrectOption = currentMCQ.correctAnswer === opt.key;

            let cardStyle =
              'bg-[#111111] border-[#292929] text-zinc-300 hover:border-[#383838] hover:bg-[#191919]';
            let keyStyle = 'bg-[#1f1f1f] text-[#A1A1AA] border-[#292929]';

            if (isRevealed && isCorrectOption) {
              // Forest Green for Correct Answer
              cardStyle =
                'bg-[#06110C] border-[#14281f] text-white ring-1 ring-[#10B981]/50';
              keyStyle = 'bg-[#10B981] text-black font-bold border-[#10B981]';
            } else if (isSelected) {
              // Crimson Red for User's Selected Answer
              cardStyle =
                'bg-[#661211]/25 border-[#A31C1B] text-white ring-1 ring-[#A31C1B]';
              keyStyle = 'bg-[#A31C1B] text-white font-bold border-[#A31C1B]';
            }

            return (
              <div
                key={opt.key}
                onClick={() => handleSelectOption(opt.key)}
                className={`p-3.5 sm:p-4 rounded-lg border flex items-center gap-3.5 transition-all cursor-pointer ${cardStyle}`}
              >
                <div
                  className={`w-7 h-7 rounded border font-mono text-xs font-bold flex items-center justify-center shrink-0 ${keyStyle}`}
                >
                  {opt.key}
                </div>
                <div className="text-xs sm:text-sm flex-1 leading-normal">
                  {opt.text}
                </div>
                {isRevealed && isCorrectOption && (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                )}
                {isRevealed && isSelected && !isCorrectOption && (
                  <XCircle className="w-4 h-4 text-[#A31C1B] shrink-0" />
                )}
              </div>
            );
          })}
        </div>

        {/* Explanation & Syllabus Page Reference (when revealed) */}
        {isRevealed && (
          <div className="p-4 rounded-lg bg-[#06110C] border border-[#14281f] space-y-2 text-xs">
            <div className="flex items-center justify-between text-white font-semibold">
              <span className="flex items-center gap-1.5 text-[#10B981]">
                <CheckCircle2 className="w-4 h-4" />
                Correct Answer: Option {currentMCQ.correctAnswer}
              </span>
              {currentMCQ.sourcePage && (
                <span className="text-[#A1A1AA] font-mono text-[11px] flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" />
                  Notes Page: {currentMCQ.sourcePage}
                </span>
              )}
            </div>
            {currentMCQ.explanation && (
              <p className="text-[#A1A1AA] leading-relaxed pt-1 border-t border-[#14281f]">
                {currentMCQ.explanation}
              </p>
            )}
          </div>
        )}

        {/* Navigation & Submission Controls */}
        <div className="pt-4 border-t border-[#292929] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveQuestionIdx(Math.max(0, activeQuestionIdx - 1))}
              disabled={activeQuestionIdx === 0}
              className="sq-btn-ghost text-xs py-2 px-3.5 disabled:opacity-30 cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveQuestionIdx(Math.min(mcqs.length - 1, activeQuestionIdx + 1))
              }
              disabled={activeQuestionIdx === mcqs.length - 1}
              className="sq-btn-ghost text-xs py-2 px-3.5 disabled:opacity-30 cursor-pointer flex items-center gap-1"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {!isSubmitted ? (
            <button
              type="button"
              onClick={() => setIsSubmitted(true)}
              disabled={answeredCount === 0}
              className="sq-btn-red text-xs py-2 px-5 font-semibold cursor-pointer disabled:opacity-40"
            >
              <span>Submit Quiz ({answeredCount}/{mcqs.length})</span>
            </button>
          ) : (
            <span className="text-xs text-[#10B981] font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>Quiz Evaluated</span>
            </span>
          )}
        </div>
      </div>
      </>
      )}

      <ClassroomShareModal
        isOpen={quizModalOpen}
        onClose={() => setQuizModalOpen(false)}
        mode="quiz"
        mcqs={mcqs}
        subjectCode={mcqSet?.subjectCode || 'BCS502'}
        subjectName={mcqSet?.subjectName || 'Computer Networks'}
        onOpenClassroom={onOpenClassroom}
      />
    </div>
  );
}