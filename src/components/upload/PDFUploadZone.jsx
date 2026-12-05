import React, { useRef, useState } from 'react';
import {
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { validatePdfFile } from '../../lib/browserExtractor';

/**
 * PDFUploadZone.jsx
 * High-Precision Academic PDF Ingestion Dropzone:
 * - "Browse PDF File" button positioned at top
 * - "Drag and drop PDF files here" heading positioned directly beneath
 * - Supporting description and format tags pill row
 * - Staged file preview card, real-time extraction progress bar, and error alerts
 */
export default function PDFUploadZone({
  file,
  onFile,
  onExtract,
  extracting,
  progress,
  progressMessage,
  error,
  result,
}) {
  const [dragOver, setDragOver] = useState(false);
  const [validationError, setValidationError] = useState(null);
  const inputRef = useRef(null);

  const totalExtractedPages = result?.pages?.length || 0;
  const totalWords = result?.pages
    ? result.pages.reduce((acc, p) => acc + (p.wordCount || 0), 0)
    : 0;

  function handleFiles(files) {
    const f = files[0];
    if (!f) return;
    const validation = validatePdfFile(f);
    if (!validation.valid) {
      setValidationError(validation.error);
      return;
    }
    setValidationError(null);
    onFile(f);
  }

  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  }

  function onInputChange(e) {
    handleFiles(e.target.files);
    e.target.value = '';
  }

  return (
    <div className="space-y-4 select-none">
      {/* Main Drag & Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`relative w-full rounded-[22px] border-2 border-dashed overflow-hidden flex flex-col items-center justify-center min-h-[415px] p-5 sm:p-8 md:p-12 text-center transition-all duration-300 ${
          dragOver
            ? 'border-[#EF3445] bg-[#221013] shadow-[0_0_40px_rgba(239,52,69,0.4)] scale-[1.01]'
            : 'border-[#C91F32]/75 hover:border-[#EF3445] bg-gradient-to-b from-[#140D0E] via-[#100A0B] to-[#0D0708] shadow-[0_12px_40px_rgba(0,0,0,0.75)]'
        }`}
      >
        {/* Subtle Ambient Wave Graphic in Lower Third */}
        <div
          className="absolute inset-x-0 bottom-0 h-[140px] pointer-events-none opacity-20 mix-blend-screen bg-bottom bg-repeat-x bg-contain"
          style={{
            backgroundImage: `url('/uploadpdfdesign/hero-of-pdfupload.png')`,
          }}
        />

        {/* Radial Ambient Red Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#C91F32]/10 blur-[90px] rounded-full pointer-events-none" />

        {/* Center Content */}
        <div className="relative z-10 flex flex-col items-center w-full max-w-xl">
          {/* 1. Browse PDF File Action Button (Placed at the top in place of image) */}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex items-center gap-2.5 px-6 sm:px-8 py-3 sm:py-3.5 rounded-xl bg-gradient-to-r from-[#C91F32] via-[#B21B2B] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_22px_rgba(201,31,50,0.55),inset_0_1px_1px_rgba(255,255,255,0.25)] text-white text-xs sm:text-sm font-semibold transition-all hover:scale-[1.02] active:scale-[0.99] cursor-pointer mb-5"
          >
            <FileText className="w-4 h-4 text-white stroke-[2.2]" />
            <span>Browse PDF File</span>
          </button>

          {/* Hidden File Picker Input */}
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={onInputChange}
          />

          {/* 2. Drag & Drop Heading */}
          <h2 className="text-xl sm:text-[23px] font-bold text-white tracking-tight font-sans mb-1.5">
            Drag and drop PDF files here
          </h2>

          {/* 3. Supporting Description */}
          <p className="text-xs sm:text-[13px] text-[#B9B0A8] font-sans max-w-md mb-4 leading-relaxed">
            Supports course notes, curriculum outlines, and exam question banks (up to 100 MB)
          </p>

          {/* 4. Format Chips Pill Row */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-[#1A1112] border border-[rgba(210,170,150,0.15)] text-[11px] font-medium text-[#F1E7D8]">
              .PDF Document
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#1A1112] border border-[rgba(210,170,150,0.15)] text-[11px] font-medium text-[#F1E7D8]">
              VTU Syllabus Notes
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#1A1112] border border-[rgba(210,170,150,0.15)] text-[11px] font-medium text-[#F1E7D8]">
              Question Banks
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#1A1112] border border-[rgba(210,170,150,0.15)] text-[11px] font-medium text-[#B9B0A8]">
              Up to 100 MB
            </span>
          </div>

          {/* Staged File Information Card */}
          {file && (
            <div className="mt-6 w-full max-w-md p-4 rounded-xl bg-[#1A1113]/95 backdrop-blur-md border border-[rgba(210,170,150,0.24)] shadow-[0_6px_20px_rgba(0,0,0,0.7)] flex items-center justify-between text-left transition-all">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[#2E1015] border border-[#C91F32]/60 flex items-center justify-center text-[#EF3445] shrink-0 font-mono text-xs font-bold shadow-inner">
                  PDF
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-[#F1E7D8] truncate max-w-[200px] sm:max-w-xs">
                    {file.name}
                  </div>
                  <div className="text-[11px] text-[#B9B0A8] flex items-center gap-2.5 mt-0.5">
                    <span>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                    {totalExtractedPages > 0 && (
                      <span className="text-[#19B978] font-medium">· {totalExtractedPages} Pages Extracted</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#0E1E17] border border-[#19B978]/40 text-[#19B978] flex items-center gap-1 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#19B978]" />
                  Staged
                </span>
              </div>
            </div>
          )}

          {/* Validation or API Error Banners */}
          {(validationError || error) && (
            <div className="mt-4 p-3.5 rounded-xl bg-[#3B1016]/90 backdrop-blur-md border border-[#EF3445]/60 text-xs text-[#F1E7D8] flex items-center gap-2.5 max-w-md text-left shadow-lg">
              <AlertCircle className="w-4 h-4 text-[#EF3445] shrink-0" />
              <span className="leading-snug">{validationError || error}</span>
            </div>
          )}
        </div>
      </div>

      {/* Extraction In-Progress Progress Bar */}
      {extracting && (
        <div className="p-5 rounded-2xl bg-[#140E0F] border border-[rgba(210,170,150,0.22)] space-y-3 shadow-xl">
          <div className="flex items-center justify-between text-xs font-sans">
            <div className="flex items-center gap-2.5 text-[#F1E7D8] font-medium">
              <Loader2 className="w-4 h-4 animate-spin text-[#EF3445]" />
              <span>{progressMessage || 'Processing academic document through extraction engine...'}</span>
            </div>
            <span className="font-mono text-[#EF3445] font-bold text-sm">
              {progress !== null ? `${progress}%` : 'Working...'}
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-[#0D0B0B] border border-[#292022] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#C91F32] to-[#EF3445] transition-all duration-300 shadow-[0_0_12px_#EF3445]"
              style={{ width: `${progress || 15}%` }}
            />
          </div>
        </div>
      )}

      {/* Extracted Document Summary Pill */}
      {result && !extracting && (
        <div className="p-4 rounded-xl bg-[#0B1511] border border-[#19B978]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#19B978] shrink-0" />
            <div>
              <div className="text-xs font-semibold text-white">
                Extraction Complete &amp; Syllabus Indexed
              </div>
              <div className="text-[11px] text-[#B9B0A8] mt-0.5">
                {totalExtractedPages} pages parsed · {totalWords.toLocaleString()} words indexed
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onExtract}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#14261F] hover:bg-[#1C362C] border border-[#19B978]/40 text-[#19B978] text-xs font-semibold cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Re-Extract</span>
          </button>
        </div>
      )}
    </div>
  );
}
