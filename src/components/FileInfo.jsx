/**
 * FileInfo.jsx
 * Displays clean metadata about the loaded PDF in an executive card.
 */
import { FileText, Layers, HardDrive, Trash2, CheckCircle2 } from 'lucide-react';

export default function FileInfo({ file, metadata, onClear }) {
  if (!file) return null;

  const sizeMB = (file.size / 1024 / 1024).toFixed(2);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#292929] bg-[#171717] p-4 shadow-sm">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-10 h-10 rounded bg-[#1f1f1f] text-white flex items-center justify-center shrink-0 border border-[#292929]">
          <FileText className="w-5 h-5 text-[#A31C1B]" />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-white text-sm truncate max-w-sm sm:max-w-md">
              {file.name}
            </h4>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#10B981] bg-[#06110C] border border-[#14281f] px-2 py-0.5 rounded">
              <CheckCircle2 className="w-3 h-3" />
              Document Loaded
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A1A1AA] mt-1 font-mono">
            <span className="flex items-center gap-1">
              <HardDrive className="w-3.5 h-3.5 text-[#71717A]" />
              {sizeMB} MB
            </span>

            {metadata?.totalPages && (
              <span className="flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-[#71717A]" />
                {metadata.totalPages} Pages
              </span>
            )}

            {metadata?.title && (
              <span className="text-zinc-300 italic truncate max-w-[200px]">
                &ldquo;{metadata.title}&rdquo;
              </span>
            )}

            {metadata?.extractor && (
              <span className="text-[#A1A1AA] font-mono text-[11px]">
                via {metadata.extractor}
              </span>
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onClear}
        className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium text-[#A1A1AA] hover:text-white border border-[#292929] hover:border-[#A31C1B] bg-[#111111] hover:bg-[#661211]/30 transition-colors cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        Remove Document
      </button>
    </div>
  );
}