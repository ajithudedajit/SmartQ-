import React from 'react';

/**
 * VTUIngestionProtocol.jsx
 * SmartQ Informational Bottom Panel:
 * - Circular crimson (i) icon
 * - Heading: "VTU Ingestion Protocol"
 * - Subtle vertical divider
 * - Description: "Uploaded materials are segmented into distinct curriculum modules.
 *                 Text, formulas, and section headings are normalized strictly without external web synthesis."
 * - Dark background with thin crimson border matching approved reference.
 */
export default function VTUIngestionProtocol() {
  return (
    <div className="w-full rounded-[16px] bg-[#12090B] border border-[rgba(201,31,50,0.35)] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 shadow-[0_4px_20px_rgba(0,0,0,0.5)] select-none">
      {/* Left: Circular Crimson (i) Icon & Heading */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Circular (i) icon with thin crimson ring */}
        <div className="w-8 h-8 rounded-full border border-[#EF3445]/80 flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(239,52,69,0.35)]">
          <span className="font-serif italic font-bold text-sm text-[#EF3445]">i</span>
        </div>

        <h3 className="text-sm font-bold text-[#F1E7D8] tracking-tight font-sans whitespace-nowrap">
          VTU Ingestion Protocol
        </h3>
      </div>

      {/* Subtle vertical divider on desktop */}
      <div className="hidden sm:block h-6 w-px bg-[rgba(210,170,150,0.2)] shrink-0" />

      {/* Right: Academic normalization description */}
      <p className="text-xs text-[#B9B0A8] leading-relaxed font-sans">
        Uploaded materials are segmented into distinct curriculum modules. Text, formulas, and
        section headings are normalized strictly without external web synthesis.
      </p>
    </div>
  );
}
