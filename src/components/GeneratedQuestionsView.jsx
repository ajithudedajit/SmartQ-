/**
 * GeneratedQuestionsView.jsx
 * SmartQ — Generated Questions Inspection & Editorial Studio
 *
 * Upgraded to match the luxury dark academic design system of Overview & Upload PDFs:
 * - Near-black background (#090808) with dark reddish surfaces (#140D0E, #100A0B, #120B0C)
 * - Refined warm ivory text (#F1E7D8, #B9B0A8) and editorial serif headers
 * - Signature crimson accents (#C91F32, #EF3445) and glowing badges
 * - Preserves 100% of inline editing, Groq AI replacement, deletion, and preview navigation
 */
import { useState } from 'react';
import {
  Edit3,
  RotateCcw,
  Trash2,
  Save,
  X,
  Loader2,
  FileText,
  ArrowRight,
  Send,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ClassroomShareModal from './classroom/ClassroomShareModal';

export default function GeneratedQuestionsView({
  paper,
  onPaperChange,
  onReplaceQuestion,
  isReplacing,
  onProceedToPreview,
  onOpenClassroom,
}) {
  const { userRole } = useAuth();
  const [editingCardId, setEditingCardId] = useState(null);
  const [editText, setEditText] = useState('');
  const [editMarks, setEditMarks] = useState(5);
  const [replacingKey, setReplacingKey] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  if (!paper || !paper.questions || paper.questions.length === 0) {
    return (
      <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-[1600px] mx-auto select-none font-sans">
        <div className="relative rounded-2xl border-2 border-dashed border-[#C91F32]/65 hover:border-[#EF3445] bg-gradient-to-b from-[#140D0E] via-[#100A0B] to-[#0D0708] p-6 sm:p-14 text-center max-w-xl mx-auto shadow-[0_12px_40px_rgba(0,0,0,0.7)] space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#2E1015] border border-[#C91F32]/70 flex items-center justify-center text-[#EF3445] shadow-[0_0_25px_rgba(201,31,50,0.4)] mx-auto">
            <FileText className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl sm:text-2xl font-bold font-serif text-white tracking-tight">
              No Questions Available
            </h3>
            <p className="text-xs sm:text-[13px] text-[#B9B0A8] max-w-md mx-auto leading-relaxed">
              Configure parameters and generate questions in the Question Generation Studio first.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Flatten questions and subquestions into a clean sequential list of items
  const questionItems = [];
  paper.questions.forEach((q) => {
    if (q.subquestions && q.subquestions.length > 0) {
      q.subquestions.forEach((sub) => {
        questionItems.push({
          id: `${q.questionNumber}-${sub.partLabel}`,
          questionNumber: q.questionNumber,
          partLabel: sub.partLabel,
          displayNumber: `Q${q.questionNumber}(${sub.partLabel})`,
          badgeText: `Q${q.questionNumber}${sub.partLabel}`,
          text: sub.text,
          marks: sub.marks || 8,
          moduleNumber: sub.moduleNumber || q.moduleNumber || 1,
          co: sub.co || 'CO1',
          po: sub.po || 'PO1',
          bloomLevel: sub.bloomLevel || 'L2',
          evidenceSnippet: sub.evidenceSnippet || '',
          sourceEvidence: sub.sourceEvidence || [],
          sourcePages: sub.sourcePages || [],
        });
      });
    } else {
      questionItems.push({
        id: `${q.questionNumber}`,
        questionNumber: q.questionNumber,
        partLabel: '',
        displayNumber: `Q${q.questionNumber}`,
        badgeText: `Q${q.questionNumber}`,
        text: q.text || `Question ${q.questionNumber}`,
        marks: q.marks || 10,
        moduleNumber: q.moduleNumber || 1,
        co: q.co || 'CO1',
        po: q.po || 'PO1',
        bloomLevel: q.bloomLevel || 'L2',
        evidenceSnippet: q.evidenceSnippet || '',
        sourceEvidence: q.sourceEvidence || [],
        sourcePages: q.sourcePages || [],
      });
    }
  });

  const totalCalculatedMarks = questionItems.reduce((acc, q) => acc + Number(q.marks || 0), 0);

  function startEdit(item) {
    setEditingCardId(item.id);
    setEditText(item.text);
    setEditMarks(item.marks);
  }

  function saveEdit(item) {
    if (!onPaperChange) return;

    const updatedQuestions = paper.questions.map((q) => {
      if (q.questionNumber === item.questionNumber) {
        if (q.subquestions && q.subquestions.length > 0) {
          const updatedSubs = q.subquestions.map((sub) => {
            if (sub.partLabel === item.partLabel) {
              return { ...sub, text: editText, marks: Number(editMarks) };
            }
            return sub;
          });
          return { ...q, subquestions: updatedSubs };
        } else {
          return { ...q, text: editText, marks: Number(editMarks) };
        }
      }
      return q;
    });

    onPaperChange({ ...paper, questions: updatedQuestions });
    setEditingCardId(null);
  }

  function deleteQuestionItem(item) {
    if (!onPaperChange) return;
    const confirmDelete = window.confirm(`Delete question ${item.displayNumber}?`);
    if (!confirmDelete) return;

    const updatedQuestions = paper.questions
      .map((q) => {
        if (q.questionNumber === item.questionNumber) {
          if (q.subquestions && q.subquestions.length > 0) {
            const filteredSubs = q.subquestions.filter((sub) => sub.partLabel !== item.partLabel);
            return filteredSubs.length > 0 ? { ...q, subquestions: filteredSubs } : null;
          }
          return null; // remove whole question
        }
        return q;
      })
      .filter(Boolean);

    onPaperChange({ ...paper, questions: updatedQuestions });
  }

  async function handleAIAIReplace(item) {
    setReplacingKey(item.id);
    try {
      if (onReplaceQuestion) {
        await onReplaceQuestion(item.questionNumber, item.partLabel);
      }
    } finally {
      setReplacingKey(null);
    }
  }

  return (
    <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-[1600px] mx-auto space-y-5 sm:space-y-6 select-none font-sans">
      {/* 1. Header Banner & Action Deck */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#170D0E] via-[#120B0C] to-[#0D0708] border border-[rgba(210,170,150,0.18)] p-4 sm:p-7 shadow-[0_12px_36px_rgba(0,0,0,0.65)] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        {/* Ambient red radial lighting */}
        <div className="absolute top-0 right-0 w-80 h-40 bg-[#C91F32]/10 blur-[60px] pointer-events-none rounded-full" />

        <div className="relative z-10 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#B9B0A8]">
            <span className="w-2 h-2 rounded-full bg-[#EF3445] shadow-[0_0_8px_#EF3445]" />
            <span className="text-[#F1E7D8] font-semibold">
              {paper?.subjectCode || paper?.detectedSubjectCode || 'Examination Paper'}
            </span>
            {paper?.subjectName && (
              <>
                <span className="text-[#B9B0A8]/40">·</span>
                <span className="text-[#B9B0A8] truncate">{paper.subjectName}</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
            Review <span className="text-[#EF3445]">Questions</span> Studio
          </h1>
          <p className="text-xs sm:text-[13px] text-[#B9B0A8] max-w-xl font-sans leading-relaxed">
            Inspect, edit, regenerate with AI, and review modular questions aligned with Bloom's Taxonomy.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-[#1A1112] border border-[rgba(210,170,150,0.18)] text-xs font-mono text-[#B9B0A8] shadow-inner">
            Total Subparts: <strong className="text-white">{questionItems.length}</strong> ·{' '}
            <strong className="text-white">{totalCalculatedMarks}</strong> Marks
          </div>

          {userRole === 'teacher' && (
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-[#0D2418] hover:bg-[#123322] border border-[rgba(25,185,120,0.45)] text-[#19B978] text-xs font-semibold cursor-pointer flex items-center gap-2 transition-colors"
              title="Send generated question paper to students"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send to Students</span>
            </button>
          )}

          {onProceedToPreview && (
            <button
              type="button"
              onClick={onProceedToPreview}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C91F32] via-[#B21B2B] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_20px_rgba(201,31,50,0.5),inset_0_1px_1px_rgba(255,255,255,0.25)] text-white text-xs font-semibold cursor-pointer flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.99]"
            >
              <span>Paper Preview</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[2.2]" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Questions Card List */}
      <div className="space-y-4">
        {questionItems.map((item, idx) => {
          const isQ1 = idx === 0 || item.partLabel === 'a';
          const isEditing = editingCardId === item.id;
          const isItemReplacing = replacingKey === item.id;

          return (
            <div
              key={item.id}
              className="rounded-2xl bg-gradient-to-b from-[#140D0E] via-[#100A0B] to-[#0D0708] border border-[rgba(210,170,150,0.18)] hover:border-[rgba(239,52,69,0.4)] p-5 sm:p-6 transition-all shadow-[0_8px_30px_rgba(0,0,0,0.5)] hover:shadow-[0_12px_36px_rgba(0,0,0,0.7),0_0_20px_rgba(201,31,50,0.15)] flex flex-col md:flex-row items-start md:items-center justify-between gap-5"
            >
              {/* Left Indicator & Content */}
              <div className="flex items-start gap-4 flex-1 min-w-0 w-full">
                {/* Question Badge: Crimson Red Accent */}
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 select-none font-mono ${
                    isQ1
                      ? 'bg-gradient-to-r from-[#C91F32] to-[#8E1522] text-white border border-[rgba(239,52,69,0.8)] shadow-[0_0_16px_rgba(201,31,50,0.5)]'
                      : 'bg-[#1A1112] text-[#F1E7D8] border border-[rgba(210,170,150,0.2)] shadow-inner'
                  }`}
                >
                  {item.badgeText}
                </div>

                {/* Text and Metadata */}
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <div className="space-y-3">
                      <textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="w-full p-3.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.24)] text-[#F1E7D8] text-xs sm:text-sm font-sans leading-relaxed outline-none focus:border-[#EF3445] focus:shadow-[0_0_14px_rgba(239,52,69,0.3)] resize-y"
                        rows={3}
                      />
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 text-xs text-[#B9B0A8]">
                          <span>Marks:</span>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={editMarks}
                            onChange={(e) => setEditMarks(Number(e.target.value))}
                            className="w-16 bg-[#1A1113] border border-[rgba(210,170,150,0.24)] rounded-lg px-2.5 py-1.5 text-xs text-[#F1E7D8] font-mono text-center outline-none focus:border-[#EF3445]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => saveEdit(item)}
                          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] border border-[rgba(239,52,69,0.85)] text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_2px_12px_rgba(201,31,50,0.4)] cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Save Changes</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCardId(null)}
                          className="p-1.5 rounded-xl bg-[#1A1112] hover:bg-[#201416] border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm sm:text-[14.5px] font-medium text-[#F1E7D8] leading-relaxed font-sans">
                        {item.text}
                      </p>

                      {/* Metadata Badges: Module, CO, PO, Bloom's */}
                      <div className="flex flex-wrap items-center gap-2 mt-3 text-[11px] font-mono">
                        <span className="px-2.5 py-0.5 rounded-md bg-[#1A1112] text-[#B9B0A8] border border-[rgba(210,170,150,0.18)]">
                          Module {item.moduleNumber}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md bg-[#121A15] text-[#10B981] border border-[#10B981]/30 font-semibold">
                          {item.co}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md bg-[#1A1112] text-[#B9B0A8] border border-[rgba(210,170,150,0.18)]">
                          {item.po}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md bg-[#2E1015] text-[#EF3445] border border-[#C91F32]/50 font-bold">
                          Bloom {item.bloomLevel}
                        </span>
                      </div>
                      {(item.evidenceSnippet || item.sourceEvidence.length > 0) && (
                        <details className="mt-3 text-xs text-[#B9B0A8]">
                          <summary className="cursor-pointer text-[#F1E7D8]">View supporting passage</summary>
                          {(item.sourceEvidence.length ? item.sourceEvidence : [{ excerpt: item.evidenceSnippet, pageNumbers: item.sourcePages }]).map((source, index) => (
                            <figure key={source.sectionId || index} className="mt-2 border-l-2 border-[#EF3445] pl-3">
                              <figcaption className="font-semibold">
                                {source.topic || 'Source notes'}
                                {source.pageNumbers?.length > 0 && ' | Page ' + source.pageNumbers.join(', ')}
                              </figcaption>
                              <blockquote className="mt-1 whitespace-pre-wrap">{source.excerpt || item.evidenceSnippet}</blockquote>
                            </figure>
                          ))}
                        </details>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Right Side Action Controls */}
              <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center">
                {/* Marks Badge */}
                <div className="px-3.5 py-1.5 rounded-xl bg-[#2E1015] border border-[#C91F32]/60 text-xs font-bold font-mono text-[#EF3445] shadow-xs">
                  {item.marks} M
                </div>

                {/* Edit Button */}
                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  className="px-3 py-1.5 rounded-xl bg-[#1A1112] hover:bg-[#201416] border border-[rgba(210,170,150,0.18)] text-xs text-[#F1E7D8] hover:text-white flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Edit question text and marks"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#B9B0A8]" />
                  <span className="hidden sm:inline">Edit</span>
                </button>

                {/* AI Regenerate Question */}
                <button
                  type="button"
                  onClick={() => handleAIAIReplace(item)}
                  disabled={isReplacing}
                  className="p-2 rounded-xl bg-[#1A1112] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.18)] hover:border-[#EF3445]/50 text-[#B9B0A8] hover:text-[#EF3445] transition-all cursor-pointer disabled:opacity-40 shadow-xs"
                  title="Regenerate question using Groq AI"
                >
                  {isItemReplacing ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#EF3445]" />
                  ) : (
                    <RotateCcw className="w-4 h-4" />
                  )}
                </button>

                {/* Delete Question */}
                <button
                  type="button"
                  onClick={() => deleteQuestionItem(item)}
                  className="p-2 rounded-xl bg-[#1A1112] hover:bg-red-950/40 border border-[rgba(210,170,150,0.18)] hover:border-red-800/60 text-[#B9B0A8] hover:text-red-400 transition-all cursor-pointer shadow-xs"
                  title="Delete this question"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ClassroomShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        mode="paper"
        paper={paper}
        subjectCode={paper?.subjectCode || paper?.detectedSubjectCode || 'BCS502'}
        subjectName={paper?.subjectName || paper?.detectedSubjectName || 'Computer Networks'}
        onOpenClassroom={onOpenClassroom}
      />
    </div>
  );
}
