/**
 * AITeacherPanel.jsx — Contextual AI Professor Assistant inside Simple Notes
 *
 * Strictly contextual to the student's uploaded PDF, active topic, explanation,
 * diagram, simulation, and recent quiz mistakes. Supports Direct / Guided / Exam modes,
 * all 11 quick actions, browser Voice Questions, and Diagram Image Question attachment.
 */

import { useState, useRef, useEffect } from 'react';
import {
  Bot,
  Send,
  Mic,
  MicOff,
  ImagePlus,
  X,
  Sparkles,
  Volume2,
  GraduationCap,
  Compass,
  Zap,
} from 'lucide-react';
import { askAITeacherApi } from './simpleNotesApi';

const QUICK_ACTIONS = [
  'Explain Simply',
  'Give an Analogy',
  'Give Another Example',
  'Explain Step by Step',
  'Explain This Diagram',
  'Why Does This Happen?',
  'Compare Concepts',
  'Give a Practical Example',
  'Ask Me a Question',
  'Give an Exam Answer',
  'Explain My Mistake',
];

const TEACHER_MODES = [
  { id: 'direct', label: 'Direct Mode', icon: Zap, desc: 'Clear direct explanation' },
  { id: 'guided', label: 'Guided Mode', icon: Compass, desc: 'Hints & Socratic discovery' },
  { id: 'exam', label: 'Exam Mode', icon: GraduationCap, desc: 'Structured exam-ready answers' },
];

