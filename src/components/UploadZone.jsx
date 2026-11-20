/**
 * UploadZone.jsx
 * Professional PDF Upload Dropzone for SmartQ
 * Clean, high-contrast academic cockpit design.
 */
import { useRef, useState } from 'react';
import { Upload, FileText, CheckCircle2, ShieldCheck, AlertCircle } from 'lucide-react';
import { validatePdfFile } from '../lib/browserExtractor';

export default function UploadZone({ onFile }) {
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  function handleFiles(files) {
    const file = files[0];
    if (!file) return;
    const validation = validatePdfFile(file);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }
    setError(null);
    onFile(file);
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
    <div className="w-full flex flex-col items-center gap-4">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload PDF Syllabus & Lecture Notes"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`
          w-full relative overflow-hidden rounded-lg p-10 text-center cursor-pointer
          transition-all duration-200 select-none group border
          ${
            dragOver
              ? 'border-[#A31C1B] bg-[#1f1f1f] shadow-xl'
              : 'border-[#292929] bg-[#171717] hover:border-[#383838] hover:bg-[#1c1c1c]'
          }
        `}
      >
        <div className="relative z-10 flex flex-col items-center">
          {/* Upload Icon Container */}
          <div
            className={`w-14 h-14 rounded-md flex items-center justify-center mb-4 transition-colors border ${
              dragOver
                ? 'bg-[#A31C1B] text-white border-[#A31C1B]'
                : 'bg-[#1f1f1f] text-[#A1A1AA] border-[#292929] group-hover:text-white group-hover:border-[#383838]'
            }`}
          >
            <Upload className="w-6 h-6" />
          </div>

          <h3 className="text-base font-semibold text-white tracking-tight">
            Drag and drop academic syllabus notes (PDF)
          </h3>

          <p className="mt-1.5 text-xs text-[#A1A1AA] max-w-md leading-relaxed">
            Upload course notes or reference textbooks. SmartQ automatically indexes modules, parses
            formulas, and prepares verified assessment data.
          </p>

          {/* Academic Verification Badges */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium bg-[#111111] text-[#A1A1AA] border border-[#292929]">
              <FileText className="w-3.5 h-3.5 text-[#A1A1AA]" />
              PDF up to 100 MB
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium bg-[#06110C] text-[#FFFFFF] border border-[#14281f]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
              Digital &amp; Scanned Notes
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium bg-[#111111] text-[#A1A1AA] border border-[#292929]">
              <ShieldCheck className="w-3.5 h-3.5 text-white" />
              Lossless PyMuPDF + RapidOCR
            </span>
          </div>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={onInputChange}
      />

      {error && (
        <div className="p-3 bg-[#661211]/30 border border-[#A31C1B]/40 rounded-md text-xs text-red-200 flex items-center gap-2 w-full">
          <AlertCircle className="w-4 h-4 text-[#A31C1B] shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}