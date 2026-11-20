/**
 * PageViewer.jsx
 * Split-pane inspection workspace for comparing original PDF canvas page
 * alongside extracted, lossless text with inline editing capabilities.
 */
import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Edit3,
  Save,
  X,
  FileText,
  Loader2,
  Image as ImageIcon,
} from 'lucide-react';
import { renderPagePreview } from '../lib/browserExtractor';

const STATUS_STYLES = {
  ok: 'bg-[#06110C] text-[#10B981] border-[#14281f]',
  low_content: 'bg-[#111111] text-[#F59E0B] border-[#292929]',
  scanned_no_ocr: 'bg-[#661211]/30 text-red-300 border-[#A31C1B]/50',
  encoding_issue: 'bg-[#111111] text-[#F59E0B] border-[#292929]',
  ocr: 'bg-[#1f1f1f] text-white border-[#292929]',
  hybrid: 'bg-[#1f1f1f] text-white border-[#292929]',
  error: 'bg-[#661211]/40 text-red-200 border-[#A31C1B]',
};

const STATUS_LABELS = {
  ok: 'Digital Native Text',
  low_content: 'Concise Content',
  scanned_no_ocr: 'Scanned (No OCR)',
  encoding_issue: 'Font Encoding Anomaly',
  ocr: 'Scanned RapidOCR',
  hybrid: 'Hybrid (Native + OCR)',
  error: 'Extraction Warning',
};

const METHOD_LABELS = {
  pymupdf: 'PyMuPDF Native',
  rapidocr: 'RapidOCR Engine',
  browser_pdfjs: 'PDF.js Browser',
  hybrid: 'PyMuPDF + RapidOCR',
};

function PageContent({ file, page, onTextChange }) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(page.text ?? '');
  const textareaRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    renderPagePreview(file, page.pageNumber, 1.5).then((url) => {
      if (!cancelled) {
        setPreviewUrl(url);
        setPreviewLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [file, page.pageNumber]);

  function handleCopy() {
    const text = editing ? editText : page.text;
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function handleSaveEdit() {
    onTextChange(page.pageNumber, editText);
    setEditing(false);
  }

  function handleCancelEdit() {
    setEditText(page.text ?? '');
    setEditing(false);
  }

  return (
    <div className="space-y-4">
      {/* Page telemetry pills */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded font-medium border ${
            STATUS_STYLES[page.status] || STATUS_STYLES.ok
          }`}
        >
          {STATUS_LABELS[page.status] || page.status}
        </span>

        {page.method && (
          <span className="px-2.5 py-0.5 rounded font-mono text-[11px] bg-[#111111] text-[#A1A1AA] border border-[#292929]">
            {METHOD_LABELS[page.method] || page.method}
          </span>
        )}

        <span className="px-2.5 py-0.5 rounded font-mono text-[11px] bg-[#111111] text-[#A1A1AA] border border-[#292929]">
          {page.wordCount ?? 0} Words
        </span>

        {page.edited && (
          <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-[#A31C1B]/20 text-red-200 border border-[#A31C1B]/40">
            Edited
          </span>
        )}
      </div>

      {/* Split inspection layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left pane: Canvas PDF page render */}
        <div className="rounded-lg border border-[#292929] bg-[#111111] overflow-hidden flex flex-col">
          <div className="px-4 py-2 border-b border-[#292929] bg-[#171717] flex items-center justify-between text-xs text-[#A1A1AA]">
            <span className="font-semibold flex items-center gap-1.5 text-white">
              <ImageIcon className="w-3.5 h-3.5 text-[#A31C1B]" />
              Original Page Canvas
            </span>
            <span className="font-mono text-[11px]">Page {page.pageNumber}</span>
          </div>

          <div className="p-4 flex-1 flex items-center justify-center min-h-[420px] bg-[#111111] overflow-auto">
            {previewLoading && (
              <div className="flex flex-col items-center gap-2 text-xs text-[#A1A1AA]">
                <Loader2 className="w-5 h-5 animate-spin text-[#A31C1B]" />
                <span>Rendering Page Viewport...</span>
              </div>
            )}

            {previewUrl && (
              <img
                src={previewUrl}
                alt={`Page ${page.pageNumber} visual`}
                className="max-h-[500px] w-auto rounded shadow-sm border border-[#292929] object-contain"
              />
            )}
          </div>
        </div>

        {/* Right pane: Extracted text */}
        <div className="rounded-lg border border-[#292929] bg-[#171717] overflow-hidden flex flex-col">
          <div className="px-4 py-2 border-b border-[#292929] bg-[#111111] flex items-center justify-between text-xs">
            <span className="font-semibold flex items-center gap-1.5 text-white">
              <FileText className="w-3.5 h-3.5 text-[#A31C1B]" />
              Extracted Content
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="sq-btn-ghost text-xs py-1 px-2.5 cursor-pointer"
                title="Copy text"
              >
                {copied ? <Check className="w-3 h-3 text-[#10B981]" /> : <Copy className="w-3 h-3" />}
                <span className="text-[11px]">{copied ? 'Copied' : 'Copy'}</span>
              </button>

              {!editing ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditText(page.text ?? '');
                    setEditing(true);
                  }}
                  className="sq-btn-ghost text-xs py-1 px-2.5 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span className="text-[11px]">Edit</span>
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    className="sq-btn-red text-xs py-1 px-2.5 cursor-pointer"
                  >
                    <Save className="w-3 h-3" />
                    <span className="text-[11px]">Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="sq-btn-ghost text-xs py-1 px-2 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="p-4 flex-1 bg-[#171717]">
            {editing ? (
              <textarea
                ref={textareaRef}
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                rows={16}
                className="w-full h-full min-h-[380px] p-3 rounded bg-[#111111] border border-[#292929] text-white text-xs font-mono leading-relaxed outline-none focus:border-[#A31C1B] resize-none"
              />
            ) : (
              <div className="text-xs text-[#A1A1AA] leading-relaxed whitespace-pre-wrap font-sans max-h-[500px] overflow-y-auto pr-2">
                {page.text || (
                  <span className="text-[#71717A] italic">No text extracted on this page.</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PageViewer({
  file,
  pages,
  currentPage,
  onPageChange,
  onTextChange,
}) {
  if (!pages || pages.length === 0) return null;

  const total = pages.length;
  const current = Math.min(Math.max(currentPage, 1), total);
  const activePage = pages[current - 1] || pages[0];

  return (
    <div className="sq-card p-5 space-y-4 bg-[#171717]">
      {/* Paginator header */}
      <div className="flex items-center justify-between pb-3 border-b border-[#292929]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-[#111111] border border-[#292929] rounded p-0.5">
            <button
              type="button"
              onClick={() => onPageChange(current - 1)}
              disabled={current <= 1}
              className="p-1 rounded text-[#A1A1AA] hover:text-white disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onPageChange(current + 1)}
              disabled={current >= total}
              className="p-1 rounded text-[#A1A1AA] hover:text-white disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <span className="text-xs font-mono text-[#A1A1AA]">
            Page <strong className="text-white">{current}</strong> of{' '}
            <strong className="text-white">{total}</strong>
          </span>
        </div>
      </div>

      <PageContent
        file={file}
        page={activePage}
        onTextChange={onTextChange}
      />
    </div>
  );
}