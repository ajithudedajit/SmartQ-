import React, { useState } from 'react';
import { BookMarked, Check, ChevronDown, ArrowRight, Sparkles } from 'lucide-react';

/**
 * StudyNotesGeneratorPanel.jsx
 * Bottom Panel 3 for Student Workspace:
 * - Header: BookMarked icon, "Generate Study Notes"
 * - Segmented Notes Mode: "Comprehensive Notes" vs "Concise Revision"
 * - Module Selector Dropdown
 * - Primary Action CTA: "Open Simple Notes Studio ->"
 */
export default function StudyNotesGeneratorPanel({ onNavigate, normalizedDoc }) {
  const [notesMode, setNotesMode] = useState('comprehensive'); // 'comprehensive' | 'revision'
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedModuleCount, setSelectedModuleCount] = useState(
    normalizedDoc?.availableModules?.length || 3
  );

  return (
    <div className="bg-[#141011] border border-[rgba(210,170,150,0.18)] rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between min-h-[305px] overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2.5 pb-3 border-b border-[rgba(210,170,150,0.1)]">
        <BookMarked className="w-5 h-5 text-[#F1E7D8] stroke-[2] shrink-0" />
        <h2 className="font-serif text-[17px] sm:text-[18px] font-bold text-[#F1E7D8] tracking-tight">
          Study Notes Studio
        </h2>
      </div>

      {/* Segmented Notes Mode Toggle */}
      <div className="flex items-center gap-2 sm:gap-2.5 my-2">
        {/* Comprehensive Notes */}
        <button
          type="button"
          onClick={() => setNotesMode('comprehensive')}
          className={`flex-1 flex items-center justify-between py-2 px-2.5 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
            notesMode === 'comprehensive'
              ? 'bg-gradient-to-r from-[#A31C1B] to-[#7A1318] border border-[rgba(239,52,69,0.85)] shadow-[0_0_12px_rgba(201,31,50,0.45)] text-white'
              : 'bg-[#171313] border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white'
          }`}
        >
          <span className="truncate">Deep Notes</span>
          {notesMode === 'comprehensive' && (
            <div className="w-4 h-4 rounded-full bg-[#EF3445] flex items-center justify-center shadow-xs shrink-0 ml-1">
              <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
            </div>
          )}
        </button>

        {/* Concise Revision */}
        <button
          type="button"
          onClick={() => setNotesMode('revision')}
          className={`flex-1 flex items-center justify-between py-2 px-2.5 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
            notesMode === 'revision'
              ? 'bg-gradient-to-r from-[#A31C1B] to-[#7A1318] border border-[rgba(239,52,69,0.85)] shadow-[0_0_12px_rgba(201,31,50,0.45)] text-white'
              : 'bg-[#171313] border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white'
          }`}
        >
          <span className="truncate">Revision Brief</span>
          {notesMode === 'revision' && (
            <div className="w-4 h-4 rounded-full bg-[#EF3445] flex items-center justify-center shadow-xs shrink-0 ml-1">
              <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
            </div>
          )}
        </button>
      </div>

      {/* Module Selector */}
      <div className="relative my-1">
        <label className="block text-[11px] font-semibold text-white uppercase tracking-wider mb-1.5 font-sans">
          Select Syllabus Modules
        </label>
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="w-full py-2.5 px-3.5 rounded-xl bg-[#171313] border border-[rgba(210,170,150,0.22)] hover:border-[rgba(210,170,150,0.4)] flex items-center justify-between text-xs text-[#B9B0A8] hover:text-white transition-colors cursor-pointer"
        >
          <span>
            {selectedModuleCount > 0
              ? `Available modules (${selectedModuleCount} selected)...`
              : 'Select modules...'}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[#B9B0A8] transition-transform ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* Dropdown Menu */}
        {dropdownOpen && (
          <div className="absolute left-0 right-0 bottom-full mb-1 bg-[#1A1415] border border-[rgba(210,170,150,0.3)] rounded-xl p-2 shadow-2xl z-20 space-y-1">
            {[1, 2, 3, 4, 5].map((modNum) => (
              <label
                key={modNum}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/5 text-xs text-[#F1E7D8] cursor-pointer"
              >
                <input
                  type="checkbox"
                  defaultChecked={modNum <= selectedModuleCount}
                  onChange={(e) => {
                    setSelectedModuleCount((prev) =>
                      e.target.checked ? Math.min(5, prev + 1) : Math.max(1, prev - 1)
                    );
                  }}
                  className="rounded border-[rgba(210,170,150,0.3)] bg-transparent text-[#EF3445] focus:ring-0 accent-[#EF3445]"
                />
                <span>Module {modNum} – Unit Topics</span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Primary Action Button: Navigates to Simple Notes */}
      <button
        type="button"
        onClick={() => onNavigate('notes')}
        className="w-full py-3 rounded-xl bg-gradient-to-r from-[#C91F32] via-[#B21B2B] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_16px_rgba(201,31,50,0.45),inset_0_1px_1px_rgba(255,255,255,0.25)] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer mt-2"
      >
        <Sparkles className="w-4 h-4 text-white stroke-[2]" />
        <span>Open Simple Notes Studio</span>
        <ArrowRight className="w-4 h-4 text-white stroke-[2]" />
      </button>
    </div>
  );
}
