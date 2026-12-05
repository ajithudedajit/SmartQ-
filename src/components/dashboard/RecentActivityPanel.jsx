import React from 'react';
import { Clock, FileText, Layers, ArrowRight } from 'lucide-react';

/**
 * RecentActivityPanel.jsx
 * Bottom Panel 2:
 * - Header: Clock icon, "Recent Activity", "View All ->" button
 * - Glowing crimson vertical timeline with milestone nodes
 * - Displays 3 recent assessment & extraction actions
 */
export default function RecentActivityPanel({ onNavigate, file, userRole = 'teacher' }) {
  const isStudent = userRole === 'student';

  if (isStudent && !file) {
    return (
      <div className="bg-[#141011] border border-[rgba(210,170,150,0.18)] rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between min-h-[305px] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[rgba(210,170,150,0.1)]">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-[#F1E7D8] stroke-[2] shrink-0" />
            <h2 className="font-serif text-[17px] sm:text-[18px] font-bold text-[#F1E7D8] tracking-tight">
              Recent Activity
            </h2>
          </div>
        </div>

        {/* Clean Empty State */}
        <div className="flex flex-col items-center justify-center text-center p-3 space-y-2 flex-1">
          <div className="w-12 h-12 rounded-xl bg-[#1B1516] border border-[rgba(210,170,150,0.18)] flex items-center justify-center text-[#B9B0A8]">
            <Clock className="w-6 h-6 text-[#EF3445]" />
          </div>
          <div>
            <div className="text-xs font-semibold text-white">No Recent Activity</div>
            <p className="text-[11px] text-[#B9B0A8] max-w-[240px] mx-auto mt-1 leading-relaxed">
              Uploaded PDFs and generated notes will populate your activity timeline here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="px-4 py-1.5 rounded-xl bg-[#1B1516] hover:bg-[#251D1F] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] text-xs font-medium cursor-pointer transition-colors"
          >
            Start with PDF Upload
          </button>
        </div>
      </div>
    );
  }

  const activities = isStudent
    ? [
        {
          id: 1,
          icon: FileText,
          title: 'PDF extracted',
          desc: file?.name || 'Academic Notes.pdf',
          time: 'Recently',
          target: 'upload',
        },
        {
          id: 2,
          icon: Layers,
          title: 'Study material organized',
          desc: 'Syllabus modules mapped',
          time: 'Recently',
          target: 'study',
        },
        {
          id: 3,
          icon: FileText,
          title: 'Simple notes generator',
          desc: 'Ready for digital study notes',
          time: 'Recently',
          target: 'notes',
        },
      ]
    : [
        {
          id: 1,
          icon: FileText,
          title: 'PDF extracted',
          desc: file?.name || 'BCS502_Notes.pdf',
          time: '3 min ago',
          target: 'upload',
        },
        {
          id: 2,
          icon: Layers,
          title: 'Notes generated',
          desc: 'Module 1 – 5 topics',
          time: '8 min ago',
          target: 'notes',
        },
        {
          id: 3,
          icon: FileText,
          title: 'Question paper created',
          desc: 'VTU Final – 5 questions',
          time: '15 min ago',
          target: 'questions',
        },
      ];

  return (
    <div className="bg-[#141011] border border-[rgba(210,170,150,0.18)] rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col justify-between min-h-[305px] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[rgba(210,170,150,0.1)]">
        <div className="flex items-center gap-2.5">
          <Clock className="w-5 h-5 text-[#F1E7D8] stroke-[2] shrink-0" />
          <h2 className="font-serif text-[17px] sm:text-[18px] font-bold text-[#F1E7D8] tracking-tight">
            Recent Activity
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('export')}
          className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#240B10] border border-[rgba(239,52,69,0.5)] hover:border-[#EF3445] text-[11px] sm:text-[12px] font-medium text-[#F1E7D8] transition-colors cursor-pointer shrink-0"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#EF3445]" />
        </button>
      </div>

      {/* Timeline List */}
      <div className="relative flex flex-col justify-between flex-1 pt-3 pb-1 pl-4 gap-3">
        {/* Continuous Glowing Red Timeline Line */}
        <div className="absolute left-[20px] top-4 bottom-4 w-[2px] bg-[#EF3445] shadow-[0_0_8px_#EF3445]" />

        {activities.map((item, index) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              onClick={() => onNavigate(item.target)}
              className="relative flex items-center justify-between gap-2 group cursor-pointer"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                {/* Milestone Node on Red Line */}
                <div className="absolute -left-[18px] w-2.5 h-2.5 rounded-full bg-white border-2 border-[#EF3445] shadow-[0_0_8px_#EF3445] z-10 shrink-0" />

                {/* Circular Icon Container */}
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-[#4A1016] to-[#1F080B] border border-[rgba(239,52,69,0.5)] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(201,31,50,0.3)] group-hover:scale-105 transition-transform">
                  <Icon className="w-4 h-4 text-[#F1E7D8] stroke-[2]" />
                </div>

                {/* Activity Description */}
                <div className="min-w-0 flex-1">
                  <h4 className="text-[13px] sm:text-[13.5px] font-bold text-white group-hover:text-[#EF3445] transition-colors leading-tight truncate">
                    {item.title}
                  </h4>
                  <p className="text-[11px] sm:text-[11.5px] text-[#B9B0A8] leading-tight mt-0.5 truncate">
                    {item.desc}
                  </p>
                </div>
              </div>

              {/* Timestamp */}
              <span className="text-[10.5px] sm:text-[11px] text-[#B9B0A8] shrink-0 font-sans whitespace-nowrap pl-1">
                {item.time}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
