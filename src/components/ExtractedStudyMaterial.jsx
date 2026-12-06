/**
 * ExtractedStudyMaterial.jsx
 * SmartQ — Academic Document & Study Material Viewer
 *
 * Designed to match the Overview and Upload PDFs luxury academic design system:
 * - Near-black background (#090808) with dark reddish surfaces (#140D0E, #100A0B, #120B0C)
 * - Refined warm ivory text (#F1E7D8, #B9B0A8) and editorial serif headers
 * - Signature crimson accents (#C91F32, #EF3445) and glowing active states
 * - 100% preservation of all existing components, states, callbacks, and functionality
 */
import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Edit3,
  Save,
  X,
  Copy,
  Check,
  AlertTriangle,
  ArrowRight,
  Highlighter,
  Layers,
  FileUp,
  Loader2,
} from 'lucide-react';

function sanitizeTopics(rawTopics = []) {
  const seen = new Set();
  const cleaned = [];
  for (const item of rawTopics) {
    if (!item || typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (/^[([{}].*[)\]}]$/.test(trimmed)) continue;
    if (/\b(?:module|unit|chapter)\s*[-–:]?\s*[1-5IVX]+\b/i.test(trimmed)) continue;
    if (/^(?:vtu|syllabus|notes|lecture notes|department)\b/i.test(trimmed)) continue;
    const lowerKey = trimmed.toLowerCase();
    if (!seen.has(lowerKey)) {
      seen.add(lowerKey);
      cleaned.push(trimmed);
    }
  }
  return cleaned;
}

const ACADEMIC_TERMS = [
  'database',
  'architecture',
  'schema',
  'model',
  'entity',
  'relationship',
  'normalization',
  'dependency',
  'algebra',
  'calculus',
  'transaction',
  'concurrency',
  'recovery',
  'indexing',
  'query',
  'optimization',
  'acid',
  'primary key',
  'foreign key',
  'integrity',
];

