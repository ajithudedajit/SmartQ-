/**
 * ExplanationWorkspace.jsx — Multi-Level Explanations, Pedagogical Studio, Examples,
 * Confusion Comparator, Memory Aids & Multimodal Text-to-Speech (TTS)
 *
 * Strictly scoped to Simple Notes. Matches SmartQ's dark crimson/ivory theme.
 */

import { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Lightbulb,
  Cpu,
  Code2,
  GraduationCap,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  HelpCircle,
  Link2,
  Bookmark,
  Volume2,
  Pause,
  Play,
  Square,
  GitCompare,
  Brain,
  CheckCircle2,
  FileText,
} from 'lucide-react';

const LEVEL_TABS = [
  { id: 'level1Simple', label: 'Explain Simply', short: 'L1 Simple', icon: Lightbulb },
  { id: 'level2Intuition', label: 'Build Intuition', short: 'L2 Intuition', icon: Brain },
  { id: 'level3Deep', label: 'Understand Deeply', short: 'L3 Deep Tech', icon: Cpu },
  { id: 'level4EngineeringExample', label: 'Engineering Example', short: 'L4 Example', icon: Code2 },
  { id: 'level5ExamAnswer', label: 'Exam Answer', short: 'L5 Exam', icon: GraduationCap },
];

