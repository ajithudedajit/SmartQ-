/**
 * KnowledgeCheckStudio.jsx — Interactive Knowledge Checks, Mistake Review & Adaptive Mastery Engine
 *
 * Supports:
 *   - MCQ, True/False, Fill in the Blank, Arrange Steps, Short Answer / Predict Output
 *   - Immediate feedback, Hint toggle, Retry, Reveal Answer, "Review My Mistake" panel
 *   - Adaptive Mastery Tracking (0–39%, 40–59%, 60–79%, 80–94%, 95–100%)
 *   - Confidence Rating (1–5) persisted to backend Simple Notes store
 *   - Personalized Remediation Sequence when mastery < 60% or student struggles
 *   - "Generate Harder Questions" on-demand upgrade when performing well
 */

import { useState, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
  Eye,
  TrendingUp,
  BookOpen,
} from 'lucide-react';
import { evaluateQuizApi, saveLearningProgressApi } from './simpleNotesApi';

export default function KnowledgeCheckStudio({
  docHash,
  topic,
  note,
  mastery,
  onMasteryUpdated,
  onRegenerateComponent,
  regeneratingAction,
  remediationPlan,
  onAskTeacherAboutMistake,
}) {
  const checks = useMemo(() => (Array.isArray(note?.knowledgeChecks) ? note.knowledgeChecks : []), [note?.knowledgeChecks]);
  const [answers, setAnswers] = useState(() => {
    const init = {};
    checks.forEach((q) => {
      if (q.type === 'arrange_steps' && Array.isArray(q.items)) {
        init[q.id] = [...q.items].reverse();
      }
    });
    return init;
  });
  const [results, setResults] = useState({}); // { [qId]: evaluationRes }
  const [shownHints, setShownHints] = useState({});
  const [revealedAns, setRevealedAns] = useState({});
  const [evaluatingId, setEvaluatingId] = useState(null);
  const [confidence, setConfidence] = useState(mastery?.confidence || 3);

  const getAnswerValue = (q) => {
    if (answers[q.id] !== undefined) return answers[q.id];
    if (q.type === 'arrange_steps' && Array.isArray(q.items)) return [...q.items].reverse();
    return '';
  };

  const moveArrangeItem = (q, idx, dir) => {
    setAnswers((prev) => {
      const base = prev[q.id] || (Array.isArray(q.items) ? [...q.items].reverse() : []);
      const list = [...base];
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= list.length) return prev;
      [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
      return { ...prev, [q.id]: list };
    });
  };

  const handleCheckAnswer = async (q) => {
    const studentAnswer = getAnswerValue(q);
    if (!studentAnswer || (typeof studentAnswer === 'string' && !studentAnswer.trim())) return;
    setEvaluatingId(q.id);
    try {
      const res = await evaluateQuizApi({
        docHash,
        topicId: topic?.topicId,
        topicTitle: topic?.topicTitle,
        questionObj: q,
        studentAnswer,
        confidence,
      });
      setResults((prev) => ({ ...prev, [q.id]: res }));
      if (res.mastery) {
        onMasteryUpdated?.(res.mastery, res.recentMistakes);
      }
    } catch (err) {
      setResults((prev) => ({
        ...prev,
        [q.id]: { isCorrect: false, feedback: err.message || 'Evaluation failed.' },
      }));
    } finally {
      setEvaluatingId(null);
    }
  };

  const handleConfidenceChange = async (val) => {
    setConfidence(val);
    try {
      const res = await saveLearningProgressApi({
        docHash,
        topicId: topic?.topicId,
        topicTitle: topic?.topicTitle,
        confidence: val,
      });
      if (res.state?.mastery?.[topic?.topicId]) {
        onMasteryUpdated?.(res.state.mastery[topic.topicId], res.state.mistakes);
      }
    } catch {
      // keep local state
    }
  };

  const score = mastery?.score ?? 50;
  const bandLabel =
    score >= 95
      ? 'Mastered'
      : score >= 80
      ? 'Strong understanding'
      : score >= 60
      ? 'Moderate understanding'
      : score >= 40
      ? 'Developing understanding'
      : 'Needs foundational understanding';

  const needsSupport = score < 60 || Object.values(results).some((r) => r && !r.isCorrect);

  return (
    <div className="space-y-4 text-xs">
      {/* Adaptive Mastery Dashboard Bar */}
      <div className="p-4 rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.2)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#EF3445]" />
              <span>Adaptive Mastery & Knowledge Check</span>
            </div>
            <div className="text-[11px] text-[#B9B0A8]">
              Heuristic mastery band:{' '}
              <strong className={score >= 80 ? 'text-emerald-400' : score >= 60 ? 'text-amber-300' : 'text-red-400'}>
                {score}% — {bandLabel}
              </strong>
              {mastery?.attempts ? ` · ${mastery.correct}/${mastery.attempts} correct` : ''}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Confidence Rating 1-5 */}
            <div className="flex items-center gap-1 bg-[#1A1113] px-2.5 py-1.5 rounded-xl border border-[rgba(210,170,150,0.18)]">
              <span className="text-[10px] font-mono text-[#B9B0A8] mr-1">Confidence:</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => handleConfidenceChange(n)}
                  aria-label={`Set confidence ${n} out of 5`}
                  aria-pressed={confidence === n}
                  className={`w-6 h-6 rounded-md font-mono text-[11px] font-bold cursor-pointer transition-colors ${
                    confidence >= n
                      ? 'bg-[#C91F32] text-white'
                      : 'bg-[#100A0B] text-[#B9B0A8] hover:text-white'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={Boolean(regeneratingAction)}
              onClick={() => onRegenerateComponent?.('harder_quiz')}
              className="px-3 py-1.5 rounded-xl bg-[#241618] hover:bg-[#2E1015] border border-[rgba(239,52,69,0.5)] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className={`w-3.5 h-3.5 text-[#EF3445] ${regeneratingAction === 'harder_quiz' ? 'animate-spin' : ''}`} />
              <span>Generate Harder Questions</span>
            </button>
          </div>
        </div>

        {/* Mastery Progress Bar */}
        <div className="w-full h-2 rounded-full bg-[#1F1517] overflow-hidden border border-[rgba(210,170,150,0.16)]">
          <div
            className={`h-full transition-all duration-300 ${
              score >= 80 ? 'bg-emerald-500' : score >= 60 ? 'bg-amber-500' : 'bg-[#EF3445]'
            }`}
            style={{ width: `${Math.max(4, score)}%` }}
          />
        </div>

        {/* Adaptive Remediation Trigger when Struggling */}
        {needsSupport && (
          <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-700/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Struggling with part of this topic? Build a personalized prerequisite & simplified recovery path.</span>
            </div>
            <button
              type="button"
              disabled={Boolean(regeneratingAction)}
              onClick={() => onRegenerateComponent?.('remediation')}
              className="px-3 py-1.5 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{regeneratingAction === 'remediation' ? 'Building Path...' : 'Build Personalized Recovery Path'}</span>
            </button>
          </div>
        )}

        {/* Personalized Adaptive Remediation Sequence */}
        {remediationPlan && (
          <div className="p-4 rounded-xl bg-[#1A1314] border border-amber-600/40 space-y-2.5">
            <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
              Personalized Adaptive Recovery Path
            </div>
            {remediationPlan.prerequisitesToReview?.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#B9B0A8]">Review Prerequisites First:</span>
                {remediationPlan.prerequisitesToReview.map((p, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-[#2E1015] text-amber-200 font-mono text-[10px]">{p}</span>
                ))}
              </div>
            )}
            <p className="text-[#F1E7D8] leading-relaxed">{remediationPlan.simplifiedRecap}</p>
            {remediationPlan.analogy && (
              <div className="p-2.5 rounded-lg bg-[#121A15] border border-emerald-700/30 text-emerald-200">
                <strong>Simple Analogy:</strong> {remediationPlan.analogy}
              </div>
            )}
            {remediationPlan.nextSteps?.length > 0 && (
              <ol className="list-decimal list-inside space-y-1 text-[#B9B0A8]">
                {remediationPlan.nextSteps.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
            )}
          </div>
        )}
      </div>

      {/* Interactive Exercise Cards */}
      {checks.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.18)] text-center text-[#B9B0A8]">
          Generate this topic&apos;s interactive learning notes first to unlock targeted exercises.
        </div>
      ) : (
        <div className="space-y-3.5">
          {checks.map((q, qIdx) => {
            const evalRes = results[q.id];
            const val = getAnswerValue(q);
            return (
              <div
                key={q.id || qIdx}
                className="p-4 sm:p-5 rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.18)] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#2E1015] border border-[#C91F32]/50 text-[#EF3445] font-mono text-[10px] uppercase font-bold">
                      Q{qIdx + 1} · {String(q.type || 'mcq').replace('_', ' ')}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#1A1113] text-[#B9B0A8] font-mono text-[10px] uppercase">
                      {q.difficulty || 'medium'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShownHints((p) => ({ ...p, [q.id]: !p[q.id] }))}
                      className="text-[11px] text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Lightbulb className="w-3 h-3" />
                      <span>{shownHints[q.id] ? 'Hide Hint' : 'Hint'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevealedAns((p) => ({ ...p, [q.id]: !p[q.id] }))}
                      className="text-[11px] text-[#B9B0A8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>{revealedAns[q.id] ? 'Hide Answer' : 'Reveal'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm font-medium text-white leading-relaxed">{q.question}</p>

                {/* Question Input Widget by Type */}
                {(q.type === 'mcq' || q.type === 'true_false') && Array.isArray(q.options) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oIdx) => {
                      const chosen = val === opt;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => setAnswers((p) => ({ ...p, [q.id]: opt }))}
                          aria-pressed={chosen}
                          className={`text-left px-3.5 py-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                            chosen
                              ? 'bg-[#3B1018] border-[#EF3445] text-white font-semibold'
                              : 'bg-[#1A1113] border-[rgba(210,170,150,0.16)] text-[#F1E7D8] hover:border-[rgba(210,170,150,0.35)]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {(q.type === 'fill_blank' || q.type === 'short_answer') && (
                  <div>
                    <label htmlFor={`kc-input-${q.id}`} className="sr-only">Your answer for question {qIdx + 1}</label>
                    <input
                      id={`kc-input-${q.id}`}
                      type="text"
                      value={typeof val === 'string' ? val : ''}
                      onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                      placeholder={q.type === 'fill_blank' ? 'Type the missing term...' : 'Type your concise answer...'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0708] border border-[rgba(210,170,150,0.22)] text-white text-xs focus:border-[#EF3445] focus:outline-none"
                    />
                  </div>
                )}

                {q.type === 'arrange_steps' && Array.isArray(val) && (
                  <div className="space-y-1.5">
                    {val.map((item, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.18)] flex items-center justify-between gap-2"
                      >
                        <span className="flex items-center gap-2 text-[#F1E7D8]">
                          <span className="w-5 h-5 rounded-full bg-[#2E1015] text-[#EF3445] font-mono text-[10px] font-bold flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span>{item}</span>
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveArrangeItem(q, idx, -1)}
                            className="p-1 rounded bg-[#140D0E] text-[#B9B0A8] hover:text-white disabled:opacity-30 cursor-pointer"
                            aria-label="Move step up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === val.length - 1}
                            onClick={() => moveArrangeItem(q, idx, 1)}
                            className="p-1 rounded bg-[#140D0E] text-[#B9B0A8] hover:text-white disabled:opacity-30 cursor-pointer"
                            aria-label="Move step down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {shownHints[q.id] && (
                  <div className="p-2.5 rounded-xl bg-amber-950/35 border border-amber-700/40 text-amber-200 text-[11px]">
                    <strong>Hint:</strong> {q.hint}
                  </div>
                )}

                {revealedAns[q.id] && (
                  <div className="p-2.5 rounded-xl bg-[#121A15] border border-emerald-700/40 text-emerald-200 text-[11px]">
                    <strong>Model Answer:</strong>{' '}
                    {q.type === 'arrange_steps' && Array.isArray(q.correctOrder)
                      ? q.correctOrder.join(' → ')
                      : q.correctAnswer}
                    <div className="mt-1 text-emerald-100/80">{q.explanation}</div>
                  </div>
                )}

                {/* Submit / Retry Row */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={evaluatingId === q.id}
                    onClick={() => handleCheckAnswer(q)}
                    className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{evaluatingId === q.id ? 'Checking...' : 'Check Answer'}</span>
                  </button>
                  {evalRes && !evalRes.isCorrect && (
                    <button
                      type="button"
                      onClick={() => setResults((p) => { const next = { ...p }; delete next[q.id]; return next; })}
                      className="px-3 py-1.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Try Again
                    </button>
                  )}
                </div>

                {/* Immediate Feedback & "Review My Mistake" */}
                {evalRes && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`p-3.5 rounded-xl border space-y-2 ${
                      evalRes.isCorrect
                        ? 'bg-emerald-950/35 border-emerald-600/45 text-emerald-200'
                        : 'bg-red-950/35 border-red-700/50 text-red-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      {evalRes.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-400" />
                      )}
                      <span>{evalRes.feedback}</span>
                    </div>

                    {evalRes.reviewMyMistake && (
                      <div className="pt-2 border-t border-red-800/40 space-y-1.5 text-[11px]">
                        <div className="font-bold text-red-300 uppercase tracking-wider">Review My Mistake</div>
                        <div><strong>Why it missed:</strong> {evalRes.reviewMyMistake.whyWrong}</div>
                        <div><strong>Concept to fix:</strong> {evalRes.reviewMyMistake.conceptToFix}</div>
                        <div><strong>How to avoid next time:</strong> {evalRes.reviewMyMistake.howToAvoidNextTime}</div>
                        <button
                          type="button"
                          onClick={() =>
                            onAskTeacherAboutMistake?.(
                              `Explain my mistake on "${q.question}". I answered "${Array.isArray(val) ? val.join(' -> ') : val}" instead of "${q.correctAnswer}".`
                            )
                          }
                          className="mt-1 px-3 py-1 rounded-lg bg-[#2E1015] border border-[#EF3445]/60 text-white font-semibold cursor-pointer"
                        >
                          Ask AI Teacher to Explain My Mistake
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
