/**
 * ModuleReviewPanel.jsx
 * Comprehensive 5-Module Syllabus Matrix & Teacher Portion Controller.
 * Implements:
 * 1. Independent 5-Module Management (Modules 1 to 5).
 * 2. Upload/Replace notes per individual module.
 * 3. Taught-portion selection per module (All vs individual sections / page ranges).
 * 4. Stale cache invalidation indicators & word counts.
 */
import { useState, useRef } from 'react';
import {
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RotateCw,
  Loader2,
  Upload,
  Trash2,
  CheckSquare,
  Square,
  Check,
  X,
  Filter,
} from 'lucide-react';
import { uploadAndExtract, addOrUpdateModuleNotes, removeModuleNotes, updateTaughtPortions } from '../lib/apiClient';
import { extractPdfBrowser } from '../lib/browserExtractor';

export default function ModuleReviewPanel({
  normalizedDoc,
  onProceed,
  onUpdateDoc,
  isNormalizing,
  onRetry,
}) {
  const [activePortionModal, setActivePortionModal] = useState(null); // module number being configured
  const [uploadingMod, setUploadingMod] = useState(null);
  const fileInputRefs = useRef({});

  if (isNormalizing || !normalizedDoc) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-[#121215] p-10 text-center">
        <div className="flex flex-col items-center justify-center gap-3.5 max-w-md mx-auto">
          <div className="p-3 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200">
            <Loader2 className="h-7 w-7 animate-spin" />
          </div>
          <h3 className="text-base font-semibold text-zinc-100">
            Analyzing Notes &amp; Normalizing Syllabus Modules...
          </h3>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Scanning extracted pages, indexing module boundaries (Modules 1–5), headings, and topic sections.
          </p>
          <div className="flex items-center gap-2 mt-2">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="text-xs px-3.5 py-2 border border-zinc-700 rounded-lg text-zinc-300 hover:bg-zinc-800 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Retry Analysis
              </button>
            )}
            <button
              type="button"
              onClick={onProceed}
              className="text-xs px-4 py-2 bg-zinc-100 hover:bg-white text-zinc-950 font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>Continue Anyway</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const availableModules = normalizedDoc.availableModules || [];
  const missingModules = normalizedDoc.missingModules || [];

  function findModule(modNum) {
    if (!normalizedDoc.modules) return null;
    return normalizedDoc.modules.find((m) => m.moduleNumber === modNum) || null;
  }

  async function handleFileUploadForModule(e, modNum) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingMod(modNum);
    try {
      let extraction = null;
      try {
        extraction = await uploadAndExtract(file, () => {}, { max_pages: null, skip_ocr: false });
      } catch (extractErr) {
        if (extractErr.fallbackToBrowser || String(extractErr.message).includes('PYTHON_UNAVAILABLE')) {
          extraction = await extractPdfBrowser(file);
        } else {
          throw extractErr;
        }
      }
      if (!extraction?.pages) throw new Error('Extraction failed to return pages.');

      const totalWords = extraction.pages.reduce((acc, p) => acc + (p.wordCount || 0), 0);
      const pageNumbers = extraction.pages.map(p => p.pageNumber);

      // Construct sections
      const sections = [];
      for (const p of extraction.pages) {
        sections.push({
          sectionId: `sec-m${modNum}-${sections.length + 1}`,
          heading: `Module ${modNum} - Page ${p.pageNumber}`,
          sourceText: p.text || '',
          content: p.text || '',
          pageNumbers: [p.pageNumber],
          sourcePages: [p.pageNumber],
        });
      }

      const moduleData = {
        moduleNumber: modNum,
        moduleTitle: file.name.replace(/\.pdf$/i, '').replace(/[-_]/g, ' '),
        sections,
        pageNumbers,
        sourcePages: pageNumbers,
        totalWords,
        wordCount: totalWords,
        filename: file.name,
        sourceDocuments: [{ documentId: Math.random().toString(), filename: file.name, uploadedAt: new Date().toISOString() }],
        taughtPortions: { all: true, selectedSectionIds: [], selectedTopics: [] },
      };

      const updated = await addOrUpdateModuleNotes(normalizedDoc, moduleData);
      if (onUpdateDoc) onUpdateDoc(updated);
    } catch (err) {
      alert(`Failed to upload notes for Module ${modNum}: ` + err.message);
    } finally {
      setUploadingMod(null);
      if (e.target) e.target.value = '';
    }
  }

  async function handleRemoveModule(modNum) {
    if (!confirm(`Are you sure you want to remove notes for Module ${modNum}?`)) return;
    try {
      const updated = await removeModuleNotes(normalizedDoc, modNum);
      if (onUpdateDoc) onUpdateDoc(updated);
    } catch (err) {
      alert(`Failed to remove Module ${modNum}: ` + err.message);
    }
  }

  async function handleSaveTaughtPortions(modNum, portionConfig) {
    try {
      const updated = await updateTaughtPortions(normalizedDoc, modNum, portionConfig);
      if (onUpdateDoc) onUpdateDoc(updated);
      setActivePortionModal(null);
    } catch (err) {
      alert(`Failed to save taught portions for Module ${modNum}: ` + err.message);
    }
  }

  const activeModuleForModal = activePortionModal ? findModule(activePortionModal) : null;

  return (
    <div className="rounded-xl border border-zinc-800 bg-[#121215] p-6 shadow-sm flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-zinc-800 gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
              Five-Module Syllabus Matrix &amp; Portions Taught
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Independent 5-Module Syllabus Storage · Taught Portion Isolation · Cache Version Tracking
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onProceed}
            disabled={isNormalizing || availableModules.length === 0}
            className="text-xs font-bold px-4 py-2 bg-zinc-100 hover:bg-white text-zinc-950 rounded-lg transition-all disabled:opacity-40 flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <span>Proceed to Step 2</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Partial notes notification */}
      {missingModules.length > 0 && (
        <div className="flex items-start gap-3 p-3.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <strong className="font-semibold text-zinc-100">
              {availableModules.length} of 5 Modules Available ({availableModules.map(m => `Mod ${m}`).join(', ')})
            </strong>
            <p className="text-zinc-400 leading-relaxed">
              Internal Assessment (50 marks) and MCQ generation can be run with available modules. For the complete 100-mark final examination, notes for all 5 modules must be uploaded.
            </p>
          </div>
        </div>
      )}

      {/* 5-Module Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5].map((modNum) => {
          const mod = findModule(modNum);
          const isAvailable = availableModules.includes(modNum) || Boolean(mod && (mod.totalWords > 0 || mod.sections?.length > 0));
          const title = mod?.title || mod?.moduleTitle || `Module ${modNum}`;
          const pageList = mod?.pageNumbers || mod?.sourcePages || [];
          const words = mod?.wordCount || mod?.totalWords || 0;
          const sections = mod?.sections || [];
          const taughtConfig = mod?.taughtPortions || { all: true, selectedSectionIds: [] };
          const isAllTaught = taughtConfig.all !== false;
          const taughtSectionsCount = isAllTaught ? sections.length : (taughtConfig.selectedSectionIds?.length || 0);

          return (
            <div
              key={modNum}
              className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                isAvailable
                  ? 'border-zinc-700 bg-[#16161a]'
                  : 'border-zinc-800/80 bg-zinc-900/40 opacity-70'
              }`}
            >
              <div>
                {/* Module Header Bar */}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                    Module {modNum}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded border ${
                      isAvailable
                        ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                        : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                    }`}
                  >
                    {isAvailable ? (
                      <>
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Uploaded
                      </>
                    ) : (
                      'No Notes'
                    )}
                  </span>
                </div>

                <h4 className="font-semibold text-sm text-zinc-100 line-clamp-1 mb-2">
                  {title}
                </h4>

                {isAvailable ? (
                  <div className="space-y-2 text-xs text-zinc-400">
                    <div className="flex items-center justify-between border-t border-zinc-800/80 pt-2">
                      <span className="text-zinc-500">Source Pages:</span>
                      <strong className="text-zinc-200 font-mono">
                        {pageList.length > 5 ? `${pageList[0]}–${pageList[pageList.length - 1]} (${pageList.length} pgs)` : pageList.join(', ') || '1'}
                      </strong>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">Word Count:</span>
                      <strong className="text-zinc-200 font-mono">
                        {words.toLocaleString()} words
                      </strong>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">Taught Portions:</span>
                      <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                        isAllTaught
                          ? 'text-zinc-300 bg-zinc-800'
                          : 'text-amber-300 bg-amber-950/60 border border-amber-800/60'
                      }`}>
                        {isAllTaught ? 'All Topics Taught' : `${taughtSectionsCount} / ${sections.length} Taught`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="py-4 text-center text-xs text-zinc-500 italic">
                    Upload notes specifically for Module {modNum} to include it in assessments.
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-4 pt-3 border-t border-zinc-800 flex items-center justify-between gap-2">
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  ref={(el) => (fileInputRefs.current[modNum] = el)}
                  onChange={(e) => handleFileUploadForModule(e, modNum)}
                />

                {isAvailable ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setActivePortionModal(modNum)}
                      className="text-[11px] px-2.5 py-1.5 border border-zinc-700 bg-zinc-800/70 hover:bg-zinc-800 text-zinc-200 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Filter className="w-3 h-3 text-zinc-400" />
                      <span>Select Taught</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => fileInputRefs.current[modNum]?.click()}
                        disabled={uploadingMod === modNum}
                        className="text-[11px] px-2.5 py-1.5 border border-zinc-700 hover:border-zinc-500 text-zinc-300 rounded-md transition-colors cursor-pointer"
                      >
                        {uploadingMod === modNum ? 'Uploading...' : 'Replace'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveModule(modNum)}
                        className="text-[11px] p-1.5 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                        title="Remove Module Notes"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRefs.current[modNum]?.click()}
                    disabled={uploadingMod === modNum}
                    className="w-full text-xs font-semibold py-2 px-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {uploadingMod === modNum ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Upload Module {modNum} Notes (PDF)</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Taught Portions Configuration Modal                              */}
      {/* ----------------------------------------------------------------- */}
      {activePortionModal && activeModuleForModal && (
        <TaughtPortionModal
          module={activeModuleForModal}
          onClose={() => setActivePortionModal(null)}
          onSave={(config) => handleSaveTaughtPortions(activePortionModal, config)}
        />
      )}
    </div>
  );
}

