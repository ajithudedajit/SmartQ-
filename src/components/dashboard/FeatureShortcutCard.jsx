import React from 'react';
import { ArrowRight } from 'lucide-react';

/**
 * FeatureShortcutCard.jsx
 * Reusable card for the 5-column dashboard feature row:
 * - Upload PDF (Active default with crimson neon border & glow)
 * - Simple Notes
 * - Question Paper
 * - MCQ Practice
 * - CO / PO Mapping
 */
export default function FeatureShortcutCard({
  id,
  title,
  subtitle,
  icon: Icon,
  isActive = false,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative w-full h-[126px] p-5 rounded-2xl flex flex-col justify-between text-left transition-all duration-200 cursor-pointer overflow-hidden group select-none ${
        isActive
          ? 'bg-gradient-to-br from-[#2D0B12] via-[#1B0F12] to-[#120B0D] border-2 border-[#EF3445] shadow-[0_0_20px_rgba(239,52,69,0.45),inset_0_0_14px_rgba(239,52,69,0.2)]'
          : 'bg-gradient-to-br from-[#181314] to-[#110D0E] border border-[rgba(210,170,150,0.18)] hover:border-[rgba(239,52,69,0.55)] hover:shadow-[0_0_14px_rgba(201,31,50,0.25)]'
      }`}
    >
      {/* Background Wireframe Curves */}
      <svg
        className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity ${
          isActive ? 'opacity-60' : 'opacity-25 group-hover:opacity-40'
        }`}
        preserveAspectRatio="none"
        viewBox="0 0 260 130"
      >
        <path
          d="M0,35 Q130,5 260,115"
          fill="none"
          stroke={isActive ? '#EF3445' : '#B9B0A8'}
          strokeWidth="0.8"
        />
        <path
          d="M0,45 Q130,15 260,125"
          fill="none"
          stroke={isActive ? '#EF3445' : '#B9B0A8'}
          strokeWidth="0.6"
          opacity="0.7"
        />
        <path
          d="M0,55 Q130,25 260,135"
          fill="none"
          stroke={isActive ? '#EF3445' : '#B9B0A8'}
          strokeWidth="0.4"
          opacity="0.4"
        />
      </svg>

      {/* Top: Icon */}
      <div className="relative z-10">
        <Icon
          className={`w-7 h-7 stroke-[1.8] transition-transform duration-200 group-hover:scale-105 ${
            isActive ? 'text-white' : 'text-[#F1E7D8]'
          }`}
        />
      </div>

      {/* Bottom: Text Content */}
      <div className="relative z-10 flex items-end justify-between w-full gap-2">
        <div className="min-w-0 flex-1">
          <h3
            className={`text-[14px] sm:text-[15px] font-bold leading-tight truncate ${
              isActive ? 'text-white' : 'text-[#F1E7D8] group-hover:text-white'
            }`}
          >
            {title}
          </h3>
          <p className="text-[11px] sm:text-[12px] text-[#B9B0A8] leading-tight mt-1 truncate">
            {subtitle}
          </p>
        </div>

        {/* Arrow (shown on active card or on hover) */}
        {isActive ? (
          <ArrowRight className="w-4 h-4 text-white stroke-[2.2] shrink-0" />
        ) : (
          <ArrowRight className="w-4 h-4 text-[#B9B0A8] opacity-0 group-hover:opacity-100 transition-opacity stroke-[2] shrink-0" />
        )}
      </div>
    </button>
  );
}
