import React from 'react';

/**
 * UploadPDFHero.jsx
 * SmartQ Upload PDFs Hero Section:
 * - Unified panoramic banner eliminating awkward empty gaps.
 * - Left: Glowing vertical crimson accent bar, Heading "Upload Study PDFs" (with crimson "PDFs"),
 *         academic description, and feature highlight pills.
 * - Center & Right: Stretched flowing crimson wave artwork and glowing red PDF illustration
 *         (/uploadpdfdesign/hero-of-pdfupload.png) filling the space smoothly next to the text.
 */
export default function UploadPDFHero() {
  return (
    <section className="relative w-full overflow-hidden rounded-2xl bg-gradient-to-r from-[#140C0D] via-[#100809] to-[#0A0707] border border-[rgba(210,170,150,0.14)] p-4 sm:p-7 shadow-[0_8px_32px_rgba(0,0,0,0.7)] select-none">
      {/* Background Ambient Crimson Illumination */}
      <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-96 h-40 bg-[#C91F32]/15 blur-[60px] rounded-full pointer-events-none" />

      {/* Hero Content Grid: Left Text + Right Stretched Artwork */}
      <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6 w-full">
        {/* Left Column: Heading, Subtitle & Metadata Badges (order-2 on mobile, order-1 on desktop) */}
        <div className="flex flex-col max-w-xl shrink-0 w-full lg:w-auto order-2 lg:order-1">
          {/* Header Title with Glowing Vertical Accent */}
          <div className="flex items-center gap-3 mb-2">
            <div className="w-[3px] h-8 sm:h-9 rounded-full bg-[#EF3445] shadow-[0_0_14px_rgba(239,52,69,0.9)] shrink-0" />
            <h1 className="text-xl sm:text-3xl lg:text-[34px] font-bold text-white tracking-tight font-sans">
              Upload Study <span className="text-[#EF3445] drop-shadow-[0_0_16px_rgba(239,52,69,0.6)]">PDFs</span>
            </h1>
          </div>

          {/* Academic Ingestion Description */}
          <p className="text-xs sm:text-[13px] text-[#B9B0A8] leading-relaxed pl-4 font-sans max-w-lg mb-4">
            Add subject notes, syllabus or previous year papers to extract content and generate
            VTU-pattern questions, quizzes and CO/PO mapping.
          </p>

          {/* Quick Capability Pills - Aligned with SmartQ Identity */}
          <div className="flex flex-wrap items-center gap-2 pl-4">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1A1012] border border-[rgba(210,170,150,0.18)] text-[11px] font-medium text-[#F1E7D8]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#EF3445]" />
              VTU 2022 Scheme Aligned
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1A1012] border border-[rgba(210,170,150,0.18)] text-[11px] font-medium text-[#B9B0A8]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#19B978]" />
              PyMuPDF High-Speed OCR
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1A1012] border border-[rgba(210,170,150,0.18)] text-[11px] font-medium text-[#B9B0A8]">
              Multi-Module Auto-Detect
            </span>
          </div>
        </div>

        {/* Stretched Artwork: order-1 on mobile (above text), order-2 on desktop (right) */}
        <div className="relative flex-1 w-full lg:w-auto h-[130px] xs:h-[160px] sm:h-[180px] lg:h-[195px] flex items-center justify-center overflow-hidden pointer-events-none select-none rounded-xl order-1 lg:order-2">
          <img
            src="/uploadpdfdesign/hero-of-pdfupload.png"
            alt="Upload PDF Illustration"
            className="w-full h-full object-cover object-center mix-blend-screen drop-shadow-[0_0_24px_rgba(201,31,50,0.4)] pointer-events-none select-none"
          />
        </div>
      </div>
    </section>
  );
}
