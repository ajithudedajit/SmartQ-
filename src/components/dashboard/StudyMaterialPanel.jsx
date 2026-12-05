import React from 'react';
import { Layers, MoreVertical, ChevronDown, Folder, Check, ArrowRight, BookOpen } from 'lucide-react';

/**
 * StudyMaterialPanel.jsx
 * Bottom Panel 1:
 * - Header: Layers icon, "Study Material", "View All ->" button
 * - Staged Document Card with smartq-pdf-illustration.png
 * - Module Accordion Items with green "Extracted" pills
 * - Empty state support when no document has been staged
 */
export default function StudyMaterialPanel({ onNavigate, file, normalizedDoc, userRole = 'teacher' }) {
  const isStudent = userRole === 'student';
  const hasDoc = Boolean(file || normalizedDoc);

  // If in student mode and no document has been uploaded yet, show clear empty state
  if (isStudent && !hasDoc) {
    return (
      <div className="bg-[#141011] border border-[rgba(210,170,150,0.18)] rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between min-h-[305px] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[rgba(210,170,150,0.1)]">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-[#F1E7D8] stroke-[2] shrink-0" />
            <h2 className="font-serif text-[17px] sm:text-[18px] font-bold text-[#F1E7D8] tracking-tight">
              Study Material
            </h2>
          </div>
        </div>

        {/* Clean Empty State */}
        <div className="flex flex-col items-center justify-center text-center p-3 space-y-2 flex-1">
          <div className="w-12 h-12 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.18)] flex items-center justify-center text-[#B9B0A8]">
            <BookOpen className="w-6 h-6 text-[#EF3445]" />
          </div>
          <div>
            <div className="text-xs font-semibold text-white">No Study Material Uploaded Yet</div>
            <p className="text-[11px] text-[#B9B0A8] max-w-[240px] mx-auto mt-1 leading-relaxed">
              Upload your lecture notes or syllabus PDF to organize topics and modules.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] text-white text-xs font-semibold cursor-pointer shadow-xs transition-all"
          >
            Upload Study PDF
          </button>
        </div>
      </div>
    );
  }

  // If modules were extracted by the user, use them; otherwise use reference defaults
  const modules =
    normalizedDoc?.availableModules && normalizedDoc.availableModules.length > 0
      ? normalizedDoc.availableModules.slice(0, 3).map((m, idx) => ({
          id: m.moduleNumber || idx + 1,
          name: m.title ? `Module ${m.moduleNumber || idx + 1} – ${m.title}` : `Module ${idx + 1}`,
          extracted: true,
        }))
      : [
          { id: 1, name: 'Module 1 – Introduction', extracted: true },
          { id: 2, name: 'Module 2 – Core Concepts', extracted: true },
          { id: 3, name: 'Module 3 – Advanced Topics', extracted: true },
        ];

  const docTitle = file?.name || 'BCS502_Notes.pdf';
  const docSize = file ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : '14.6 MB';
  const uploadDate = file ? 'Uploaded Today' : 'Uploaded: Nov 09, 2026';

  return (
    <div className="bg-[#141011] border border-[rgba(210,170,150,0.18)] rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between min-h-[305px] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[rgba(210,170,150,0.1)]">
        <div className="flex items-center gap-2.5">
          <Layers className="w-5 h-5 text-[#F1E7D8] stroke-[2] shrink-0" />
          <h2 className="font-serif text-[17px] sm:text-[18px] font-bold text-[#F1E7D8] tracking-tight">
            Study Material
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('study')}
          className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#240B10] border border-[rgba(239,52,69,0.5)] hover:border-[#EF3445] text-[11px] sm:text-[12px] font-medium text-[#F1E7D8] transition-colors cursor-pointer shrink-0"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#EF3445] shrink-0" />
        </button>
      </div>

      {/* Main File Representation */}
      <div className="flex items-center justify-between py-2 px-1 gap-2">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <img
            src="/design-assets/smartq-pdf-illustration.png"
            alt="PDF Document"
            className="w-10 h-9 sm:w-11 sm:h-10 object-contain shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h4
              className="text-[13px] sm:text-[14px] font-bold text-white leading-snug truncate"
              title={docTitle}
            >
              {docTitle}
            </h4>
            <p className="text-[10.5px] sm:text-[11px] text-[#B9B0A8] mt-0.5 truncate">
              {uploadDate} <span className="mx-1 text-[rgba(210,170,150,0.4)]">|</span> {docSize}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="p-1 text-[#B9B0A8] hover:text-white transition-colors cursor-pointer shrink-0"
          title="Document Actions"
          onClick={() => onNavigate('study')}
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      {/* Module Rows */}
      <div className="space-y-2 mt-1">
        {modules.map((m) => (
          <div
            key={m.id}
            onClick={() => onNavigate('study')}
            className="w-full flex items-center justify-between gap-2 sm:gap-3 px-3 py-2 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.08)] hover:border-[rgba(210,170,150,0.22)] transition-colors cursor-pointer group overflow-hidden"
          >
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
              <ChevronDown className="w-3.5 h-3.5 text-[#B9B0A8] group-hover:text-white transition-colors shrink-0" />
              <Folder className="w-4 h-4 text-[#EF3445] stroke-[1.8] shrink-0" />
              <span
                className="text-[12px] sm:text-[12.5px] font-medium text-[#F1E7D8] group-hover:text-white truncate block min-w-0"
                title={m.name}
              >
                {m.name}
              </span>
            </div>

            <div className="shrink-0 inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full bg-[#0D2418] border border-[rgba(25,185,120,0.35)] text-[#19B978] text-[10.5px] sm:text-[11px] font-semibold whitespace-nowrap">
              <Check className="w-3 h-3 stroke-[3] shrink-0" />
              <span>Extracted</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
