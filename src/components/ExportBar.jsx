/**
 * ExportBar.jsx
 * Extracted Notes TXT & JSON export actions with clean academic bar.
 */
import { FileText, Code } from 'lucide-react';
import { downloadAsTxt, downloadAsJson } from '../lib/exportUtils';

export default function ExportBar({ result, file }) {
  if (!result) return null;

  const baseName = file?.name?.replace(/\.pdf$/i, '') || 'extracted_notes';

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#292929] bg-[#171717] px-4 py-3 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-white">
          Export Extracted Notes:
        </span>
        <span className="text-[11px] text-[#A1A1AA] font-mono">
          ({result.pages?.length || 0} pages indexed)
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => downloadAsTxt(result.pages, `${baseName}.txt`)}
          className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 text-[#A31C1B]" />
          <span>Download Plain Text (.txt)</span>
        </button>

        <button
          type="button"
          onClick={() => downloadAsJson(result, `${baseName}.json`)}
          className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
        >
          <Code className="w-3.5 h-3.5 text-[#A31C1B]" />
          <span>Download JSON Structure (.json)</span>
        </button>
      </div>
    </div>
  );
}