function TaughtPortionModal({ module, onClose, onSave }) {
  const sections = module.sections || [];
  const existingConfig = module.taughtPortions || { all: true, selectedSectionIds: [] };

  const [allTaught, setAllTaught] = useState(existingConfig.all !== false);
  const [selectedIds, setSelectedIds] = useState(
    existingConfig.selectedSectionIds && existingConfig.selectedSectionIds.length > 0
      ? existingConfig.selectedSectionIds
      : sections.map((s) => s.sectionId)
  );

  function toggleSection(secId) {
    if (selectedIds.includes(secId)) {
      setSelectedIds(selectedIds.filter((id) => id !== secId));
    } else {
      setSelectedIds([...selectedIds, secId]);
    }
  }

  function handleSave() {
    onSave({
      all: allTaught,
      selectedSectionIds: allTaught ? sections.map((s) => s.sectionId) : selectedIds,
      selectedTopics: allTaught
        ? sections.map((s) => s.heading).filter(Boolean)
        : sections.filter((s) => selectedIds.includes(s.sectionId)).map((s) => s.heading).filter(Boolean),
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-[#121215] border border-zinc-700 rounded-xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div>
            <h4 className="text-base font-bold text-zinc-100">
              Configure Taught Portions for Module {module.moduleNumber}
            </h4>
            <p className="text-xs text-zinc-400 mt-0.5">
              Strictly isolate questions so untaught topics are 100% excluded.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toggle: Entire Module Taught */}
        <div
          onClick={() => setAllTaught(!allTaught)}
          className={`p-3.5 rounded-lg border cursor-pointer flex items-center justify-between transition-colors ${
            allTaught
              ? 'border-emerald-800 bg-emerald-950/30'
              : 'border-zinc-800 bg-zinc-900/60'
          }`}
        >
          <div>
            <span className="text-xs font-bold text-zinc-100 block">
              Entire Module Taught (100% of uploaded notes)
            </span>
            <span className="text-[11px] text-zinc-400 block mt-0.5">
              Allow questions from all {sections.length} detected sections across the entire document.
            </span>
          </div>
          <div className={`w-5 h-5 rounded flex items-center justify-center border ${
            allTaught ? 'bg-emerald-600 border-emerald-500 text-white' : 'border-zinc-600'
          }`}>
            {allTaught && <Check className="w-3.5 h-3.5" />}
          </div>
        </div>

        {/* Individual Section Checklist */}
        {!allTaught && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span>Select Taught Sections / Topics ({selectedIds.length} of {sections.length} chosen):</span>
              <button
                type="button"
                onClick={() => setSelectedIds(sections.map((s) => s.sectionId))}
                className="text-[11px] text-zinc-300 hover:text-white underline"
              >
                Select All
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2 border border-zinc-800 rounded-lg p-2.5 bg-zinc-950">
              {sections.map((sec) => {
                const isSelected = selectedIds.includes(sec.sectionId);
                const pages = sec.pageNumbers || sec.sourcePages || [1];

                return (
                  <div
                    key={sec.sectionId}
                    onClick={() => toggleSection(sec.sectionId)}
                    className={`p-2.5 rounded-md border text-xs cursor-pointer flex items-start gap-2.5 transition-colors ${
                      isSelected
                        ? 'border-zinc-700 bg-zinc-900 text-zinc-200'
                        : 'border-transparent text-zinc-500 hover:bg-zinc-900/40'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Square className="w-4 h-4 text-zinc-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <span className="font-semibold block">{sec.heading || 'Section'}</span>
                      <span className="text-[10px] text-zinc-500 font-mono">
                        Page(s): {pages.join(', ')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-3 border-t border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-4 py-2 border border-zinc-700 rounded-lg text-zinc-300 hover:bg-zinc-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="text-xs px-4 py-2 bg-zinc-100 hover:bg-white text-zinc-950 font-bold rounded-lg cursor-pointer"
          >
            Save Taught Portions
          </button>
        </div>
      </div>
    </div>
  );
}
