/**
 * GenerationChooser.jsx
 * Step 2: Generation Target Chooser.
 * Monochromatic & executive card layout.
 */
import { GraduationCap, ListChecks, Check, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';

export default function GenerationChooser({
  onSelectType,
  selectedType,
  availableModules = [],
  missingModules = [],
}) {
  return (
    <div className="sq-card p-8 bg-[#171717]">
      <div className="text-center max-w-xl mx-auto mb-8">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#111111] border border-[#292929] text-[#A1A1AA] rounded text-xs font-semibold uppercase tracking-wider mb-3">
          <Sparkles className="w-3 h-3 text-[#A31C1B]" />
          Step 2: Assessment Architecture
        </span>
        <h2 className="text-2xl font-bold text-white tracking-tight">
          Select Your Assessment Target
        </h2>
        <p className="text-xs text-[#A1A1AA] mt-2 leading-relaxed">
          Choose between official VTU university question paper generation or conceptual grounded MCQs.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl mx-auto">
        {/* Choice 1: VTU Question Paper */}
        <button
          type="button"
          onClick={() => onSelectType('paper')}
          className={`
            relative flex flex-col p-6 rounded-lg border-2 text-left transition-all duration-200 cursor-pointer group
            ${
              selectedType === 'paper'
                ? 'border-[#A31C1B] bg-[#1f1f1f] shadow-md ring-1 ring-[#A31C1B]/30'
                : 'border-[#292929] bg-[#111111] hover:border-[#383838] hover:bg-[#191919]'
            }
          `}
        >
          <div className="flex items-center justify-between w-full mb-4">
            <div
              className={`p-3 rounded-md transition-colors ${
                selectedType === 'paper'
                  ? 'bg-[#A31C1B] text-white shadow-sm'
                  : 'bg-[#1f1f1f] text-[#A1A1AA] group-hover:bg-[#242424] group-hover:text-white'
              }`}
            >
              <GraduationCap className="w-6 h-6" />
            </div>

            {selectedType === 'paper' && (
              <span className="text-xs font-bold text-white bg-[#A31C1B] px-2.5 py-1 rounded flex items-center gap-1">
                <Check className="w-3 h-3" /> Selected
              </span>
            )}
          </div>

          <h3 className="text-base font-bold text-white group-hover:text-[#A31C1B] transition-colors">
            University &amp; Internal Assessment Question Papers
          </h3>

          <p className="text-xs text-[#A1A1AA] mt-1.5 leading-relaxed">
            Generate authentic VTU Internal Assessments (50 marks), complete Final Examinations (100 marks), or modular practice sets.
          </p>

          <ul className="mt-5 space-y-2 text-xs text-[#A1A1AA] border-t border-[#292929] pt-4 flex-1">
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span>Internal Assessment (50 Marks, Q1/Q2 Mod 1, Q3/Q4 teacher mapped)</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span>Final Exam (100 Marks, 5 Modules, 20 marks per module)</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span>Bloom&apos;s Taxonomy (L1, L2, L3) + CO1-CO5 Badges</span>
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span className="text-white font-medium">
                {missingModules.length === 0
                  ? 'All 5 Modules Ready for Final Exam'
                  : `IA & Practice Ready (${availableModules.length} module${availableModules.length === 1 ? '' : 's'})`}
              </span>
            </li>
          </ul>

          <div className="mt-5 pt-3 border-t border-[#292929] flex items-center justify-between text-xs font-semibold text-white group-hover:text-[#A31C1B]">
            <span>Configure Examination</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>

        {/* Choice 2: MCQs */}
        <button
          type="button"
          onClick={() => onSelectType('mcq')}
          className={`
            relative flex flex-col p-6 rounded-lg border-2 text-left transition-all duration-200 cursor-pointer group
            ${
              selectedType === 'mcq'
                ? 'border-[#A31C1B] bg-[#1f1f1f] shadow-md ring-1 ring-[#A31C1B]/30'
                : 'border-[#292929] bg-[#111111] hover:border-[#383838] hover:bg-[#191919]'
            }
          `}
        >
          <div className="flex items-center justify-between w-full mb-4">
            <div
              className={`p-3 rounded-md transition-colors ${
                selectedType === 'mcq'
                  ? 'bg-[#A31C1B] text-white shadow-sm'
                  : 'bg-[#1f1f1f] text-[#A1A1AA] group-hover:bg-[#242424] group-hover:text-white'
              }`}
            >
              <ListChecks className="w-6 h-6" />
            </div>

            {selectedType === 'mcq' && (
              <span className="text-xs font-bold text-white bg-[#A31C1B] px-2.5 py-1 rounded flex items-center gap-1">
                <Check className="w-3 h-3" /> Selected
              </span>
            )}
          </div>

          <h3 className="text-base font-bold text-white group-hover:text-[#A31C1B] transition-colors">
            Multiple Choice Questions (MCQs)
          </h3>

          <p className="text-xs text-[#A1A1AA] mt-1.5 leading-relaxed">
            Strictly grounded conceptual quizzes with 4 balanced options, rationales, citations, and interactive scoring.
          </p>

          <ul className="mt-5 space-y-2 text-xs text-[#A1A1AA] border-t border-[#292929] pt-4 flex-1">
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span>Grounded directly in extracted lecture text</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span>4 balanced options with unambiguous keys</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span>Source citations &amp; detailed explanations</span>
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span className="text-white font-medium">Interactive quiz mode + Instant scoring</span>
            </li>
          </ul>

          <div className="mt-5 pt-3 border-t border-[#292929] flex items-center justify-between text-xs font-semibold text-white group-hover:text-[#A31C1B]">
            <span>Configure MCQs</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>
      </div>
    </div>
  );
}