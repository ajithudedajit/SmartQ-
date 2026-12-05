import React from 'react';
import { Upload, Layers } from 'lucide-react';
import HeroArtwork from './HeroArtwork';

/**
 * DashboardHero.jsx
 * SmartQ Hero Section:
 * - Left: Editorial typography, description, and action buttons
 * - Right: Complete HTML5 video scene with birds in window, books, laptop, and process panel
 * - Seamless responsive flexbox ensuring the entire video remains fully visible on all screens.
 */
export default function DashboardHero({ onNavigate, userRole = 'teacher' }) {
  const isStudent = userRole === 'student';

  return (
    <section className="relative w-full bg-[#090808] border-b border-[rgba(210,170,150,0.12)]">
      <div className="w-full flex flex-col lg:flex-row items-center justify-between px-3.5 sm:px-6 lg:px-8 py-3 lg:py-0 gap-4">
        {/* Editorial Content (Text & Action Buttons): order-2 on mobile (below image), order-1 on desktop (left) */}
        <div className="z-10 flex flex-col justify-center py-4 lg:py-6 max-w-lg shrink-0 w-full lg:w-auto order-2 lg:order-1">
          {/* Brand Tagline */}
          <div className="flex items-center gap-3 mb-2">
            <span className="text-[11px] font-mono tracking-[0.35em] text-[#F1E7D8] uppercase font-semibold">
              S M A R T Q
            </span>
            <span className="h-[1.5px] w-24 bg-gradient-to-r from-[#C91F32] via-[#C91F32]/60 to-transparent inline-block" />
          </div>

          {/* Hero Display Heading */}
          <h1 className="font-serif tracking-tight text-white leading-[1.05] mb-3">
            <span className="block text-[28px] xs:text-[34px] sm:text-[42px] lg:text-[48px] font-bold text-[#F1E7D8]">
              Your Academic
            </span>
            <span className="block text-[28px] xs:text-[34px] sm:text-[42px] lg:text-[48px] font-bold text-[#EF3445] drop-shadow-[0_0_24px_rgba(239,52,69,0.45)]">
              {isStudent ? 'Learning Studio' : 'Question Studio'}
            </span>
          </h1>

          {/* Supporting Description with Left Accent Bar */}
          <div className="flex items-stretch gap-3 mb-5 max-w-md">
            <div className="w-[3px] bg-[#C91F32] rounded-full shrink-0 shadow-[0_0_8px_rgba(201,31,50,0.6)]" />
            <p className="text-[13px] text-[#B9B0A8] leading-[1.5] font-sans">
              {isStudent
                ? 'Extract syllabus documents, explore structured module topics, and generate concise digital study notes with diagrams.'
                : "Extract, understand, generate and review all aligned with VTU pattern, CO/PO and Bloom's Taxonomy."}
            </p>
          </div>

          {/* Interactive Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Primary CTA */}
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C91F32] via-[#B21B2B] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_0_16px_rgba(201,31,50,0.45),inset_0_1px_1px_rgba(255,255,255,0.25)] text-white text-xs sm:text-sm font-semibold transition-all hover:scale-[1.02] cursor-pointer"
            >
              <Upload className="w-4 h-4 text-white stroke-[2.2]" />
              <span>Upload Study PDF</span>
            </button>

            {/* Secondary CTA */}
            <button
              type="button"
              onClick={() => onNavigate('study')}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#141011]/90 hover:bg-[#1E1718] border border-[rgba(210,170,150,0.3)] hover:border-[rgba(210,170,150,0.5)] shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-[#F1E7D8] text-xs sm:text-sm font-semibold transition-all hover:scale-[1.02] cursor-pointer"
            >
              <Layers className="w-4 h-4 text-[#F1E7D8] stroke-[2]" />
              <span>Open Study Material</span>
            </button>
          </div>
        </div>

        {/* Hero Scene: order-1 on mobile (at top, before text), order-2 on desktop (right) */}
        <div className="flex-1 flex items-center justify-center lg:justify-end min-w-0 w-full py-2 lg:py-0 order-1 lg:order-2">
          <HeroArtwork />
        </div>
      </div>
    </section>
  );
}
