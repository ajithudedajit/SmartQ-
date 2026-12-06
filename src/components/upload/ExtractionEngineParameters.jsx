import { Sliders, Zap, Loader2, ChevronDown } from 'lucide-react';

/**
 * ExtractionEngineParameters.jsx
 * SmartQ Right-Side Parameter Card matching the reference:
 * - Header: Crimson Sliders icon + "Extraction Engine Parameters" title
 * - Control A: Extraction Pipeline Mode (dropdown + dynamic helper text)
 * - Control B: Page Range Processing (dropdown)
 * - Control C: Skip Scanned OCR (custom checkbox + descriptive note)
 * - Control D: Execute Extraction (large crimson action button)
 */
export default function ExtractionEngineParameters({
  file,
  extracting,
  extractionMode = 'backend',
  onModeChange,
  maxPages,
  onMaxPagesChange,
  skipOcr,
  onSkipOcrChange,
  onExtract,
}) {
  return (
    <div className="rounded-[20px] bg-[#140E0F] border border-[rgba(210,170,150,0.14)] p-4 sm:p-6 space-y-5 sm:space-y-6 shadow-[0_8px_30px_rgba(0,0,0,0.7)] select-none">
      {/* Header */}
      <div className="flex items-center gap-2.5 pb-2 text-sm font-bold text-white tracking-tight font-sans">
        <Sliders className="w-4 h-4 text-[#EF3445] stroke-[2.2]" />
        <span>Extraction Engine Parameters</span>
      </div>

      {/* Control A: Extraction Pipeline Mode */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-[#B9B0A8] font-sans">
          Extraction Pipeline Mode
        </label>
        <div className="relative">
          <select
            value={extractionMode}
            onChange={(e) => onModeChange && onModeChange(e.target.value)}
            disabled={extracting}
            className="w-full appearance-none bg-[#0B0808] border border-[rgba(210,170,150,0.2)] hover:border-[rgba(239,52,69,0.5)] rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#EF3445] transition-colors font-sans cursor-pointer disabled:opacity-50 pr-8"
          >
            <option value="backend">Backend Python (PyMuPDF + OCR)</option>
            <option value="browser">Browser PDF.js (Client Only)</option>
            <option value="compare">Compare Python and browser</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#B9B0A8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none stroke-[2]" />
        </div>
        <p className="text-[11px] text-[#8E827A] leading-relaxed font-sans">
          {extractionMode === 'backend' &&
            'Uses text extraction and OCR when the Python service is available.'}
          {extractionMode === 'browser' &&
            'Reads embedded text without uploading the PDF. Extracted text is sent for module normalization.'}
          {extractionMode === 'compare' &&
            'Runs both extractors and compares page text and word counts.'}
        </p>
      </div>

      {/* Control B: Page Range Processing */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-[#B9B0A8] font-sans">
          Page Range Processing
        </label>
        <div className="relative">
          <select
            value={maxPages || 'all'}
            onChange={(e) =>
              onMaxPagesChange &&
              onMaxPagesChange(e.target.value === 'all' ? '' : e.target.value)
            }
            disabled={extracting}
            className="w-full appearance-none bg-[#0B0808] border border-[rgba(210,170,150,0.2)] hover:border-[rgba(239,52,69,0.5)] rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#EF3445] transition-colors font-sans cursor-pointer disabled:opacity-50 pr-8"
          >
            <option value="all">Full Syllabus (All Pages)</option>
            <option value="10">First 10 Pages (Module 1 Sample)</option>
            <option value="25">First 25 Pages (Internal Assessment 1)</option>
            <option value="50">First 50 Pages (Mid-term Scope)</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#B9B0A8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none stroke-[2]" />
        </div>
      </div>

      {/* Control C: Skip Scanned OCR Checkbox */}
      <div className="pt-1">
        <label className="flex items-start gap-3 cursor-pointer select-none group">
          <input
            type="checkbox"
            checked={skipOcr}
            onChange={(e) => onSkipOcrChange && onSkipOcrChange(e.target.checked)}
            disabled={extracting || extractionMode === 'browser'}
            className="w-4 h-4 rounded border-[#382628] bg-[#0B0808] text-[#EF3445] focus:ring-0 focus:ring-offset-0 accent-[#EF3445] mt-0.5 cursor-pointer"
          />
          <div className="flex-1">
            <span className="block text-xs font-semibold text-[#F1E7D8] group-hover:text-white transition-colors font-sans">
              Skip Scanned OCR
            </span>
            <span className="block text-[11px] text-[#8E827A] leading-relaxed mt-0.5 font-sans">
              Extract digital text streams only; accelerates large textbook uploads.
            </span>
          </div>
        </label>
      </div>

      {/* Control D: Execute Extraction Button */}
      <div className="pt-2">
        <button
          type="button"
          onClick={onExtract}
          disabled={!file || extracting}
          className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#C91F32] via-[#B21B2B] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_20px_rgba(201,31,50,0.5),inset_0_1px_1px_rgba(255,255,255,0.25)] text-white text-sm font-semibold transition-all hover:scale-[1.01] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
        >
          {extracting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" />
              <span>Extracting Content...</span>
            </>
          ) : (
            <>
              <Zap className="w-4 h-4 text-white stroke-[2.2]" />
              <span>Execute Extraction</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
