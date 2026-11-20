/**
 * MCQConfig.jsx
 * Step 3: Multiple Choice Assessment Configuration Form.
 * Monochromatic & accessible executive layout.
 */
import { useState } from 'react';
import {
  ListChecks,
  ArrowLeft,
  Sparkles,
  Loader2,
} from 'lucide-react';

export default function MCQConfig({
  normalizedDoc,
  onGenerate,
  isGenerating,
  onBack,
}) {
  const availableModules = normalizedDoc?.availableModules || [];
  const [count, setCount] = useState(20);
  const [customCount, setCustomCount] = useState('');
  const [selectedModules, setSelectedModules] = useState(
    availableModules.length > 0 ? availableModules : [1]
  );
  const [allowOfflineFallback, setAllowOfflineFallback] = useState(false);

  function handleCountPreset(n) {
    setCount(n);
    setCustomCount('');
  }

  function handleCustomCountChange(e) {
    const val = e.target.value;
    setCustomCount(val);
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed) && parsed > 0) {
      setCount(parsed);
    }
  }

  function handleModuleToggle(modNum) {
    if (selectedModules.includes(modNum)) {
      if (selectedModules.length > 1) {
        setSelectedModules(selectedModules.filter((m) => m !== modNum));
      }
    } else {
      setSelectedModules([...selectedModules, modNum].sort((a, b) => a - b));
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    onGenerate({
      count,
      selectedModules,
      allowOfflineFallback,
    });
  }

  return (
    <div className="sq-card p-6 sm:p-8 bg-[#171717]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between pb-5 border-b border-[#292929] gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded bg-[#1f1f1f] border border-[#292929] text-white">
            <ListChecks className="w-5 h-5 text-[#A31C1B]" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              Configure MCQ Assessment
            </h3>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Multiple-choice quizzes with citations &amp; rationales grounded in your notes
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {/* Count preset pills */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#A1A1AA] uppercase tracking-wider">
            Number of Questions
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {[10, 20, 30, 50].map((preset) => {
              const active = count === preset && !customCount;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleCountPreset(preset)}
                  className={`px-4 py-2 rounded text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#A31C1B] text-white border-[#A31C1B]'
                      : 'bg-[#111111] text-[#A1A1AA] border-[#292929] hover:border-[#383838] hover:text-white'
                  }`}
                >
                  {preset} Questions
                </button>
              );
            })}

            <div className="flex items-center gap-1.5 ml-2">
              <span className="text-xs text-[#A1A1AA]">Custom:</span>
              <input
                type="number"
                min="1"
                max="100"
                value={customCount}
                onChange={handleCustomCountChange}
                placeholder="Ex: 15"
                className="w-20 px-2.5 py-1.5 rounded border border-[#292929] bg-[#111111] text-xs text-white focus:outline-none focus:border-[#A31C1B]"
              />
            </div>
          </div>
        </div>

        {/* Modules included */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#A1A1AA] uppercase tracking-wider">
            Select Syllabus Modules
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {[1, 2, 3, 4, 5].map((modNum) => {
              const isAvailable = availableModules.includes(modNum);
              const isChecked = selectedModules.includes(modNum);

              return (
                <button
                  key={modNum}
                  type="button"
                  onClick={() => handleModuleToggle(modNum)}
                  className={`p-3 rounded border text-center transition-all cursor-pointer ${
                    isChecked
                      ? 'bg-[#1f1f1f] border-[#A31C1B] text-white'
                      : isAvailable
                      ? 'bg-[#111111] border-[#292929] text-[#A1A1AA] hover:border-[#383838]'
                      : 'bg-[#111111] border-[#292929]/40 text-[#71717A] opacity-60'
                  }`}
                >
                  <div className="text-xs font-bold font-mono">Module {modNum}</div>
                  <div className="text-[10px] text-[#A1A1AA] mt-0.5">
                    {isAvailable ? 'Indexed' : 'Incomplete'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Offline Fallback Toggle */}
        <div className="pt-2">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allowOfflineFallback}
              onChange={(e) => setAllowOfflineFallback(e.target.checked)}
              className="rounded border-[#292929] bg-[#111111] text-[#A31C1B] focus:ring-[#A31C1B] mt-0.5"
            />
            <div>
              <span className="block text-xs font-medium text-white">
                Enable Offline Mock Fallback
              </span>
              <span className="block text-[11px] text-[#A1A1AA] leading-tight mt-0.5">
                Generates instant mock MCQs when the Groq AI endpoint is unreachable.
              </span>
            </div>
          </label>
        </div>

        {/* Submit */}
        <div className="pt-4 border-t border-[#292929]">
          <button
            type="submit"
            disabled={isGenerating}
            className="sq-btn-red w-full text-xs py-3 font-semibold shadow-md cursor-pointer disabled:opacity-40"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Synthesizing Conceptual Questions...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate {count} MCQs</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}