export default function ExplanationWorkspace({
  topic,
  note,
  onRegenerateComponent,
  regeneratingAction,
  onBookmarkItem,
  onJumpToTopicByName,
}) {
  const [activeLevel, setActiveLevel] = useState('level1Simple');
  const [ttsState, setTtsState] = useState('idle'); // 'idle' | 'playing' | 'paused'
  const [ttsRate, setTtsRate] = useState(1.0);
  const [ttsSection, setTtsSection] = useState('');
  const [bookmarkToast, setBookmarkToast] = useState('');
  const utteranceRef = useRef(null);

  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Cleanup speech on unmount or topic change
  useEffect(() => {
    return () => {
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [topic?.topicId, ttsSupported]);

  const stopSpeech = () => {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    setTtsState('idle');
    setTtsSection('');
  };

  const speakText = (text, sectionLabel = 'Current Section') => {
    if (!ttsSupported || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = ttsRate;
    utter.onend = () => {
      setTtsState('idle');
      setTtsSection('');
    };
    utter.onerror = () => {
      setTtsState('idle');
      setTtsSection('');
    };
    utteranceRef.current = utter;
    setTtsSection(sectionLabel);
    setTtsState('playing');
    window.speechSynthesis.speak(utter);
  };

  const togglePauseResume = () => {
    if (!ttsSupported) return;
    if (ttsState === 'playing') {
      window.speechSynthesis.pause();
      setTtsState('paused');
    } else if (ttsState === 'paused') {
      window.speechSynthesis.resume();
      setTtsState('playing');
    }
  };

  const triggerBookmark = (category, title, content) => {
    if (typeof onBookmarkItem === 'function') {
      onBookmarkItem({
        topicId: topic?.topicId,
        topicTitle: topic?.topicTitle,
        category,
        title,
        content,
      });
      setBookmarkToast(`Saved "${title}" to Personal Notebook`);
      setTimeout(() => setBookmarkToast(''), 2500);
    }
  };

  if (!note) return null;

  const explanations = note.explanations || {};
  const pedagogy = note.pedagogy || {};
  const engEx = explanations.level4EngineeringExample || {};
  const examAns = explanations.level5ExamAnswer || {};
  const examples = Array.isArray(note.examples) ? note.examples : [];
  const confusion = note.confusionComparison;
  const memoryAids = note.memoryAids || {};
  const sourceRefs = Array.isArray(note.sourceReferences) ? note.sourceReferences : [];

  const getActiveLevelReadableText = () => {
    if (activeLevel === 'level1Simple') return explanations.level1Simple || note.understandConcept || '';
    if (activeLevel === 'level2Intuition') return explanations.level2Intuition || pedagogy.whyWeNeedIt || '';
    if (activeLevel === 'level3Deep') return explanations.level3Deep || (note.howItWorks || []).join(' ');
    if (activeLevel === 'level4EngineeringExample') {
      return `${engEx.title || ''}. Input: ${engEx.input || ''}. Process: ${engEx.process || ''}. Output: ${engEx.output || ''}. ${engEx.explanation || ''}`;
    }
    return `${examAns.definition || ''}. ${(examAns.keyPoints || []).join('. ')}. ${examAns.conclusion || ''}`;
  };

  const handleTabKeyDown = (e, idx) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveLevel(LEVEL_TABS[(idx + 1) % LEVEL_TABS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveLevel(LEVEL_TABS[(idx - 1 + LEVEL_TABS.length) % LEVEL_TABS.length].id);
    }
  };

  return (
    <div className="space-y-5 text-sm font-sans text-[#F1E7D8]">
      {/* Bookmark Toast */}
      {bookmarkToast && (
        <div
          role="status"
          aria-live="polite"
          className="px-3.5 py-2 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{bookmarkToast}</span>
        </div>
      )}

      {/* Learning Objectives & Prerequisites Strip */}
      {(note.learningObjectives?.length > 0 || note.prerequisites?.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {note.learningObjectives?.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#1A1113]/90 border border-[rgba(210,170,150,0.16)] space-y-1.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#EF3445] font-bold">
                Learning Objectives
              </div>
              <ul className="space-y-1 text-xs text-[#F1E7D8]/90">
                {note.learningObjectives.map((obj, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-[#EF3445] font-bold">•</span>
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {note.prerequisites?.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#1A1113]/90 border border-[rgba(210,170,150,0.16)] space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                Prerequisites & Connected Concepts
              </div>
              <div className="flex flex-wrap gap-1.5">
                {note.prerequisites.map((pre, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onJumpToTopicByName?.(pre)}
                    className="px-2.5 py-1 rounded-lg bg-[#241618] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.2)] text-[11px] text-[#F1E7D8] cursor-pointer transition-colors"
                  >
                    {pre}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MULTI-LEVEL EXPLANATION ENGINE (Levels 1–5) + MULTIMODAL TTS BAR
         ===================================================================== */}
      <div className="rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.2)] overflow-hidden shadow-lg">
        {/* Single-Row Scrollable Accessible Tablist */}
        <div className="flex items-center justify-between gap-2 px-3 pt-2.5 bg-[#191012] border-b border-[rgba(210,170,150,0.16)]">
          <div
            role="tablist"
            aria-label="Explanation depth levels"
            className="flex items-center gap-1 overflow-x-auto flex-nowrap pb-0.5 scrollbar-none"
          >
            {LEVEL_TABS.map((tab, idx) => {
              const Icon = tab.icon;
              const isSelected = activeLevel === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`exp-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  onClick={() => {
                    stopSpeech();
                    setActiveLevel(tab.id);
                  }}
                  className={`relative flex-none px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#EF3445] ${
                    isSelected
                      ? 'text-white border-b-2 border-b-[#EF3445] bg-[#241215]/70'
                      : 'text-[#B9B0A8] hover:text-white border-b-2 border-b-transparent'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-[#EF3445]' : 'text-[#B9B0A8]'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Multimodal Text-to-Speech Controls */}
          {ttsSupported && (
            <div className="flex items-center gap-1.5 shrink-0 pb-1.5">
              {ttsState === 'idle' ? (
                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      getActiveLevelReadableText(),
                      LEVEL_TABS.find((t) => t.id === activeLevel)?.label || 'Explanation'
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#241618] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.2)] text-[11px] text-[#F1E7D8] inline-flex items-center gap-1 cursor-pointer"
                  aria-label="Read this explanation aloud"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#EF3445]" />
                  <span className="hidden sm:inline">Listen</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={togglePauseResume}
                    className="px-2 py-1 rounded-lg bg-[#2E1015] border border-[#EF3445]/60 text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
                    aria-label={ttsState === 'playing' ? 'Pause audio' : 'Resume audio'}
                  >
                    {ttsState === 'playing' ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{ttsState === 'playing' ? 'Pause' : 'Resume'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopSpeech}
                    className="p-1.5 rounded-lg bg-[#241618] border border-[rgba(210,170,150,0.2)] text-[#B9B0A8] hover:text-white cursor-pointer"
                    aria-label="Stop reading aloud"
                  >
                    <Square className="w-3 h-3" />
                  </button>
                </>
              )}
              <select
                aria-label="Reading speed"
                value={ttsRate}
                onChange={(e) => setTtsRate(Number(e.target.value))}
                className="bg-[#1A1112] border border-[rgba(210,170,150,0.18)] rounded-lg px-1.5 py-1 text-[10px] font-mono text-[#B9B0A8] cursor-pointer"
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
              </select>
            </div>
          )}
        </div>

        {/* Active Level Panel */}
        <div
          role="tabpanel"
          aria-labelledby={`exp-tab-${activeLevel}`}
          className="p-5 space-y-4"
        >
          {ttsState !== 'idle' && (
            <div className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 animate-pulse" />
              <span>
                {ttsState === 'playing' ? 'Reading aloud:' : 'Paused:'} {ttsSection} ({ttsRate}x)
              </span>
            </div>
          )}

          {activeLevel === 'level1Simple' && (
            <div className="space-y-3">
              <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                Level 1 · Explain Simply (First-Time Learner Friendly)
              </div>
              <p className="text-sm sm:text-[15px] text-[#F1E7D8] leading-relaxed font-serif">
                {explanations.level1Simple || note.understandConcept}
              </p>
            </div>
          )}

          {activeLevel === 'level2Intuition' && (
            <div className="space-y-3">
              <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                Level 2 · Build Intuition (Why It Exists & What Breaks Without It)
              </div>
              <p className="text-sm sm:text-[15px] text-[#F1E7D8] leading-relaxed">
                {explanations.level2Intuition || pedagogy.whyWeNeedIt}
              </p>
            </div>
          )}

          {activeLevel === 'level3Deep' && (
            <div className="space-y-3">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#EF3445] font-bold">
                Level 3 · Deep Technical Understanding (Internal Mechanism & Trade-offs)
              </div>
              <p className="text-sm text-[#F1E7D8]/95 leading-relaxed">
                {explanations.level3Deep || (note.howItWorks || []).join(' ')}
              </p>
            </div>
          )}

          {activeLevel === 'level4EngineeringExample' && (
            <div className="space-y-3.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400 font-bold">
                Level 4 · Engineering Example — {engEx.title || topic?.topicTitle}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)]">
                  <div className="font-mono text-[10px] uppercase text-[#EF3445] font-bold mb-1">Input</div>
                  <div className="text-[#F1E7D8] leading-relaxed">{engEx.input || 'System input state'}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)]">
                  <div className="font-mono text-[10px] uppercase text-amber-400 font-bold mb-1">Process</div>
                  <div className="text-[#F1E7D8] leading-relaxed">{engEx.process || 'Step-by-step execution'}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)]">
                  <div className="font-mono text-[10px] uppercase text-emerald-400 font-bold mb-1">Output</div>
                  <div className="text-[#F1E7D8] leading-relaxed">{engEx.output || 'Verified result'}</div>
                </div>
              </div>
              {engEx.explanation && (
                <p className="text-xs sm:text-[13px] text-[#B9B0A8] leading-relaxed">{engEx.explanation}</p>
              )}
              {engEx.codeSnippet?.code && (
                <div className="rounded-xl bg-[#0A0708] border border-[rgba(210,170,150,0.2)] overflow-hidden">
                  <div className="px-3 py-1.5 bg-[#1A1113] border-b border-[rgba(210,170,150,0.15)] flex items-center justify-between text-[11px] font-mono text-[#B9B0A8]">
                    <span>Implementation ({engEx.codeSnippet.language || 'code'})</span>
                    {engEx.codeSnippet.output && <span className="text-emerald-400">Output included</span>}
                  </div>
                  <pre className="p-3.5 text-xs font-mono text-[#F1E7D8] overflow-x-auto leading-relaxed">
                    <code>{engEx.codeSnippet.code}</code>
                  </pre>
                  {engEx.codeSnippet.output && (
                    <div className="px-3.5 py-2 bg-[#111914] border-t border-emerald-900/40 text-xs font-mono text-emerald-300">
                      Output: {engEx.codeSnippet.output}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeLevel === 'level5ExamAnswer' && (
            <div className="space-y-3.5 text-xs sm:text-[13px]">
              <div className="text-[11px] font-mono uppercase tracking-wider text-purple-300 font-bold">
                Level 5 · University Exam-Ready Structured Answer
              </div>
              <div className="p-3.5 rounded-xl bg-[#1A1113] border-l-4 border-l-[#EF3445] border border-[rgba(210,170,150,0.16)]">
                <strong className="text-white">Definition:</strong> {examAns.definition || note.understandConcept}
              </div>
              {examAns.keyPoints?.length > 0 && (
                <div>
                  <div className="font-bold text-white mb-1.5">Key Points for Full Marks:</div>
                  <ol className="space-y-1.5 list-decimal list-inside text-[#F1E7D8]/90">
                    {examAns.keyPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ol>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {examAns.advantages?.length > 0 && (
                  <div className="p-3 rounded-xl bg-[#111A14] border border-emerald-800/40 space-y-1">
                    <div className="font-bold text-emerald-400 text-[11px] uppercase">Advantages</div>
                    <ul className="space-y-1 text-xs text-emerald-100/90">
                      {examAns.advantages.map((a, i) => <li key={i}>+ {a}</li>)}
                    </ul>
                  </div>
                )}
                {examAns.limitations?.length > 0 && (
                  <div className="p-3 rounded-xl bg-[#1D1113] border border-red-900/40 space-y-1">
                    <div className="font-bold text-red-400 text-[11px] uppercase">Limitations</div>
                    <ul className="space-y-1 text-xs text-red-100/90">
                      {examAns.limitations.map((l, i) => <li key={i}>− {l}</li>)}
                    </ul>
                  </div>
                )}
              </div>
              {examAns.conclusion && (
                <p className="text-xs italic text-[#B9B0A8]">
                  <strong className="text-white not-italic">Conclusion:</strong> {examAns.conclusion}
                </p>
              )}
            </div>
          )}

          {/* Targeted Regeneration & Bookmark Action Strip */}
          <div className="pt-3 border-t border-[rgba(210,170,150,0.14)] flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={Boolean(regeneratingAction)}
              onClick={() => onRegenerateComponent?.('simpler')}
              className="px-3 py-1.5 rounded-xl bg-[#1F1416] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.2)] text-[11px] text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 text-emerald-400 ${regeneratingAction === 'simpler' ? 'animate-spin' : ''}`} />
              <span>Explain This More Simply</span>
            </button>
            <button
              type="button"
              disabled={Boolean(regeneratingAction)}
              onClick={() => onRegenerateComponent?.('deeper')}
              className="px-3 py-1.5 rounded-xl bg-[#1F1416] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.2)] text-[11px] text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 text-[#EF3445] ${regeneratingAction === 'deeper' ? 'animate-spin' : ''}`} />
              <span>Explain This More Deeply</span>
            </button>
            <button
              type="button"
              disabled={Boolean(regeneratingAction)}
              onClick={() => onRegenerateComponent?.('analogy')}
              className="px-3 py-1.5 rounded-xl bg-[#1F1416] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.2)] text-[11px] text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className={`w-3 h-3 text-amber-400 ${regeneratingAction === 'analogy' ? 'animate-spin' : ''}`} />
              <span>New Analogy</span>
            </button>
            <button
              type="button"
              disabled={Boolean(regeneratingAction)}
              onClick={() => onRegenerateComponent?.('example')}
              className="px-3 py-1.5 rounded-xl bg-[#1F1416] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.2)] text-[11px] text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Code2 className={`w-3 h-3 text-sky-400 ${regeneratingAction === 'example' ? 'animate-spin' : ''}`} />
              <span>Another Example</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerBookmark(
                  'explanation',
                  `${topic?.topicTitle} (${LEVEL_TABS.find((t) => t.id === activeLevel)?.short})`,
                  getActiveLevelReadableText()
                )
              }
              className="ml-auto px-3 py-1.5 rounded-xl bg-[#1A1112] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-[11px] text-[#F1E7D8] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bookmark className="w-3 h-3 text-[#EF3445]" />
              <span>Save to Notebook</span>
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          PEDAGOGICAL TEACHING DECK (How It Works, Analogy, Misconceptions, What If)
         ===================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* How It Works */}
        <div className="p-4 rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.18)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#EF3445]" />
              How Does It Work?
            </span>
            {ttsSupported && (
              <button
                type="button"
                onClick={() => speakText((pedagogy.howItWorks || note.howItWorks || []).join('. '), 'How It Works')}
                className="text-[10px] font-mono text-[#B9B0A8] hover:text-white cursor-pointer inline-flex items-center gap-1"
              >
                <Volume2 className="w-3 h-3" /> Read
              </button>
            )}
          </div>
          <ol className="space-y-2 text-xs text-[#F1E7D8]/90">
            {(pedagogy.howItWorks || note.howItWorks || []).map((step, i) => (
              <li key={i} className="p-2.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.14)] flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#C91F32] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Real-World Analogy & Application */}
        <div className="space-y-3">
          {pedagogy.realWorldAnalogy && (
            <div className="p-4 rounded-2xl bg-[#121915] border border-emerald-700/35 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  Real-World Analogy · {pedagogy.realWorldAnalogy.title}
                </span>
              </div>
              <p className="text-xs text-emerald-100/90 leading-relaxed">
                {pedagogy.realWorldAnalogy.explanation}
              </p>
            </div>
          )}

          {(pedagogy.realWorldApplication || note.realWorldApplication) && (
            <div className="p-4 rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.18)] space-y-1.5">
              <div className="text-xs font-bold text-sky-400 uppercase tracking-wider">
                Real-World Engineering Application
              </div>
              <p className="text-xs text-[#F1E7D8]/90 leading-relaxed">
                {pedagogy.realWorldApplication || note.realWorldApplication}
              </p>
            </div>
          )}

          {/* What If Scenarios */}
          {pedagogy.whatIfScenarios?.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#171210] border border-amber-700/35 space-y-1.5">
              <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" />
                What If? (Condition Analysis)
              </div>
              {pedagogy.whatIfScenarios.map((sc, i) => (
                <div key={i} className="text-xs text-[#F1E7D8]/90 leading-relaxed">
                  <strong className="text-amber-200">{sc.condition}</strong> — {sc.outcome}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          INTERACTIVE EXAMPLES & EXPANDABLE ACCORDIONS (<details>)
         ===================================================================== */}
      {examples.length > 0 && (
        <div className="p-4 rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.18)] space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-white">
            Multi-Perspective Examples (Simple · Engineering · Edge Cases)
          </div>
          <div className="space-y-2">
            {examples.map((ex, idx) => (
              <details
                key={idx}
                open={idx === 0}
                className="group rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] overflow-hidden"
              >
                <summary className="px-3.5 py-2.5 text-xs font-semibold text-white cursor-pointer flex items-center justify-between list-none hover:bg-[#221517]">
                  <span className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#2E1015] border border-[#C91F32]/50 text-[#EF3445] font-mono text-[10px]">
                      {ex.type || 'Example'}
                    </span>
                    <span>{ex.title}</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#B9B0A8] group-open:rotate-180 transition-transform">▼</span>
                </summary>
                <div className="px-3.5 pb-3 pt-1 text-xs text-[#F1E7D8]/90 leading-relaxed border-t border-[rgba(210,170,150,0.1)] flex items-start justify-between gap-3">
                  <p>{ex.content}</p>
                  <button
                    type="button"
                    onClick={() => triggerBookmark('example', `${topic?.topicTitle}: ${ex.title}`, ex.content)}
                    className="shrink-0 p-1.5 rounded-lg bg-[#140D0E] hover:bg-[#2E1015] text-[#B9B0A8] hover:text-white cursor-pointer"
                    aria-label={`Bookmark ${ex.title}`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                </div>
              </details>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          CONFUSION & MISCONCEPTION COMPARATOR
         ===================================================================== */}
      {confusion && confusion.conceptA && confusion.conceptB && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#140D0E] border border-[#C91F32]/40 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-[#EF3445]" />
              <span>Commonly Confused: {confusion.conceptA} vs {confusion.conceptB}</span>
            </div>
            {confusion.memoryTrick && (
              <span className="text-[11px] px-2.5 py-1 rounded-lg bg-amber-950/50 border border-amber-600/40 text-amber-200">
                Memory Trick: {confusion.memoryTrick}
              </span>
            )}
          </div>

          {Array.isArray(confusion.keyDifferences) && confusion.keyDifferences.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <caption className="sr-only">
                  Comparison between {confusion.conceptA} and {confusion.conceptB}
                </caption>
                <thead>
                  <tr className="border-b border-[rgba(210,170,150,0.2)] text-[#EF3445] font-mono text-[11px]">
                    <th scope="col" className="py-2 px-3">Aspect</th>
                    <th scope="col" className="py-2 px-3">{confusion.conceptA}</th>
                    <th scope="col" className="py-2 px-3">{confusion.conceptB}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(210,170,150,0.12)]">
                  {confusion.keyDifferences.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#1A1113]/60">
                      <th scope="row" className="py-2 px-3 font-semibold text-white">{row.aspect}</th>
                      <td className="py-2 px-3 text-[#F1E7D8]/90">{row.conceptA}</td>
                      <td className="py-2 px-3 text-[#F1E7D8]/90">{row.conceptB}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {confusion.commonMisconception && (
            <div className="p-3 rounded-xl bg-red-950/30 border border-red-800/40 text-xs text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <strong>Common Misconception:</strong> {confusion.commonMisconception}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          COMMON MISCONCEPTIONS, REMEMBER THIS & MEMORY AIDS
         ===================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-[#1A1113] border border-[rgba(210,170,150,0.18)] space-y-2.5">
          <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#EF3445]" />
            Remember This · Important for Exams
          </div>
          <ul className="space-y-1.5 text-xs text-[#F1E7D8]/90">
            {(pedagogy.rememberThis || note.rememberThis || []).map((pt, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EF3445] shrink-0 mt-1.5" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
          {memoryAids.mnemonic && (
            <div className="p-2.5 rounded-xl bg-[#241618] border border-amber-600/35 text-xs text-amber-200">
              <strong>Mnemonic:</strong> {memoryAids.mnemonic}
            </div>
          )}
          {memoryAids.examKeywords?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {memoryAids.examKeywords.map((kw, i) => (
                <span key={i} className="px-2 py-0.5 rounded bg-[#140D0E] border border-[rgba(210,170,150,0.2)] text-[10px] font-mono text-[#F1E7D8]">
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-[#1A1113] border border-[rgba(210,170,150,0.18)] space-y-2.5">
          <div className="text-xs font-bold text-red-300 uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
            Watch Out · Common Mistakes & Formulas
          </div>
          <ul className="space-y-1.5 text-xs text-red-100/85">
            {(pedagogy.commonMisconceptions || []).map((m, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-red-400 font-bold">×</span>
                <span>{m}</span>
              </li>
            ))}
          </ul>
          {memoryAids.formulas?.length > 0 && (
            <div className="pt-2 border-t border-[rgba(210,170,150,0.14)] space-y-1">
              <div className="text-[10px] font-mono uppercase text-amber-400">Extracted Formulas / Complexity</div>
              <div className="flex flex-wrap gap-1.5">
                {memoryAids.formulas.map((f, i) => (
                  <code key={i} className="px-2 py-1 rounded bg-[#0B0708] border border-amber-700/40 text-[11px] font-mono text-amber-200">
                    {f}
                  </code>
                ))}
              </div>
            </div>
          )}
          {pedagogy.connectIt?.length > 0 && (
            <div className="pt-2 border-t border-[rgba(210,170,150,0.14)] flex flex-wrap items-center gap-1.5">
              <Link2 className="w-3 h-3 text-[#B9B0A8]" />
              {pedagogy.connectIt.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onJumpToTopicByName?.(c)}
                  className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#140D0E] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.2)] text-[#B9B0A8] hover:text-white cursor-pointer"
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Source Grounding Attribution Footer (Never Invented) */}
      {sourceRefs.length > 0 && (
        <div className="p-3 rounded-xl bg-[#100A0B] border border-[rgba(210,170,150,0.14)] text-[11px] text-[#B9B0A8] flex flex-wrap items-center gap-2">
          <FileText className="w-3.5 h-3.5 text-[#EF3445] shrink-0" />
          <strong className="text-[#F1E7D8]">Source Reference:</strong>
          <span>
            {sourceRefs[0].documentTitle} · {sourceRefs[0].module} · Page(s) [{(sourceRefs[0].pages || [1]).join(', ')}]
          </span>
        </div>
      )}
    </div>
  );
}