export default function ExtractedStudyMaterial({
  result,
  normalizationNotice,
  normalizedDoc,
  currentPage,
  onPageChange,
  onTextChange,
  onProceedToGenerate,
  onUploadModule,
  uploadingModuleNum,
  userRole = 'teacher',
}) {
  const [moduleChoice, setSelectedModuleNum] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightKeyTerms, setHighlightKeyTerms] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [copied, setCopied] = useState(false);

  // Modules metadata from normalizedDoc or derived
  const availableModules = normalizedDoc?.availableModules || [1];
  const missingModules = normalizedDoc?.missingModules || [2, 3, 4, 5];
  const modulesList = normalizedDoc?.modules || [];
  const selectedModuleNum = moduleChoice ?? availableModules[0] ?? 1;

  const isSelectedModuleAvailable = availableModules.includes(selectedModuleNum);

  // Current active module data
  const currentModData = isSelectedModuleAvailable
    ? modulesList.find((m) => m.moduleNumber === selectedModuleNum) || modulesList[0] || null
    : null;

  const activePages = currentModData?.rawPages || result?.pages || [];
  const totalPages = activePages.length;
  const safePageNum = Math.min(Math.max(1, currentPage), Math.max(1, totalPages));
  const currPageObj = activePages[safePageNum - 1] || activePages[0] || null;
  const pageText = currPageObj?.text || '';
  const unreadablePages = result?.pages?.filter(page => page.status === 'scanned_no_ocr' || page.status === 'error') ?? [];
  const pageComparison = result?.comparison?.find(page => page.pageNumber === currPageObj?.pageNumber);
  const differingPages = result?.comparison?.filter(page => !page.matchingText).length;

  const sanitizedTopics = sanitizeTopics(currentModData?.topics || []);

  function selectModule(moduleNumber) {
    setSelectedModuleNum(moduleNumber);
    setIsEditing(false);
    const module = modulesList.find(item => item.moduleNumber === moduleNumber);
    const entryPage = (module?.sourcePages || module?.pageNumbers || [])[0];
    const pageIndex = result?.pages?.findIndex(page => page.pageNumber === entryPage) ?? -1;
    onPageChange?.(module?.rawPages || pageIndex === -1 ? 1 : pageIndex + 1);
  }

  function startEdit() {
    setEditText(pageText);
    setIsEditing(true);
  }

  function saveEdit() {
    if (currPageObj) onTextChange?.(currPageObj.pageNumber, editText, currentModData?.rawPages ? selectedModuleNum : undefined);
    setIsEditing(false);
  }

  function handleCopy() {
    navigator.clipboard.writeText(pageText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  // Render paragraphs with search highlighting and term indicators
  function renderParagraph(para, pIdx) {
    if (!para.trim()) return null;

    let contentNode = para;

    // Check search query highlight
    if (searchQuery.trim().length > 1) {
      const q = searchQuery.trim();
      const parts = para.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
      contentNode = parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={i}
            className="bg-[#EF3445] text-white px-1.5 py-0.5 rounded font-semibold shadow-[0_0_10px_rgba(239,52,69,0.5)]"
          >
            {part}
          </mark>
        ) : (
          part
        )
      );
    } else if (highlightKeyTerms) {
      // Lightly highlight technical terminology
      const words = para.split(/(\s+)/);
      contentNode = words.map((w, wIdx) => {
        const clean = w.toLowerCase().replace(/[^a-z]/g, '');
        if (clean && ACADEMIC_TERMS.includes(clean)) {
          return (
            <span
              key={wIdx}
              className="text-white font-medium underline decoration-[#EF3445]/60 decoration-1 underline-offset-3 hover:text-[#EF3445] transition-colors cursor-default"
            >
              {w}
            </span>
          );
        }
        return w;
      });
    }

    return (
      <p key={pIdx} className="mb-4 leading-relaxed text-[#F1E7D8]/90 text-[13.5px] sm:text-[14px] font-sans selection:bg-[#C91F32]/40 selection:text-white">
        {contentNode}
      </p>
    );
  }

  const paragraphs = pageText.split(/\n\n+/);

  return (
    <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-[1600px] mx-auto space-y-5 sm:space-y-6 select-none font-sans">
      {(result?.extractionNotice || normalizationNotice || unreadablePages.length > 0) && (
        <div role="status" className="rounded-xl border border-amber-800 p-3 text-sm text-amber-100">
          {result?.extractionNotice && <p>{result.extractionNotice}</p>}
          {normalizationNotice && <p>{normalizationNotice}</p>}
          {unreadablePages.length > 0 && <p>{unreadablePages.length} page(s) could not be read. Check those pages before generating.</p>}
        </div>
      )}
      {result?.comparison && (
        <section aria-label="Extraction comparison" className="rounded-xl border border-white/15 p-3 text-sm text-zinc-200">
          <p>{differingPages} of {result.comparison.length} page(s) differ between Python and browser extraction.</p>
          {pageComparison && <p>Page {pageComparison.pageNumber} words: Python {pageComparison.backendWords}, browser {pageComparison.browserWords ?? 'unavailable'}.</p>}
        </section>
      )}
      {/* 1. Header Banner & Action Button */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#170D0E] via-[#120B0C] to-[#0D0708] border border-[rgba(210,170,150,0.18)] p-4 sm:p-7 shadow-[0_12px_36px_rgba(0,0,0,0.65)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Ambient red radial lighting */}
        <div className="absolute top-0 right-0 w-80 h-40 bg-[#C91F32]/10 blur-[60px] pointer-events-none rounded-full" />

        <div className="relative z-10 space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
            Extracted <span className="text-[#EF3445]">Study Material</span>
          </h1>
          <p className="text-xs sm:text-[13px] text-[#B9B0A8] max-w-xl font-sans leading-relaxed">
            Review, search, and refine modular academic syllabus notes extracted from your course materials.
          </p>
        </div>

        {/* Action Controls & Next Step */}
        {onProceedToGenerate && (
          <div className="relative z-10 shrink-0">
            <button
              type="button"
              onClick={onProceedToGenerate}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C91F32] via-[#B21B2B] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_20px_rgba(201,31,50,0.5),inset_0_1px_1px_rgba(255,255,255,0.25)] text-white text-xs font-semibold cursor-pointer flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.99]"
            >
              <span>{userRole === 'student' ? 'Simple Notes Studio' : 'Question Studio'}</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[2.2]" />
            </button>
          </div>
        )}
      </div>

      {/* 2. Module Navigation Selector (Module 1 through 5) */}
      <div className="rounded-2xl bg-[#120B0C]/90 backdrop-blur-md border border-[rgba(210,170,150,0.18)] p-3.5 sm:p-4 shadow-[0_8px_30px_rgba(0,0,0,0.6)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#B9B0A8] mr-1 hidden sm:inline font-sans">
            Syllabus Modules:
          </span>
          {[1, 2, 3, 4, 5].map((modNum) => {
            const isAvail = availableModules.includes(modNum);
            const isSelected = selectedModuleNum === modNum;

            return (
              <button
                key={modNum}
                type="button"
                onClick={() => selectModule(modNum)}
                className={`text-xs px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl font-medium transition-all cursor-pointer flex items-center gap-1.5 sm:gap-2 ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#7E1523] via-[#4D0E16] to-[#29080D] border border-[rgba(239,52,69,0.7)] shadow-[0_0_14px_rgba(201,31,50,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)] text-white font-semibold'
                    : isAvail
                    ? 'bg-[#1A1112] text-[#F1E7D8]/85 border border-[rgba(210,170,150,0.18)] hover:border-[rgba(239,52,69,0.45)] hover:text-white hover:bg-[#201416]'
                    : 'bg-[#100A0B] text-[#B9B0A8]/50 border border-[rgba(210,170,150,0.08)] hover:border-[rgba(210,170,150,0.2)]'
                }`}
              >
                <span>Module {modNum}</span>
                {isAvail ? (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-white shadow-[0_0_6px_#ffffff]' : 'bg-[#10B981] shadow-[0_0_6px_#10B981]'
                    }`}
                  />
                ) : (
                  <span className="text-[10px] text-[#B9B0A8]/50 font-mono">(Pending)</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Status of Missing Modules Alert */}
        {missingModules.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-[#F59E0B] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#29170E]/80 to-[#1A1112] border border-[#F59E0B]/30 shadow-inner">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#F59E0B]" />
            <span>Modules {missingModules.join(', ')} not in sample notes (IA mode available)</span>
          </div>
        )}
      </div>

      {/* 3. Main Two-Column Document Reading Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Module Outline & Topic Matrix (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl bg-gradient-to-b from-[#140D0E] via-[#100A0B] to-[#0D0708] border border-[rgba(210,170,150,0.18)] p-5 sm:p-6 shadow-[0_12px_36px_rgba(0,0,0,0.65)] space-y-4">
            <div className="flex items-center justify-between pb-3.5 border-b border-[rgba(210,170,150,0.16)]">
              <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#EF3445]" />
                <span>Module {selectedModuleNum} Specification</span>
              </div>
              <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-[#1A1112] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8]">
                {availableModules.includes(selectedModuleNum) ? 'Detected' : 'Unmapped'}
              </span>
            </div>

            {isSelectedModuleAvailable && currentModData ? (
              <>
                <div className="p-3.5 rounded-xl bg-[#1A1113]/90 border border-[rgba(210,170,150,0.14)]">
                  <h4 className="text-sm font-semibold text-white tracking-tight">
                    {currentModData.moduleTitle || `Module ${selectedModuleNum} Core Concepts`}
                  </h4>
                  <p className="text-xs text-[#B9B0A8] mt-1 font-mono">
                    Pages: {currentModData.sourcePages ? currentModData.sourcePages.join(' – ') : `1 – ${totalPages}`}
                  </p>
                </div>

                {/* Topics Covered */}
                <div className="space-y-2 pt-1">
                  <span className="text-xs font-semibold text-[#F1E7D8] block">
                    Indexed Syllabus Topics:
                  </span>
                  <ul className="space-y-2 text-xs">
                    {(sanitizedTopics.length > 0 ? sanitizedTopics : [
                      'Data Communications & Components',
                      'Networks & Physical Topologies',
                      'Transmission Media & Modes',
                    ]).map((topic, tIdx) => (
                      <li
                        key={tIdx}
                        className="p-2.5 rounded-xl bg-[#1A1112]/90 border border-[rgba(210,170,150,0.14)] hover:border-[rgba(239,52,69,0.35)] transition-colors flex items-center justify-between gap-2 text-[#F1E7D8]/90"
                      >
                        <span className="min-w-0 flex-1 truncate pr-2 font-medium">{topic}</span>
                        <span className="text-[10px] text-[#EF3445] font-mono font-bold shrink-0 px-2 py-0.5 rounded bg-[#2E1015] border border-[#C91F32]/50">
                          M{selectedModuleNum}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : (
              <div className="space-y-3 py-8 text-center">
                <div className="w-12 h-12 rounded-xl bg-[#29170E]/60 border border-[#F59E0B]/30 flex items-center justify-center text-[#F59E0B] mx-auto shadow-inner">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div className="text-xs font-semibold text-white">Module {selectedModuleNum} Pending</div>
                <p className="text-[11.5px] text-[#B9B0A8] leading-relaxed max-w-xs mx-auto">
                  Lecture notes for Module {selectedModuleNum} have not been uploaded yet. Upload its notes to index topics and view page breakdown.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Academic Text Reader OR Pending Module Upload Cockpit (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {!isSelectedModuleAvailable ? (
            <div className="relative rounded-2xl border-2 border-dashed border-[#C91F32]/65 hover:border-[#EF3445] bg-gradient-to-b from-[#140D0E] via-[#100A0B] to-[#0D0708] p-8 sm:p-14 text-center shadow-[0_12px_40px_rgba(0,0,0,0.7)] space-y-5 overflow-hidden transition-all">
              {/* Radial ambient glow */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-[#C91F32]/10 blur-[80px] rounded-full pointer-events-none" />

              <div className="relative z-10 w-16 h-16 rounded-2xl bg-[#2E1015] border border-[#C91F32]/70 flex items-center justify-center text-[#EF3445] shadow-[0_0_25px_rgba(201,31,50,0.4)] mx-auto">
                {uploadingModuleNum === selectedModuleNum ? (
                  <Loader2 className="w-8 h-8 animate-spin text-[#EF3445]" />
                ) : (
                  <FileUp className="w-8 h-8 text-[#EF3445]" />
                )}
              </div>

              <div className="relative z-10 space-y-2 max-w-md mx-auto">
                <div className="inline-flex items-center gap-2 text-xs font-mono text-[#F59E0B] px-3.5 py-1 rounded-full bg-[#F59E0B]/10 border border-[#F59E0B]/25 uppercase font-medium">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Module {selectedModuleNum} Notes Pending</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold font-serif text-white tracking-tight">
                  Upload Module {selectedModuleNum} Notes PDF
                </h3>
                <p className="text-xs sm:text-[13px] text-[#B9B0A8] leading-relaxed">
                  Module {selectedModuleNum} notes are missing from your staged syllabus. Upload the lecture notes or slides for Module {selectedModuleNum} to extract its technical topics and enable complete VTU pattern examination generation.
                </p>
              </div>

              <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <label className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C91F32] via-[#B21B2B] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_20px_rgba(201,31,50,0.5),inset_0_1px_1px_rgba(255,255,255,0.25)] text-white text-xs font-semibold cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.99]">
                  <FileUp className="w-4 h-4 stroke-[2.2]" />
                  <span>
                    {uploadingModuleNum === selectedModuleNum
                      ? `Extracting Module ${selectedModuleNum}...`
                      : `Browse Module ${selectedModuleNum} PDF`}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    disabled={uploadingModuleNum === selectedModuleNum}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f && onUploadModule) {
                        onUploadModule(selectedModuleNum, f);
                      }
                    }}
                  />
                </label>

                {availableModules.length > 0 && (
                  <button
                    type="button"
                    onClick={() => selectModule(availableModules[0])}
                    className="px-4 py-3 rounded-xl bg-[#1A1112] hover:bg-[#221316] border border-[rgba(210,170,150,0.22)] text-xs text-[#F1E7D8] font-medium transition-all cursor-pointer"
                  >
                    <span>Return to Module {availableModules[0]} Notes</span>
                  </button>
                )}
              </div>

              <div className="relative z-10 text-[11px] text-[#B9B0A8]/70 font-mono pt-1">
                Currently Staged in Workspace: Module {availableModules.join(', ')}
              </div>
            </div>
          ) : (
            <>
              {/* Reader Action Bar */}
              <div className="rounded-2xl bg-[#120B0C]/90 backdrop-blur-md border border-[rgba(210,170,150,0.18)] p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_8px_30px_rgba(0,0,0,0.6)]">
                {/* Search Input */}
                <div className="flex items-center gap-2.5 bg-[#1A1113] border border-[rgba(210,170,150,0.22)] focus-within:border-[#EF3445] focus-within:shadow-[0_0_12px_rgba(239,52,69,0.25)] rounded-xl px-3 py-2 w-full sm:w-64 transition-all">
                  <Search className="w-3.5 h-3.5 text-[#B9B0A8] shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search within notes..."
                    className="bg-transparent text-xs text-[#F1E7D8] placeholder-[#B9B0A8]/60 outline-none w-full"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-[#B9B0A8] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Middle: Page Switcher */}
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-[#B9B0A8] font-mono">
                    Page <strong className="text-white">{currentPage}</strong> of{' '}
                    <strong className="text-white">{totalPages}</strong>
                  </span>

                  <div className="flex items-center gap-1 bg-[#1A1113] border border-[rgba(210,170,150,0.22)] rounded-xl p-0.5">
                    <button
                      type="button"
                      onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                      disabled={currentPage <= 1}
                      className="p-1.5 rounded-lg text-[#F1E7D8] hover:text-white hover:bg-white/[0.08] disabled:opacity-30 cursor-pointer transition-colors"
                      title="Previous Page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage >= totalPages}
                      className="p-1.5 rounded-lg text-[#F1E7D8] hover:text-white hover:bg-white/[0.08] disabled:opacity-30 cursor-pointer transition-colors"
                      title="Next Page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHighlightKeyTerms(!highlightKeyTerms)}
                    className={`text-xs px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 ${
                      highlightKeyTerms
                        ? 'bg-gradient-to-r from-[#7E1523] via-[#4D0E16] to-[#29080D] border-[rgba(239,52,69,0.7)] text-white shadow-[0_0_12px_rgba(201,31,50,0.3)] font-medium'
                        : 'bg-[#1A1112] text-[#B9B0A8] border-[rgba(210,170,150,0.18)] hover:text-white hover:bg-[#201416]'
                    }`}
                    title="Toggle Terminology Highlights"
                  >
                    <Highlighter className="w-3.5 h-3.5 text-[#EF3445]" />
                    <span className="hidden sm:inline">Terms</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3 py-1.5 rounded-xl bg-[#1A1112] hover:bg-[#201416] border border-[rgba(210,170,150,0.18)] text-xs text-[#F1E7D8] hover:text-white flex items-center gap-1.5 transition-all cursor-pointer"
                    title="Copy Page Text"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
                  </button>

                  {!isEditing ? (
                    <button
                      type="button"
                      onClick={startEdit}
                      className="px-3 py-1.5 rounded-xl bg-[#1A1112] hover:bg-[#201416] border border-[rgba(210,170,150,0.18)] text-xs text-[#F1E7D8] hover:text-white flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] border border-[rgba(239,52,69,0.85)] text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_2px_12px_rgba(201,31,50,0.4)] cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="p-1.5 rounded-xl bg-[#1A1112] hover:bg-[#201416] border border-[rgba(210,170,150,0.18)] text-[#B9B0A8] hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Reader Document Canvas */}
              <div className="rounded-2xl bg-gradient-to-b from-[#140D0E] via-[#100A0B] to-[#0D0708] border border-[rgba(210,170,150,0.18)] p-6 sm:p-9 min-h-[480px] shadow-[0_12px_36px_rgba(0,0,0,0.65)] relative">
                {isEditing ? (
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="w-full h-[420px] p-4 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.24)] text-[#F1E7D8] text-xs sm:text-sm font-sans leading-relaxed outline-none focus:border-[#EF3445] focus:shadow-[0_0_14px_rgba(239,52,69,0.3)] resize-y"
                  />
                ) : (
                  <div className="prose prose-invert max-w-none">
                    <div className="pb-3.5 mb-6 border-b border-[rgba(210,170,150,0.16)] flex items-center justify-between text-xs text-[#B9B0A8] font-mono tracking-wider">
                      <span className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#EF3445]" />
                        DOCUMENT SOURCE · PAGE {currentPage}
                      </span>
                      <span className="text-[#F1E7D8]/80">{currPageObj?.wordCount || 0} WORDS</span>
                    </div>

                    {paragraphs.map((p, idx) => renderParagraph(p, idx))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
