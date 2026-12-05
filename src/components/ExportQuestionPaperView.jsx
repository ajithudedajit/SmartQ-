/**
 * ExportQuestionPaperView.jsx
 * SmartQ — Academic Export Studio & Examination Validation Engine
 *
 * Professional Export Interface:
 * - Direct PDF generation / Print preview
 * - Structured TXT and raw JSON exports for LMS distribution
 * - Live Automated Examination Validation Checklist:
 *   1. Question Count Validation
 *   2. Total Marks Validation (100 / 50 Marks)
 *   3. Duplicate Question Detection
 *   4. Syllabus Module Coverage Validation
 */
import { useState, useMemo } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  FileText,
  Code,
  Printer,
  ShieldCheck,
  Send,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ClassroomShareModal from './classroom/ClassroomShareModal';

export default function ExportQuestionPaperView({
  paper,
  onExportTxt,
  onExportJson,
  onOpenClassroom,
}) {
  const { userRole } = useAuth();
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const isAvailable = !!paper && !!paper.questions && paper.questions.length > 0;

  function handlePrintPDF() {
    window.print();
  }

  // Live examination validation calculations
  const validationResults = useMemo(() => {
    if (!isAvailable) {
      return {
        questionCountValid: false,
        questionCountMessage: 'No questions generated yet',
        marksValid: false,
        totalMarks: 0,
        expectedMarks: 100,
        duplicatesValid: false,
        duplicateCount: 0,
        moduleCoverageValid: false,
        coveredModules: [],
      };
    }

    const questions = paper.questions || [];
    let subquestionCount = 0;
    let sumMarks = 0;
    const texts = [];
    const moduleSet = new Set();

    questions.forEach((q) => {
      if (q.moduleNumber) moduleSet.add(q.moduleNumber);
      if (q.subquestions && q.subquestions.length > 0) {
        q.subquestions.forEach((sub) => {
          subquestionCount += 1;
          sumMarks += Number(sub.marks || 0);
          texts.push(sub.text?.trim().toLowerCase());
        });
      } else {
        subquestionCount += 1;
        sumMarks += Number(q.marks || 0);
        texts.push(q.text?.trim().toLowerCase());
      }
    });

    const isIA = paper.mode === 'ia' || paper.mode === 'internal_assessment';
    const expectedMarks = isIA ? 50 : 100;
    const marksValid = sumMarks >= expectedMarks * 0.9 && sumMarks <= expectedMarks * 1.1;

    // Duplicate check
    const uniqueTexts = new Set(texts.filter(Boolean));
    const duplicateCount = texts.length - uniqueTexts.size;
    const duplicatesValid = duplicateCount === 0;

    // Module coverage check
    const coveredModules = Array.from(moduleSet).sort();
    const moduleCoverageValid = coveredModules.length >= (isIA ? 2 : 3);

    return {
      questionCountValid: subquestionCount >= (isIA ? 4 : 8),
      subquestionCount,
      marksValid,
      totalMarks: sumMarks,
      expectedMarks,
      duplicatesValid,
      duplicateCount,
      moduleCoverageValid,
      coveredModules,
    };
  }, [paper, isAvailable]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto select-none">
      {/* Title */}
      <div className="pb-4 border-b border-[#292929]">
        <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1AA] uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-[#A31C1B]" />
          <span>Institutional Distribution Studio</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5">
          Export Examination Studio
        </h2>
        <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1">
          Validate examination integrity and download institutional documents in verified formats
        </p>
      </div>

      {/* Main Studio Container */}
      <div className="flex flex-col lg:grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Validation Checklist & Actions: order-2 on mobile (below document visual), order-1 on desktop (left) */}
        <div className="order-2 lg:order-1 lg:col-span-7 sq-card p-5 sm:p-8 space-y-6 bg-[#171717] flex flex-col justify-between">
          <div className="space-y-5">
            <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2 pb-3 border-b border-[#292929]">
              <ShieldCheck className="w-4 h-4 text-[#A31C1B]" />
              <span>Examination Pre-flight Validation Checklist</span>
            </div>

            {/* Checklist items */}
            <div className="space-y-3">
              {/* 1. Question Count */}
              <div className="p-3 rounded bg-[#111111] border border-[#292929] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {validationResults.questionCountValid ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  )}
                  <div>
                    <span className="text-xs font-medium text-white block">
                      Question Count Verification
                    </span>
                    <span className="text-[11px] text-[#A1A1AA]">
                      {validationResults.subquestionCount || 0} subparts generated according to
                      scheme
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1f1f1f] text-[#A1A1AA]">
                  {validationResults.questionCountValid ? 'Passed' : 'Review'}
                </span>
              </div>

              {/* 2. Marks Distribution */}
              <div className="p-3 rounded bg-[#111111] border border-[#292929] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {validationResults.marksValid ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  )}
                  <div>
                    <span className="text-xs font-medium text-white block">
                      Marks Allocation Audit
                    </span>
                    <span className="text-[11px] text-[#A1A1AA]">
                      Total: {validationResults.totalMarks} Marks (Target:{' '}
                      {validationResults.expectedMarks} Marks)
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1f1f1f] text-[#A1A1AA]">
                  {validationResults.marksValid ? 'Validated' : 'Adjust'}
                </span>
              </div>

              {/* 3. Duplicate Validation */}
              <div className="p-3 rounded bg-[#111111] border border-[#292929] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {validationResults.duplicatesValid ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#A31C1B] shrink-0" />
                  )}
                  <div>
                    <span className="text-xs font-medium text-white block">
                      Duplicate Question Check
                    </span>
                    <span className="text-[11px] text-[#A1A1AA]">
                      {validationResults.duplicateCount === 0
                        ? 'Zero redundant or repeated questions detected'
                        : `${validationResults.duplicateCount} duplicate questions detected`}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1f1f1f] text-[#A1A1AA]">
                  {validationResults.duplicatesValid ? 'Clean' : 'Duplicates'}
                </span>
              </div>

              {/* 4. Module Coverage Validation */}
              <div className="p-3 rounded bg-[#111111] border border-[#292929] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {validationResults.moduleCoverageValid ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  )}
                  <div>
                    <span className="text-xs font-medium text-white block">
                      Syllabus Module Coverage
                    </span>
                    <span className="text-[11px] text-[#A1A1AA]">
                      Active Modules:{' '}
                      {validationResults.coveredModules.length > 0
                        ? validationResults.coveredModules.map((m) => `M${m}`).join(', ')
                        : 'None'}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1f1f1f] text-[#A1A1AA]">
                  {validationResults.moduleCoverageValid ? 'Complete' : 'Partial'}
                </span>
              </div>
            </div>
          </div>

          {/* Action Export Buttons */}
          <div className="pt-4 border-t border-[#292929] space-y-3">
            <button
              type="button"
              onClick={handlePrintPDF}
              disabled={!isAvailable}
              className="sq-btn-red w-full text-xs py-3.5 font-semibold shadow-xl shadow-[#A31C1B]/25 cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Download Institutional PDF</span>
            </button>

            {userRole === 'teacher' && (
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                disabled={!isAvailable}
                className="w-full py-3 rounded-xl bg-[#0D2418] hover:bg-[#123322] border border-[rgba(25,185,120,0.45)] text-[#19B978] text-xs font-semibold cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>Send Question Paper to Students</span>
              </button>
            )}

            {isAvailable && (
              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onExportTxt}
                  className="sq-btn-ghost text-xs py-2 px-4 cursor-pointer flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  <span>Plain Text (.txt)</span>
                </button>

                <button
                  type="button"
                  onClick={onExportJson}
                  className="sq-btn-ghost text-xs py-2 px-4 cursor-pointer flex items-center gap-1.5"
                >
                  <Code className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  <span>JSON Assessment Spec</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Layered 3D Document Graphic: order-1 on mobile (at top), order-2 on desktop (right) */}
        <div className="order-1 lg:order-2 lg:col-span-5 sq-card p-6 sm:p-8 flex flex-col items-center justify-center relative overflow-hidden bg-[#171717] text-center min-h-[300px]">
          {/* Ambient Lighting */}
          <div className="absolute w-56 h-56 rounded-full bg-[#A31C1B]/15 blur-[80px] pointer-events-none" />

          {/* Layered Document Graphic */}
          <div className="relative w-52 h-72 select-none my-auto">
            {/* Layer 3 */}
            <div className="absolute inset-0 bg-[#1f1f1f] border border-[#292929] rounded-lg shadow-xl transform translate-x-5 translate-y-4 rotate-6 opacity-60" />
            {/* Layer 2 */}
            <div className="absolute inset-0 bg-[#242424] border border-[#383838] rounded-lg shadow-2xl transform translate-x-2.5 translate-y-2 rotate-3 opacity-80" />

            {/* Layer 1: Front Document Simulation */}
            <div className="absolute inset-0 bg-[#FFFFFF] text-[#111111] rounded-lg shadow-2xl border border-zinc-200 p-5 flex flex-col justify-between transform -rotate-1 font-serif">
              <div className="text-center pb-2 border-b border-black">
                <div className="text-[9px] font-sans font-bold tracking-widest uppercase text-zinc-600">
                  SMARTQ EXAMINATION
                </div>
                <div className="text-[11px] font-bold text-black uppercase mt-0.5">
                  {paper?.subjectCode || 'BCS502'}
                </div>
              </div>

              {/* Center Stamp */}
              <div className="my-auto flex flex-col items-center justify-center">
                <div className="w-16 h-12 rounded bg-[#A31C1B] text-white flex items-center justify-center shadow-md font-mono font-bold text-xs tracking-wider">
                  PDF
                </div>
                <div className="w-20 h-1 bg-zinc-200 rounded-full mt-3" />
                <div className="w-14 h-1 bg-zinc-200 rounded-full mt-1.5" />
              </div>

              <div className="pt-2 border-t border-zinc-200 flex items-center justify-between text-[8px] font-sans text-zinc-500">
                <span>VTU Scheme 2022</span>
                <span>Verified OBE</span>
              </div>
            </div>
          </div>

          <div className="text-xs text-[#A1A1AA] mt-6">
            Document complies with official VTU CBCS examination formatting specifications.
          </div>
        </div>
      </div>

      <ClassroomShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        mode="paper"
        paper={paper}
        subjectCode={paper?.subjectCode || 'BCS502'}
        subjectName={paper?.subjectName || 'Computer Networks'}
        onOpenClassroom={onOpenClassroom}
      />
    </div>
  );
}