/**
 * RevisionNotebookStudio.jsx — Flashcards, Spaced Repetition (SM-2), Active Recall,
 * Quick Revision Planner (15m/30m/1h/Custom), Exam Prep (2M/5M/10M) & Personal Notebook
 *
 * Strictly scoped to Simple Notes.
 */

import { useState, useMemo } from 'react';
import {
  Layers,
  Shuffle,
  Bookmark,
  Clock,
  GraduationCap,
  NotebookPen,
  Plus,
  Trash2,
  Search,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Brain,
} from 'lucide-react';
import {
  reviewFlashcardApi,
  fetchRevisionPlanApi,
  saveNotebookItemApi,
  deleteNotebookItemApi,
} from './simpleNotesApi';

const SUB_TABS = [
  { id: 'flashcards', label: 'Flashcards & Spaced Rep', icon: Layers },
  { id: 'quick_rev', label: 'Quick Revision Mode', icon: Clock },
  { id: 'exam_prep', label: 'Exam Prep (2M/5M/10M)', icon: GraduationCap },
  { id: 'notebook', label: 'Personal Notebook', icon: NotebookPen },
];

export default function RevisionNotebookStudio({
  docHash,
  topics = [],
  notesMap = {},
  activeTopic,
  learningState,
  onLearningStateUpdated,
  onSelectTopicId,
}) {
  const [subTab, setSubTab] = useState('flashcards');

  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState(null);
  const [recallDraft, setRecallDraft] = useState('');
  const [showRecallRef, setShowRecallRef] = useState(false);

  // Quick Revision state
  const [revDuration, setRevDuration] = useState(30);
  const [customMinutes, setCustomMinutes] = useState(45);
  const [revisionPlan, setRevisionPlan] = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(false);

  // Personal Notebook state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [customFcFront, setCustomFcFront] = useState('');
  const [customFcBack, setCustomFcBack] = useState('');
  const [nbSearch, setNbSearch] = useState('');

  // Combine generated topic flashcards + saved spaced-repetition flashcards
  const allFlashcards = useMemo(() => {
    const map = new Map();
    Object.values(notesMap).forEach((note) => {
      (note?.flashcards || []).forEach((fc) => {
        if (fc?.front) {
          map.set(fc.id, {
            id: fc.id,
            topicId: note.topicId,
            topicTitle: note.topicTitle,
            front: fc.front,
            back: fc.back,
            example: fc.example || '',
            status: 'new',
            bookmarked: false,
          });
        }
      });
    });

    (learningState?.flashcards || []).forEach((saved) => {
      const existing = map.get(saved.id) || {};
      map.set(saved.id, { ...existing, ...saved });
    });

    const list = Array.from(map.values());
    if (shuffledOrder && shuffledOrder.length === list.length) {
      return shuffledOrder.map((idx) => list[idx]).filter(Boolean);
    }
    return list;
  }, [notesMap, learningState?.flashcards, shuffledOrder]);

  const safeCardIndex = allFlashcards.length > 0 ? cardIndex % allFlashcards.length : 0;
  const currentCard = allFlashcards[safeCardIndex] || null;

  const handleShuffle = () => {
    const indices = allFlashcards.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    setShuffledOrder(indices);
    setCardIndex(0);
    setFlipped(false);
  };

  const handleRateCard = async (rating) => {
    if (!currentCard) return;
    try {
      const res = await reviewFlashcardApi({
        docHash,
        cardId: currentCard.id,
        front: currentCard.front,
        back: currentCard.back,
        topicId: currentCard.topicId,
        topicTitle: currentCard.topicTitle,
        rating,
        bookmarked: currentCard.bookmarked,
      });
      if (res.state) onLearningStateUpdated?.(res.state);
    } catch {
      // ignore
    }
    setFlipped(false);
    if (allFlashcards.length > 1) {
      setCardIndex((prev) => (prev + 1) % allFlashcards.length);
    }
  };

  const handleToggleCardBookmark = async () => {
    if (!currentCard) return;
    try {
      const res = await reviewFlashcardApi({
        docHash,
        cardId: currentCard.id,
        front: currentCard.front,
        back: currentCard.back,
        topicId: currentCard.topicId,
        topicTitle: currentCard.topicTitle,
        bookmarked: !currentCard.bookmarked,
      });
      if (res.state) onLearningStateUpdated?.(res.state);
    } catch {
      // ignore
    }
  };

  const handleBuildRevisionPlan = async (mins) => {
    setRevDuration(mins);
    setLoadingPlan(true);
    try {
      const res = await fetchRevisionPlanApi({
        docHash,
        topics,
        notesMap,
        durationMinutes: mins,
      });
      setRevisionPlan(res);
    } catch {
      // ignore
    } finally {
      setLoadingPlan(false);
    }
  };

  const handleSavePersonalNote = async (e) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteBody.trim()) return;
    try {
      const res = await saveNotebookItemApi({
        docHash,
        type: 'note',
        item: {
          topicId: activeTopic?.topicId || '',
          topicTitle: activeTopic?.topicTitle || 'General',
          title: noteTitle.trim() || activeTopic?.topicTitle || 'Study Note',
          content: noteBody.trim(),
        },
      });
      if (res.notebook) {
        onLearningStateUpdated?.({ ...learningState, notebook: res.notebook });
      }
      setNoteTitle('');
      setNoteBody('');
    } catch {
      // ignore
    }
  };

  const handleCreatePersonalFlashcard = async (e) => {
    e.preventDefault();
    if (!customFcFront.trim() || !customFcBack.trim()) return;
    try {
      const res = await reviewFlashcardApi({
        docHash,
        cardId: `custom_fc_${Date.now()}`,
        topicId: activeTopic?.topicId || 'custom',
        topicTitle: activeTopic?.topicTitle || 'Personal Flashcard',
        front: customFcFront.trim(),
        back: customFcBack.trim(),
        rating: 'good',
      });
      if (res.state) onLearningStateUpdated?.(res.state);
      setCustomFcFront('');
      setCustomFcBack('');
    } catch {
      // ignore
    }
  };

  const handleDeleteNotebook = async (type, id) => {
    try {
      const res = await deleteNotebookItemApi(docHash, type, id);
      if (res.notebook) {
        onLearningStateUpdated?.({ ...learningState, notebook: res.notebook });
      }
    } catch {
      // ignore
    }
  };

  const activeNote = activeTopic ? notesMap[activeTopic.topicId] : null;
  const dueCount = learningState?.revisionSummary?.dueFlashcardCount || 0;
  const difficultTopics = learningState?.revisionSummary?.difficultTopics || [];
  const masteredTopics = learningState?.revisionSummary?.masteredTopics || [];
  const notebook = learningState?.notebook || { notes: [], bookmarks: [], highlights: [] };

  const filterNb = (items) =>
    (items || []).filter(
      (i) =>
        !nbSearch.trim() ||
        `${i.title} ${i.content} ${i.topicTitle}`.toLowerCase().includes(nbSearch.toLowerCase())
    );

  return (
    <div className="rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.2)] overflow-hidden shadow-lg text-xs">
      {/* Sub-tabs Header */}
      <div className="px-3 pt-2.5 bg-[#191012] border-b border-[rgba(210,170,150,0.16)] flex items-center justify-between gap-2">
        <div role="tablist" aria-label="Revision and Notebook sections" className="flex items-center gap-1 overflow-x-auto flex-nowrap">
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const selected = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setSubTab(t.id);
                  if (t.id === 'quick_rev' && !revisionPlan && topics.length > 0) {
                    handleBuildRevisionPlan(revDuration);
                  }
                }}
                className={`flex-none px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  selected
                    ? 'text-white border-b-2 border-b-[#EF3445] bg-[#241215]/70'
                    : 'text-[#B9B0A8] hover:text-white border-b-2 border-b-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${selected ? 'text-[#EF3445]' : 'text-[#B9B0A8]'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          TAB 1: FLASHCARDS, ACTIVE RECALL & SPACED REPETITION (SM-2)
         ===================================================================== */}
      {subTab === 'flashcards' && (
        <div className="p-4 sm:p-5 space-y-5">
          {/* Spaced Repetition Status Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] flex items-center justify-between">
              <span className="text-[#B9B0A8]">Due for Revision</span>
              <span className="font-mono font-bold text-[#EF3445] text-sm">{dueCount}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] flex items-center justify-between">
              <span className="text-[#B9B0A8]">Difficult Concepts</span>
              <span className="font-mono font-bold text-amber-400 text-sm">{difficultTopics.length}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] flex items-center justify-between">
              <span className="text-[#B9B0A8]">Mastered Topics</span>
              <span className="font-mono font-bold text-emerald-400 text-sm">{masteredTopics.length}</span>
            </div>
          </div>

          {/* Interactive Flashcard Deck */}
          {!currentCard ? (
            <div className="p-8 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] text-center text-[#B9B0A8]">
              Generate topic learning notes first to populate interactive flashcards, or create personal flashcards in the Personal Notebook tab.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#B9B0A8]">
                  Card {safeCardIndex + 1} of {allFlashcards.length} · {currentCard.topicTitle}
                  {currentCard.nextReviewAt && (
                    <span className="ml-2 text-emerald-400">
                      (Next review: {new Date(currentCard.nextReviewAt).toLocaleDateString()})
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="px-2.5 py-1 rounded-lg bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" /> Shuffle
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleCardBookmark}
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      currentCard.bookmarked
                        ? 'bg-[#2E1015] border-[#EF3445] text-[#EF3445]'
                        : 'bg-[#1A1113] border-[rgba(210,170,150,0.2)] text-[#B9B0A8]'
                    }`}
                    aria-label="Bookmark flashcard"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="w-full min-h-[175px] p-6 rounded-2xl bg-gradient-to-br from-[#1E1113] to-[#11090A] border border-[rgba(239,52,69,0.4)] hover:border-[#EF3445] text-center flex flex-col items-center justify-center gap-3 cursor-pointer transition-all shadow-inner"
              >
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#EF3445]">
                  {flipped ? 'Back · Answer & Explanation (Click to flip)' : 'Front · Active Recall Prompt (Click to flip)'}
                </span>
                <p className="text-sm sm:text-base font-serif text-white leading-relaxed max-w-xl">
                  {flipped ? currentCard.back : currentCard.front}
                </p>
                {flipped && currentCard.example && (
                  <p className="text-[11px] text-emerald-300 font-sans">Example: {currentCard.example}</p>
                )}
              </button>

              {/* SM-2 Spaced Repetition Rating Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRateCard('again')}
                  className="px-3.5 py-1.5 rounded-xl bg-red-950/60 hover:bg-red-900/70 border border-red-700/50 text-red-200 font-semibold cursor-pointer"
                >
                  Review Again (Soon)
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard('difficult')}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-950/60 hover:bg-amber-900/70 border border-amber-700/50 text-amber-200 font-semibold cursor-pointer"
                >
                  Mark Difficult (1d)
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard('good')}
                  className="px-3.5 py-1.5 rounded-xl bg-sky-950/60 hover:bg-sky-900/70 border border-sky-700/50 text-sky-200 font-semibold cursor-pointer"
                >
                  Good (4d)
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard('easy')}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-700/50 text-emerald-200 font-semibold cursor-pointer"
                >
                  Mark Easy (7d+)
                </button>
              </div>
            </div>
          )}

          {/* Active Recall Exercise Box */}
          {activeTopic && (
            <div className="p-4 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.18)] space-y-2.5">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Brain className="w-4 h-4 text-[#EF3445]" />
                <span>Active Recall Drill: Explain &quot;{activeTopic.topicTitle}&quot; Without Looking</span>
              </div>
              <label htmlFor="active-recall-textarea" className="sr-only">Write your recall explanation</label>
              <textarea
                id="active-recall-textarea"
                rows={3}
                value={recallDraft}
                onChange={(e) => setRecallDraft(e.target.value)}
                placeholder="Write the definition, main steps, and one example from memory..."
                className="w-full p-3 rounded-xl bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white text-xs focus:border-[#EF3445] focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowRecallRef((s) => !s)}
                  className="px-3 py-1.5 rounded-lg bg-[#2E1015] border border-[#EF3445]/50 text-white font-semibold cursor-pointer"
                >
                  {showRecallRef ? 'Hide Reference Answer' : 'Compare With Reference'}
                </button>
                {recallDraft && (
                  <button
                    type="button"
                    onClick={() => setRecallDraft('')}
                    className="text-[#B9B0A8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Clear
                  </button>
                )}
              </div>
              {showRecallRef && activeNote && (
                <div className="p-3 rounded-xl bg-[#121A15] border border-emerald-700/40 text-emerald-100 space-y-1">
                  <div><strong>Core Definition:</strong> {activeNote.pedagogy?.whatIsIt || activeNote.understandConcept}</div>
                  <div><strong>Steps:</strong> {(activeNote.pedagogy?.howItWorks || activeNote.howItWorks || []).join(' → ')}</div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2: QUICK REVISION MODE (15m / 30m / 1h / Custom)
         ===================================================================== */}
      {subTab === 'quick_rev' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#B9B0A8] font-medium mr-1">Revision Time:</span>
              {[15, 30, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleBuildRevisionPlan(m)}
                  className={`px-3 py-1.5 rounded-xl font-mono text-xs cursor-pointer border ${
                    revDuration === m
                      ? 'bg-[#3B1018] border-[#EF3445] text-white font-bold'
                      : 'bg-[#1A1113] border-[rgba(210,170,150,0.2)] text-[#B9B0A8]'
                  }`}
                >
                  {m === 60 ? '1 Hour' : `${m} min`}
                </button>
              ))}
              <div className="flex items-center gap-1 ml-1">
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(Number(e.target.value))}
                  aria-label="Custom revision minutes"
                  className="w-16 px-2 py-1.5 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleBuildRevisionPlan(customMinutes)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#241618] border border-[rgba(210,170,150,0.2)] text-white cursor-pointer"
                >
                  Custom
                </button>
              </div>
            </div>
          </div>

          {loadingPlan ? (
            <div className="py-6 text-center text-[#B9B0A8]">Building prioritized revision schedule...</div>
          ) : revisionPlan ? (
            <div className="space-y-4">
              {/* Prioritized Sequence */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-white">
                  Prioritized {revisionPlan.durationMinutes}-Minute Revision Sequence
                </div>
                {revisionPlan.sequence?.map((step) => (
                  <div
                    key={step.topicId}
                    className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#EF3445] font-bold">#{step.order}</span>
                        <button
                          type="button"
                          onClick={() => onSelectTopicId?.(step.topicId)}
                          className="font-semibold text-white hover:underline cursor-pointer text-left"
                        >
                          {step.topicTitle}
                        </button>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                            step.priorityTag.includes('High')
                              ? 'bg-red-950/60 text-red-300'
                              : 'bg-emerald-950/60 text-emerald-300'
                          }`}
                        >
                          {step.priorityTag} ({step.masteryScore}%)
                        </span>
                      </div>
                      <div className="text-[11px] text-[#B9B0A8]">{step.focusAction}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#140D0E] border border-[rgba(210,170,150,0.2)] font-mono text-[11px] text-[#F1E7D8]">
                      {step.allocatedMinutes} min
                    </span>
                  </div>
                ))}
              </div>

              {/* One-Page Cheat Sheet */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] space-y-2">
                  <div className="font-bold text-white uppercase tracking-wider text-[11px]">
                    One-Page Key Definitions
                  </div>
                  {(revisionPlan.onePageSummary?.definitions || []).length === 0 ? (
                    <div className="text-[#B9B0A8]">Generate notes for topics to populate cheat sheet definitions.</div>
                  ) : (
                    <ul className="space-y-1.5 text-[#F1E7D8]/90">
                      {revisionPlan.onePageSummary.definitions.map((d, i) => (
                        <li key={i}>
                          <strong className="text-[#EF3445]">{d.topicTitle}:</strong> {d.definition}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] space-y-2">
                  <div className="font-bold text-amber-300 uppercase tracking-wider text-[11px] flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Memory Tricks & Common Mistakes
                  </div>
                  {(revisionPlan.onePageSummary?.memoryTricks || []).map((t, i) => (
                    <div key={i} className="text-amber-100/90">
                      • <strong>{t.topicTitle}:</strong> {t.trick}
                    </div>
                  ))}
                  {(revisionPlan.onePageSummary?.commonMistakes || []).slice(0, 4).map((m, i) => (
                    <div key={i} className="text-red-200/85">
                      × <strong>{m.topicTitle}:</strong> {m.mistake}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* =====================================================================
          TAB 3: EXAM PREPARATION PACK (2M / 5M / 10M + BLOOM'S TAXONOMY)
         ===================================================================== */}
      {subTab === 'exam_prep' && (
        <div className="p-4 sm:p-5 space-y-4">
          {!activeNote?.examPrep ? (
            <div className="p-6 rounded-xl bg-[#1A1113] text-center text-[#B9B0A8]">
              Generate notes for &quot;{activeTopic?.topicTitle}&quot; to unlock 2-mark, 5-mark, and 10-mark model exam answers.
            </div>
          ) : (
            [
              { label: '2-Mark Short Definitions', badge: '2 Marks', list: activeNote.examPrep.twoMark || [] },
              { label: '5-Mark Structured Explanations', badge: '5 Marks', list: activeNote.examPrep.fiveMark || [] },
              { label: '10-Mark Comprehensive Long Answers', badge: '10 Marks', list: activeNote.examPrep.tenMark || [] },
            ].map((group) => (
              <div key={group.label} className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#2E1015] border border-[#EF3445]/60 text-[#EF3445] font-mono text-[10px]">
                    {group.badge}
                  </span>
                  <span>{group.label}</span>
                </div>
                {group.list.map((q, idx) => (
                  <details
                    key={idx}
                    open={group.badge === '2 Marks'}
                    className="rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.18)] overflow-hidden"
                  >
                    <summary className="px-4 py-3 cursor-pointer list-none flex items-center justify-between gap-2 hover:bg-[#221517]">
                      <span className="font-semibold text-white">{q.question}</span>
                      <span className="px-2 py-0.5 rounded bg-[#140D0E] border border-[rgba(210,170,150,0.2)] font-mono text-[10px] text-amber-300 shrink-0">
                        Bloom: {q.bloom || 'Understand'}
                      </span>
                    </summary>
                    <div className="px-4 pb-3.5 pt-2 border-t border-[rgba(210,170,150,0.12)] whitespace-pre-wrap text-[#F1E7D8]/90 leading-relaxed">
                      {q.answer}
                    </div>
                  </details>
                ))}
              </div>
            ))
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 4: PERSONAL NOTEBOOK & BOOKMARKS
         ===================================================================== */}
      {subTab === 'notebook' && (
        <div className="p-4 sm:p-5 space-y-5">
          {/* Add Note + Create Personal Flashcard */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <form onSubmit={handleSavePersonalNote} className="p-4 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.18)] space-y-2.5">
              <div className="font-bold text-white flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-[#EF3445]" /> Add Personal Study Note
              </div>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title..."
                aria-label="Personal note title"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white"
              />
              <textarea
                rows={3}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write your own summary, formula trick, or class takeaway..."
                aria-label="Personal note content"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#C91F32] to-[#8E1522] text-white font-semibold cursor-pointer"
              >
                Save Personal Note
              </button>
            </form>

            <form onSubmit={handleCreatePersonalFlashcard} className="p-4 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.18)] space-y-2.5">
              <div className="font-bold text-white flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-emerald-400" /> Create Personal Flashcard
              </div>
              <input
                type="text"
                value={customFcFront}
                onChange={(e) => setCustomFcFront(e.target.value)}
                placeholder="Front (Question / Term)..."
                aria-label="Flashcard front question"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white"
              />
              <textarea
                rows={3}
                value={customFcBack}
                onChange={(e) => setCustomFcBack(e.target.value)}
                placeholder="Back (Answer / Explanation)..."
                aria-label="Flashcard back answer"
                className="w-full px-3 py-2 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold cursor-pointer"
              >
                Add to Flashcard Deck
              </button>
            </form>
          </div>

          {/* Search Saved Material */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#B9B0A8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={nbSearch}
              onChange={(e) => setNbSearch(e.target.value)}
              placeholder="Search saved personal notes and bookmarks..."
              aria-label="Search personal notebook"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white"
            />
          </div>

          {/* Saved Notes & Bookmarks */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase text-[#EF3445] font-bold">
                Personal Notes ({filterNb(notebook.notes).length})
              </div>
              {filterNb(notebook.notes).length === 0 ? (
                <div className="p-4 rounded-xl bg-[#1A1113] text-[#B9B0A8]">No personal notes saved yet.</div>
              ) : (
                filterNb(notebook.notes).map((item) => (
                  <div key={item.id} className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{item.title}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteNotebook('note', item.id)}
                        className="text-[#B9B0A8] hover:text-red-400 cursor-pointer"
                        aria-label={`Delete note ${item.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[#F1E7D8]/90 whitespace-pre-wrap">{item.content}</p>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase text-amber-400 font-bold">
                Bookmarked Explanations, Examples & Diagrams ({filterNb(notebook.bookmarks).length})
              </div>
              {filterNb(notebook.bookmarks).length === 0 ? (
                <div className="p-4 rounded-xl bg-[#1A1113] text-[#B9B0A8]">Click &quot;Save to Notebook&quot; on any explanation, example, or diagram to bookmark it here.</div>
              ) : (
                filterNb(notebook.bookmarks).map((item) => (
                  <div key={item.id} className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" /> {item.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteNotebook('bookmark', item.id)}
                        className="text-[#B9B0A8] hover:text-red-400 cursor-pointer"
                        aria-label={`Remove bookmark ${item.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[#F1E7D8]/85 line-clamp-4">{item.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
