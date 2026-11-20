/**
 * QuestionPaperViewer.jsx
 * Authentic VTU Examination Paper Typesetter & Assessment Editor.
 * Follows modern web guidelines: component-specific forced light theme for printable document sheet,
 * paired with a monochromatic executive studio action bar.
 */
import { useState, Fragment } from 'react';
import {
  Printer,
  Download,
  Code,
  ArrowLeft,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

export default function QuestionPaperViewer({
  paper,
  onPaperChange,
  onReplaceQuestion,
  isReplacing,
  onBack,
  onExportTxt,
  onExportJson,
}) {
  const [replacingTarget, setReplacingTarget] = useState(null);
  const [expandedEvidence, setExpandedEvidence] = useState({});

  if (!paper) return null;

  const isPractice = paper.mode === 'practice' || paper.isPractice;
  const isIA = paper.mode === 'ia' || paper.mode === 'internal_assessment';
  const questions = paper.questions || [];

  // Group questions by module or IA sections
  const modulesMap = {};
  if (isIA) {
    modulesMap['1'] = questions.filter(q => q.questionNumber === 1 || q.questionNumber === 2);
    modulesMap['2'] = questions.filter(q => q.questionNumber === 3 || q.questionNumber === 4);
  } else {
    for (const q of questions) {
      const mod = q.moduleNumber || 1;
      if (!modulesMap[mod]) modulesMap[mod] = [];
      modulesMap[mod].push(q);
    }
  }

  function toggleEvidence(key) {
    setExpandedEvidence((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleTextChange(qNum, partIndex, newText) {
    const updated = {
      ...paper,
      questions: paper.questions.map((q) => {
        if (q.questionNumber === qNum) {
          const parts = [...q.subquestions];
          parts[partIndex] = { ...parts[partIndex], text: newText, edited: true };
          return { ...q, subquestions: parts, edited: true };
        }
        return q;
      }),
    };
    onPaperChange(updated);
  }

  function handleMarksChange(qNum, partIndex, newMarks) {
    const marksNum = parseInt(newMarks, 10) || 0;
    const updated = {
      ...paper,
      questions: paper.questions.map((q) => {
        if (q.questionNumber === qNum) {
          const parts = [...q.subquestions];
          parts[partIndex] = { ...parts[partIndex], marks: marksNum, edited: true };
          const totalMarks = parts.reduce((sum, p) => sum + (p.marks || 0), 0);
          return { ...q, subquestions: parts, totalMarks, edited: true };
        }
        return q;
      }),
    };
    onPaperChange(updated);
  }

  function handleBloomChange(qNum, partIndex, newBloom) {
    const updated = {
      ...paper,
      questions: paper.questions.map((q) => {
        if (q.questionNumber === qNum) {
          const parts = [...q.subquestions];
          parts[partIndex] = { ...parts[partIndex], bloomLevel: newBloom, edited: true };
          return { ...q, subquestions: parts, edited: true };
        }
        return q;
      }),
    };
    onPaperChange(updated);
  }

  function handleCOChange(qNum, partIndex, newCO) {
    const updated = {
      ...paper,
      questions: paper.questions.map((q) => {
        if (q.questionNumber === qNum) {
          const parts = [...q.subquestions];
          parts[partIndex] = { ...parts[partIndex], co: newCO, edited: true };
          return { ...q, subquestions: parts, edited: true };
        }
        return q;
      }),
    };
    onPaperChange(updated);
  }

  function handlePOChange(qNum, partIndex, newPO) {
    const updated = {
      ...paper,
      questions: paper.questions.map((q) => {
        if (q.questionNumber === qNum) {
          const parts = [...q.subquestions];
          parts[partIndex] = { ...parts[partIndex], po: newPO, edited: true };
          return { ...q, subquestions: parts, edited: true };
        }
        return q;
      }),
    };
    onPaperChange(updated);
  }

  async function handleReplace(qNum, partLabel = null) {
    const targetKey = partLabel ? `${qNum}-${partLabel}` : `${qNum}`;
    setReplacingTarget(targetKey);
    try {
      await onReplaceQuestion(qNum, partLabel);
    } finally {
      setReplacingTarget(null);
    }
  }

  function handlePrint() {
    window.print();
  }

  // Calculate validation stats
  const invalidMarksQuestions = questions.filter(
    (q) => (q.totalMarks || q.subquestions?.reduce((s, p) => s + (p.marks || 0), 0)) !== 20
  );

  return (
    <div className="space-y-6">
      {/* Studio Action Toolbar (Hidden in print) */}
      <div className="rounded-xl border border-zinc-800 bg-[#121215] p-4 shadow-sm flex flex-wrap items-center justify-between gap-3.5 print:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="text-xs px-3.5 py-2 border border-zinc-700 bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Reconfigure</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-200">
              {questions.length} Full Questions Generated
            </span>
            {invalidMarksQuestions.length === 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-800/80 px-2.5 py-0.5 rounded-md">
                <CheckCircle2 className="w-3 h-3" />
                VTU 20-Mark Scheme Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 bg-amber-950/60 border border-amber-800/80 px-2.5 py-0.5 rounded-md">
                <AlertTriangle className="w-3 h-3" />
                {invalidMarksQuestions.length} Question Mark Discrepancy
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            className="text-xs px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 rounded-lg transition-colors font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-zinc-400" />
            <span>Print / Save PDF</span>
          </button>

          <button
            type="button"
            onClick={onExportTxt}
            className="text-xs px-4 py-2 bg-zinc-100 hover:bg-white text-zinc-950 rounded-lg transition-colors font-bold flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export VTU TXT</span>
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="text-xs px-3.5 py-2 border border-zinc-700 hover:border-zinc-500 bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 rounded-lg transition-colors font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Code className="w-3.5 h-3.5 text-zinc-400" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Validation Discrepancy Notice */}
      {invalidMarksQuestions.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-800/70 text-xs text-amber-200 flex items-start gap-2.5 print:hidden">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold text-amber-300">VTU 20-Mark Scheme Notice:</strong>{' '}
            Question(s) {invalidMarksQuestions.map((q) => `Q${q.questionNumber}`).join(', ')} do not sum to exactly 20 marks. Please adjust subquestion marks below.
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Official VTU Question Paper Sheet (Component-Specific Forced Light Theme) */}
      {/* ========================================================================= */}
      <div className="academic-sheet rounded-2xl p-8 sm:p-12 max-w-4xl mx-auto border border-zinc-300 shadow-2xl print:border-none print:shadow-none print:p-0 print:max-w-none text-zinc-950 bg-white">
        {/* VTU Official Header */}
        <div className="text-center border-b-2 border-zinc-950 pb-5 mb-6">
          <div className="flex justify-between items-center text-xs font-mono font-bold text-zinc-950 mb-3">
            <span className="tracking-wider">USN: [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ]</span>
            <span className="border-2 border-zinc-950 px-3 py-1 font-bold tracking-wider">
              {paper.subjectCode || 'BCS502'}
            </span>
          </div>

          <h2 className="text-base sm:text-lg font-bold uppercase tracking-wide text-zinc-950 font-serif">
            VISVESVARAYA TECHNOLOGICAL UNIVERSITY, BELAGAVI
          </h2>
          <h3 className="text-sm sm:text-base font-semibold text-zinc-900 mt-1 uppercase font-serif">
            {isIA ? 'Internal Assessment Examination (Continuous Evaluation)' : 'Fifth Semester B.E. Degree Examination'}
          </h3>
          <h4 className="text-sm font-bold text-zinc-950 mt-1 font-serif underline">
            {paper.subjectName || 'Computer Networks'}
          </h4>

          <div className="flex justify-between items-center text-xs text-zinc-900 mt-4 pt-2 border-t border-zinc-400 font-serif font-medium">
            <span>Time: {isIA ? '1.5 Hours' : '3 Hours'}</span>
            <span>Max. Marks: {isIA ? '50 (Total Paper Marks)' : isPractice ? `${paper.attemptMarks || 20} (Modular Assessment)` : '100'}</span>
          </div>

          {/* Practice Set Warning Banner */}
          {isPractice && (
            <div className="mt-3 p-2 bg-amber-50 border border-amber-300 rounded text-xs font-bold text-amber-900 uppercase tracking-wider font-sans">
              *** MODULE-WISE PRACTICE SET — GROUNDED IN UPLOADED LECTURE NOTES ***
            </div>
          )}

          {/* Official Instructions */}
          <div className="text-[11px] text-left text-zinc-800 mt-3 italic bg-zinc-50 p-3 rounded border border-zinc-200 font-sans leading-relaxed">
            <strong>Note:</strong> {isIA ? (
              <>1. Answer Question 1 OR Question 2, and Question 3 OR Question 4.</>
            ) : (
              <>1. Answer any FIVE full questions, choosing ONE full question from each module.</>
            )}
            <br />
            2. <strong>M:</strong> Marks, <strong>L:</strong> Bloom&apos;s Taxonomy Level, <strong>CO:</strong> Course Outcome, <strong>PO:</strong> Program Outcome.
          </div>
        </div>

        {/* Modules & Questions Container */}
        <div className="space-y-8 font-serif">
          {Object.keys(modulesMap)
            .sort((a, b) => Number(a) - Number(b))
            .map((modNumStr) => {
              const modNum = Number(modNumStr);
              const modQuestions = modulesMap[modNum];

              return (
                <div key={modNum} className="space-y-5 page-break-avoid">
                  {/* Module Heading */}
                  <div className="text-center font-bold text-xs uppercase tracking-widest text-zinc-950 bg-zinc-100 py-1.5 border-y-2 border-zinc-950 font-sans">
                    {isIA
                      ? (modNum === 1 ? 'PART A: COMPULSORY MODULE 1 (ANSWER Q1 OR Q2)' : 'PART B: ALLOCATED PORTIONS (ANSWER Q3 OR Q4)')
                      : `MODULE ${modNum}`}
                  </div>

                  {modQuestions.map((q, qIndex) => {
                    const isOrQuestion = qIndex === 1;

                    return (
                      <Fragment key={q.questionNumber}>
                        {isOrQuestion && (
                          <div className="text-center py-2 relative my-2">
                            <div className="absolute inset-0 flex items-center">
                              <div className="w-full border-t border-dashed border-zinc-400" />
                            </div>
                            <span className="relative font-bold text-xs uppercase tracking-widest text-zinc-900 bg-white px-6 py-1 border border-zinc-400 font-sans">
                              OR
                            </span>
                          </div>
                        )}

                        <div className="border border-zinc-300 rounded-lg p-4 bg-white transition-all">
                          {/* Question Top Bar */}
                          <div className="flex items-center justify-between pb-2 mb-3 border-b border-zinc-200 font-sans">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-zinc-950 font-serif">
                                Q. {q.questionNumber}
                              </span>
                              <span className="text-[11px] font-semibold text-zinc-700 bg-zinc-100 px-2 py-0.5 rounded border border-zinc-200">
                                Total: {q.totalMarks || q.subquestions?.reduce((s, p) => s + (p.marks || 0), 0)} Marks
                              </span>
                            </div>

                            {/* Full Question Replacement Button (Screen only) */}
                            <button
                              type="button"
                              onClick={() => handleReplace(q.questionNumber)}
                              disabled={isReplacing}
                              className="text-[11px] px-2.5 py-1 border border-zinc-300 hover:border-zinc-500 text-zinc-800 bg-zinc-50 hover:bg-zinc-100 rounded transition-colors font-medium print:hidden disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                            >
                              <RotateCcw
                                className={`w-3 h-3 ${
                                  replacingTarget === `${q.questionNumber}` ? 'animate-spin' : ''
                                }`}
                              />
                              <span>
                                {replacingTarget === `${q.questionNumber}`
                                  ? 'Regenerating Q...'
                                  : `Replace Q${q.questionNumber}`}
                              </span>
                            </button>
                          </div>

                          {/* Subquestions Rows */}
                          <div className="space-y-3 font-sans">
                            {(q.subquestions || q.parts || []).map((part, pIdx) => {
                              const partLabel = part.partLabel || part.label || String.fromCharCode(97 + pIdx);
                              const textVal = part.text || part.questionText || '';
                              const coVal = part.co || part.courseOutcome || 'CO1';
                              const poVal = part.po || part.programOutcome || 'PO1';
                              const evidenceKey = `${q.questionNumber}-${partLabel}`;
                              const isNearDup = part.duplicateFlag || part.isDuplicate || part.duplicateWarning;

                              return (
                                <div
                                  key={partLabel || pIdx}
                                  className={`p-3 rounded-lg border transition-colors ${
                                    isNearDup
                                      ? 'border-amber-300 bg-amber-50/50'
                                      : 'border-zinc-200 bg-zinc-50/70'
                                  }`}
                                >
                                  {/* Duplicate Flag Alert */}
                                  {isNearDup && (
                                    <div className="mb-2 text-[11px] font-semibold text-amber-900 bg-amber-100 p-1.5 rounded flex items-center gap-1.5 print:hidden">
                                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                      <span>
                                        PYQ Match Notice: Similar to {part.duplicateSource || 'PYQ BCS502'} ({part.duplicateScore ? `${Math.round(part.duplicateScore * 100)}% match` : 'Matched'}).
                                      </span>
                                    </div>
                                  )}

                                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                    {/* Subquestion text & label */}
                                    <div className="flex-1 flex items-start gap-2.5">
                                      <div className="flex items-center gap-1.5 pt-1 min-w-[55px]">
                                        <span className="font-bold text-xs text-zinc-900 font-serif">
                                          ({partLabel})
                                        </span>
                                        <span className="text-[9px] font-bold text-zinc-700 bg-zinc-200/90 px-1.5 py-0.5 rounded font-mono">
                                          M{part.sourceEvidence?.[0]?.moduleNumber || part.moduleNumber || q.moduleNumber}
                                        </span>
                                      </div>
                                      <textarea
                                        value={textVal}
                                        onChange={(e) => handleTextChange(q.questionNumber, pIdx, e.target.value)}
                                        rows={2}
                                        className="w-full text-xs text-zinc-950 font-serif leading-relaxed bg-transparent border border-transparent hover:border-zinc-300 focus:border-zinc-600 rounded p-1 transition-all resize-y focus:outline-hidden focus:bg-white"
                                      />
                                    </div>

                                    {/* Marks, Bloom Taxonomy, CO, PO Controls */}
                                    <div className="flex items-center gap-2 shrink-0 border-t sm:border-t-0 sm:border-l border-zinc-200 pt-2 sm:pt-0 sm:pl-3 font-mono">
                                      <div className="flex items-center gap-1">
                                        <span className="text-[10px] text-zinc-500 font-bold">M:</span>
                                        <input
                                          type="number"
                                          min="1"
                                          max="20"
                                          value={part.marks || 0}
                                          onChange={(e) => handleMarksChange(q.questionNumber, pIdx, e.target.value)}
                                          className="w-10 text-center font-bold text-xs border border-zinc-300 rounded p-1 bg-white focus:outline-hidden focus:border-zinc-600"
                                        />
                                      </div>

                                      <div className="flex items-center gap-1">
                                        <span className="text-[10px] text-zinc-500 font-bold">L:</span>
                                        <select
                                          value={part.bloomLevel || 'L2'}
                                          onChange={(e) => handleBloomChange(q.questionNumber, pIdx, e.target.value)}
                                          className="text-[11px] border border-zinc-300 rounded p-1 bg-white focus:outline-hidden"
                                        >
                                          <option value="L1">L1</option>
                                          <option value="L2">L2</option>
                                          <option value="L3">L3</option>
                                          <option value="L4">L4</option>
                                        </select>
                                      </div>

                                      <div className="flex items-center gap-1">
                                        <span className="text-[10px] text-zinc-500 font-bold">CO:</span>
                                        <input
                                          type="text"
                                          value={coVal}
                                          onChange={(e) => handleCOChange(q.questionNumber, pIdx, e.target.value)}
                                          className="w-12 text-center text-[11px] border border-zinc-300 rounded p-1 bg-white focus:outline-hidden"
                                        />
                                      </div>

                                      <div className="flex items-center gap-1">
                                        <span className="text-[10px] text-zinc-500 font-bold">PO:</span>
                                        <input
                                          type="text"
                                          value={poVal}
                                          onChange={(e) => handlePOChange(q.questionNumber, pIdx, e.target.value)}
                                          className="w-12 text-center text-[11px] border border-zinc-300 rounded p-1 bg-white focus:outline-hidden"
                                        />
                                      </div>

                                      {/* Subpart Replace Button (Screen only) */}
                                      <button
                                        type="button"
                                        onClick={() => handleReplace(q.questionNumber, partLabel)}
                                        disabled={isReplacing}
                                        title={`Regenerate subquestion (${partLabel})`}
                                        className="p-1 text-zinc-400 hover:text-zinc-950 rounded transition-colors print:hidden cursor-pointer disabled:opacity-50"
                                      >
                                        <RotateCcw
                                          className={`w-3.5 h-3.5 ${
                                            replacingTarget === `${q.questionNumber}-${partLabel}` ? 'animate-spin' : ''
                                          }`}
                                        />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Grounding Source Evidence Accordion (Screen only) */}
                                  {(part.evidenceSnippet || (part.sourceEvidence && part.sourceEvidence.length > 0)) && (
                                    <div className="mt-2.5 pt-2 border-t border-zinc-200 text-[11px] print:hidden">
                                      <button
                                        type="button"
                                        onClick={() => toggleEvidence(evidenceKey)}
                                        className="text-zinc-800 hover:text-black flex items-center gap-1.5 font-medium cursor-pointer"
                                      >
                                        {expandedEvidence[evidenceKey] ? (
                                          <ChevronDown className="w-3.5 h-3.5" />
                                        ) : (
                                          <ChevronRight className="w-3.5 h-3.5" />
                                        )}
                                        <span>Source Grounding Evidence</span>
                                        {part.sourceEvidence?.[0]?.pageNumbers ? (
                                          <span className="px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-800 font-mono text-[10px] font-semibold">
                                            Page(s): {part.sourceEvidence[0].pageNumbers.join(', ')}
                                          </span>
                                        ) : part.evidencePage ? (
                                          <span className="text-zinc-500">(Page {part.evidencePage})</span>
                                        ) : null}
                                        {part.sourceEvidence?.[0]?.topic && (
                                          <span className="text-zinc-600 truncate max-w-xs">
                                            ({part.sourceEvidence[0].topic})
                                          </span>
                                        )}
                                      </button>

                                      {expandedEvidence[evidenceKey] && (
                                        <div className="mt-2 p-3 bg-zinc-100 rounded-lg border border-zinc-200 text-zinc-900 space-y-1.5 animate-in fade-in-50">
                                          {part.sourceEvidence?.[0] && (
                                            <div className="flex flex-wrap items-center gap-2 text-[10px] text-zinc-600 font-mono">
                                              {part.sourceEvidence[0].sectionId && (
                                                <span>Section: <strong>{part.sourceEvidence[0].sectionId}</strong></span>
                                              )}
                                              {part.sourceEvidence[0].chunkIds?.length > 0 && (
                                                <span>Chunk IDs: {part.sourceEvidence[0].chunkIds.slice(0, 3).join(', ')}</span>
                                              )}
                                            </div>
                                          )}
                                          <div className="italic text-zinc-800 leading-relaxed font-serif">
                                            &ldquo;{part.sourceEvidence?.[0]?.excerpt || part.evidenceSnippet}&rdquo;
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </Fragment>
                    );
                  })}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