export default function AITeacherPanel({
  topic,
  note,
  documentTitle,
  subjectName,
  recentMistakes = [],
  pendingPrompt = '',
  onClearPendingPrompt,
}) {
  const [mode, setMode] = useState('direct');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [attachedDiagram, setAttachedDiagram] = useState(null); // { name, previewUrl, note }
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);

  const SpeechRecognitionAPI =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition || null
      : null;

  // Reset welcome context when switching topic
  useEffect(() => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: `Hello! I'm your SmartQ AI Professor for **${topic?.topicTitle || 'this chapter'}** (${subjectName}). Switch between Direct, Guided, or Exam mode above, click any quick action, or ask your own question!`,
        followUpQuestions: [
          `Explain ${topic?.topicTitle || 'this topic'} with a simple analogy`,
          `What is the most common exam mistake here?`,
        ],
      },
    ]);
  }, [topic?.topicId, topic?.topicTitle, subjectName]);

  // If KnowledgeCheckStudio sent a "Explain My Mistake" prompt, fire it automatically
  useEffect(() => {
    if (pendingPrompt) {
      sendQuestion(pendingPrompt, 'Explain My Mistake');
      onClearPendingPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  const sendQuestion = async (questionText, quickAction = '') => {
    const text = (questionText || input || quickAction).trim();
    if (!text || loading) return;

    const userMsg = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
      diagramPreview: attachedDiagram?.previewUrl || null,
      diagramName: attachedDiagram?.name || null,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await askAITeacherApi({
        question: text,
        mode,
        quickAction,
        context: {
          documentTitle,
          subjectName,
          moduleNumber: topic?.moduleNumber || 1,
          topicTitle: topic?.topicTitle || 'Current Topic',
          activeExplanation:
            note?.explanations?.level1Simple ||
            note?.understandConcept ||
            '',
          sourceExcerpt: (topic?.sourceText || '').slice(0, 1400),
          diagramTitle: note?.visualization?.title || '',
          simulationName: topic?.recommendedSimulations?.[0]?.label || '',
          recentMistakes,
          diagramImageNote: attachedDiagram
            ? `Student uploaded/selected diagram image "${attachedDiagram.name}" for ${topic?.topicTitle}.`
            : '',
        },
      });

      setAttachedDiagram(null);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply || 'Here is a focused explanation based on your syllabus notes.',
          keyTakeaway: res.keyTakeaway || '',
          followUpQuestions: Array.isArray(res.followUpQuestions) ? res.followUpQuestions : [],
          mode: res.mode || mode,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: `I encountered an error reaching the AI Teacher service (${err.message}). Please try again.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    if (!SpeechRecognitionAPI) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const rec = new SpeechRecognitionAPI();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setIsListening(false);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const handleDiagramUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 4 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAttachedDiagram({
        name: file.name,
        previewUrl: reader.result,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const speakReply = (text) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/\*\*/g, ''));
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.2)] overflow-hidden shadow-lg flex flex-col text-xs">
      {/* Header + 3 Teaching Modes */}
      <div className="p-4 bg-[#191012] border-b border-[rgba(210,170,150,0.16)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#2E1015] border border-[#EF3445]/60 flex items-center justify-center text-[#EF3445]">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">Contextual AI Professor</div>
              <div className="text-[11px] text-[#B9B0A8]">
                Grounded in: <span className="text-[#F1E7D8]">{topic?.topicTitle || 'Current Document'}</span>
                {recentMistakes.length > 0 && (
                  <span className="ml-2 text-amber-300">· Aware of {recentMistakes.length} recent mistake(s)</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="AI Teacher teaching mode">
            {TEACHER_MODES.map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  aria-pressed={active}
                  title={m.desc}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer border transition-colors ${
                    active
                      ? 'bg-[#3B1018] border-[#EF3445] text-white font-semibold'
                      : 'bg-[#140D0E] border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white'
                  }`}
                >
                  <Icon className="w-3 h-3 text-[#EF3445]" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 11 Quick-Action Buttons */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_ACTIONS.map((action) => (
            <button
              key={action}
              type="button"
              disabled={loading}
              onClick={() => sendQuestion(`${action} for "${topic?.topicTitle || 'this topic'}"`, action)}
              className="px-2.5 py-1 rounded-lg bg-[#140D0E] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.18)] hover:border-[#EF3445]/60 text-[11px] text-[#F1E7D8] cursor-pointer transition-colors disabled:opacity-50"
            >
              {action}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Conversation Stream */}
      <div className="p-4 space-y-3 max-h-[380px] overflow-y-auto bg-[#0E0809]">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 space-y-2 leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#3B1018] border border-[#EF3445]/50 text-white'
                  : 'bg-[#1A1113] border border-[rgba(210,170,150,0.18)] text-[#F1E7D8]'
              }`}
            >
              {msg.diagramPreview && (
                <img
                  src={msg.diagramPreview}
                  alt={msg.diagramName || 'Attached diagram'}
                  className="max-h-36 rounded-lg border border-white/15"
                />
              )}
              <div className="whitespace-pre-wrap text-xs sm:text-[13px]">{msg.text}</div>

              {msg.keyTakeaway && (
                <div className="p-2 rounded-lg bg-[#121A15] border border-emerald-700/35 text-[11px] text-emerald-200">
                  <strong>Key Takeaway:</strong> {msg.keyTakeaway}
                </div>
              )}

              {msg.role === 'assistant' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {(msg.followUpQuestions || []).map((fq, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => sendQuestion(fq)}
                        className="px-2 py-0.5 rounded-md bg-[#140D0E] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.2)] text-[10px] text-[#B9B0A8] hover:text-white cursor-pointer"
                      >
                        {fq}
                      </button>
                    ))}
                  </div>
                  {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                    <button
                      type="button"
                      onClick={() => speakReply(msg.text)}
                      className="text-[10px] font-mono text-[#B9B0A8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      aria-label="Read reply aloud"
                    >
                      <Volume2 className="w-3 h-3" /> Read
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-[#B9B0A8] text-xs px-2">
            <Sparkles className="w-3.5 h-3.5 text-[#EF3445] animate-spin" />
            <span>AI Professor is composing a {mode}-mode response...</span>
          </div>
        )}
      </div>

      {/* Attached Diagram Preview */}
      {attachedDiagram && (
        <div className="px-4 py-2 bg-[#1A1113] border-t border-[rgba(210,170,150,0.16)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img src={attachedDiagram.previewUrl} alt={attachedDiagram.name} className="w-10 h-10 object-cover rounded border border-white/15" />
            <span className="text-[11px] text-[#F1E7D8]">Diagram attached: {attachedDiagram.name}</span>
          </div>
          <button
            type="button"
            onClick={() => setAttachedDiagram(null)}
            className="p-1 rounded bg-[#140D0E] text-[#B9B0A8] hover:text-white cursor-pointer"
            aria-label="Remove attached diagram"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Input Composer with Voice & Diagram Upload */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="p-3 bg-[#191012] border-t border-[rgba(210,170,150,0.16)] flex items-center gap-2"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleDiagramUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="p-2 rounded-xl bg-[#140D0E] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-[#B9B0A8] hover:text-white cursor-pointer"
          title="Attach a diagram image to ask about"
          aria-label="Attach diagram image"
        >
          <ImagePlus className="w-4 h-4" />
        </button>

        {SpeechRecognitionAPI && (
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`p-2 rounded-xl border cursor-pointer ${
              isListening
                ? 'bg-[#EF3445] border-red-300 text-white animate-pulse'
                : 'bg-[#140D0E] hover:bg-[#241618] border-[rgba(210,170,150,0.2)] text-[#B9B0A8] hover:text-white'
            }`}
            title={isListening ? 'Stop voice question' : 'Ask with voice'}
            aria-label={isListening ? 'Stop voice recording' : 'Start voice question'}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}

        <label htmlFor="ai-teacher-input" className="sr-only">Ask AI Teacher a question</label>
        <input
          id="ai-teacher-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask about ${topic?.topicTitle || 'this topic'} in ${mode} mode...`}
          className="flex-1 px-3.5 py-2 rounded-xl bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white placeholder-[#B9B0A8]/60 text-xs focus:border-[#EF3445] focus:outline-none"
        />

        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Ask</span>
        </button>
      </form>
    </div>
  );
}
