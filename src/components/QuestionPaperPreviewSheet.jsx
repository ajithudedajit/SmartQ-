import { defaultInstitutionSettings } from '../lib/institutionSettings';
/**
 * QuestionPaperPreviewSheet.jsx
 * SmartQ — Official University Examination Paper Preview Sheet
 *
 * Strict Replication of Jain College of Engineering & Research (JCER) Belagavi Exam Scheme:
 * - Top-left Official Round JCER / JGI College Logo
 * - Institutional Heading: Jain College of Engineering & Research, Udyambag, Belagavi
 * - AICTE, VTU Affiliation, and NBA Accreditation details
 * - Program, Evaluation Title (CIE-I / CIE-II / Semester Exam)
 * - Three-row Academic Metadata Grid:
 *     Row 1: Semester: : 5th [A,B]  |  Date: DD/MM/YYYY
 *     Row 2: Course: [Subject Title]  |  Code: [Course Code]  |  Max. Marks: 50
 *     Row 3: Course Coordinator: [Prof. Name]  |  Duration: 1 Hour 30 Min
 * - Mandatory Centered Instructions Note
 * - Complete 5-Column Enclosed Academic Examination Table:
 *     [ Q. No. | Question | Marks | CO | R.B.T. Level ]
 * - Full-width "OR" divider row spanning all columns
 * - Full Teacher Editorial Control: Live editing of semester, date, course, code,
 *   max marks, course coordinator, duration, and individual question contents!
 * - Isolated from dark dashboard theme and 100% print/download A4 optimized.
 */
import { useState, useMemo, Fragment } from 'react';
import {
  Download,
  FileText,
  Code,
  ArrowLeft,
  Edit3,
  Check,
  RotateCcw,
  Sliders,
  AlertCircle,
  Send,
} from 'lucide-react';
import jcerLogo from '../assets/jcer-logo.png';
import { useAuth } from '../context/AuthContext';
import ClassroomShareModal from './classroom/ClassroomShareModal';

export default function QuestionPaperPreviewSheet({
  paper,
  onBack,
  onExportTxt,
  onExportJson,
  onOpenClassroom,
  readOnly = false,
}) {
  const { userRole } = useAuth();
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const isIA = paper?.mode === 'ia' || paper?.mode === 'internal_assessment';

  // Format today's date as DD/MM/YYYY
  const todayFormatted = useMemo(() => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }, []);

  // Initial metadata derived from paper
  const initialMeta = useMemo(() => {
    const pMeta = paper?.paperMeta || {};
    const subTitle = pMeta.course || paper?.subjectTitle || paper?.title || paper?.subjectName || 'Computer Networks';
    const subCode = pMeta.code || paper?.subjectCode || paper?.code || 'BCS502';
    const marks = String(pMeta.maxMarks || paper?.maxMarks || (isIA ? 50 : 100));
    const dur = pMeta.duration || (isIA ? '1 Hour 30 Min' : '3 Hours');
    const evalTitle = pMeta.evaluationTitle || (isIA ? 'CONTINUOUS INTERNAL EVALUATION-I' : 'VTU SEMESTER EXAMINATION');
    const sem = pMeta.semester || '5th [A,B]';
    const examDate = pMeta.date || todayFormatted;
    const coordinator = pMeta.courseCoordinator || 'Prof. Vijayalaxmi N';
    const prog = pMeta.program || 'Computer Science and Engineering';
    const noteText = pMeta.note || (isIA
      ? 'Note: Answer any one full question choosing from each part.'
      : 'Note: Answer any FIVE full questions, choosing ONE full question from each module.');

    return {
      institutionName: pMeta.institutionName || defaultInstitutionSettings.institutionName,
      institutionLocation: pMeta.institutionLocation ?? defaultInstitutionSettings.institutionLocation,
      program: prog,
      evaluationTitle: evalTitle,
      semester: sem,
      date: examDate,
      course: subTitle,
      code: subCode,
      maxMarks: marks,
      courseCoordinator: coordinator,
      duration: dur,
      note: noteText,
    };
  }, [paper, isIA, todayFormatted]);

  // Editorial mode toggle for teachers
  const [isEditing, setIsEditing] = useState(false);

  // Teacher metadata overrides
  const [metaOverrides, setMetaOverrides] = useState({});
  const meta = useMemo(() => ({ ...initialMeta, ...metaOverrides }), [initialMeta, metaOverrides]);

  // Teacher question overrides
  const [questionOverrides, setQuestionOverrides] = useState({});

  // IA Sheet Layout Distribution:
  // '3abc_p1': Q1 (1abc), OR, Q2 (2abc), Q3 (3abc) on Sheet 1 · OR, Q4 (4abc) on Sheet 2 (Default, eliminates empty space on Sheet 1)
  // '3ab_p1': Q1 (1abc), OR, Q2 (2abc), Q3 (3a,3b) on Sheet 1 · Q3 (3c), OR, Q4 (4abc) on Sheet 2 (Split Q3)
  const [iaLayoutMode, setIaLayoutMode] = useState('3abc_p1');

  const editableQuestions = useMemo(() => {
    const base = paper?.questions || [];
    return base.map((q, qIdx) => {
      const subparts = q.subquestions && q.subquestions.length > 0
        ? q.subquestions
        : [{
            partLabel: 'a',
            text: q.text || `Question ${q.questionNumber}`,
            marks: q.marks || 10,
            co: q.co || `CO${q.moduleNumber || 1}`,
            bloomLevel: q.bloomLevel || 'L2',
          }];

      const updatedSubs = subparts.map((sub, sIdx) => {
        const key = `${qIdx}-${sIdx}`;
        return {
          ...sub,
          ...(questionOverrides[key] || {}),
        };
      });

      return {
        ...q,
        subquestions: updatedSubs,
      };
    });
  }, [paper?.questions, questionOverrides]);

  // Helper to extract item rows from a question
  function buildSubItems(q, qIdx, subSlice) {
    if (!q) return [];
    const subs = (q.subquestions && q.subquestions.length > 0)
      ? q.subquestions
      : [{
          partLabel: 'a',
          text: q.text || `Question ${q.questionNumber || 1}`,
          marks: q.marks || 10,
          co: q.co || `CO${q.moduleNumber || 1}`,
          bloomLevel: q.bloomLevel || 'L2',
        }];

    const targetSubs = subSlice ? subs.slice(subSlice[0], subSlice[1]) : subs;
    const startIdx = subSlice ? (subSlice[0] || 0) : 0;

    return targetSubs.map((sub, relIdx) => ({
      type: 'sub',
      qIdx,
      sIdx: startIdx + relIdx,
      qNum: q.questionNumber,
      sub,
    }));
  }

  // Discrete A4 Pages Partitioner (eliminates continuous paper roller)
  const pagesData = useMemo(() => {
    const questions = editableQuestions;
    if (questions.length === 0) return [];

    if (isIA || questions.length === 4) {
      if (iaLayoutMode === '3ab_p1') {
        // Split Q3: 3(a,b) on Sheet 1 · 3(c) & Q4 on Sheet 2
        const p1Items = [
          ...buildSubItems(questions[0], 0),
          { type: 'or' },
          ...buildSubItems(questions[1], 1),
          ...buildSubItems(questions[2], 2, [0, 2]),
        ];
        const p2Items = [
          ...buildSubItems(questions[2], 2, [2]),
          { type: 'or' },
          ...buildSubItems(questions[3], 3),
        ];

        return [
          { pageNum: 1, totalPages: 2, items: p1Items },
          { pageNum: 2, totalPages: 2, items: p2Items, isEnd: true },
        ];
      }

      // Default ('3abc_p1'): Q1, Q2, and all of Q3 on Sheet 1 · Q4 on Sheet 2 (Eliminates empty space on Sheet 1!)
      const p1Items = [
        ...buildSubItems(questions[0], 0),
        { type: 'or' },
        ...buildSubItems(questions[1], 1),
        ...buildSubItems(questions[2], 2),
      ];
      const p2Items = [
        { type: 'or' },
        ...buildSubItems(questions[3], 3),
      ];

      return [
        { pageNum: 1, totalPages: 2, items: p1Items },
        { pageNum: 2, totalPages: 2, items: p2Items, isEnd: true },
      ];
    }

    if (questions.length === 10) {
      // Full 5-module semester exam: 3 Pages
      // Sheet 1: Module 1 & 2 (Q1, OR, Q2, Q3, OR, Q4)
      const p1Items = [
        ...buildSubItems(questions[0], 0),
        { type: 'or' },
        ...buildSubItems(questions[1], 1),
        ...buildSubItems(questions[2], 2),
        { type: 'or' },
        ...buildSubItems(questions[3], 3),
      ];
      // Sheet 2: Module 3 & 4 (Q5, OR, Q6, Q7, OR, Q8)
      const p2Items = [
        ...buildSubItems(questions[4], 4),
        { type: 'or' },
        ...buildSubItems(questions[5], 5),
        ...buildSubItems(questions[6], 6),
        { type: 'or' },
        ...buildSubItems(questions[7], 7),
      ];
      // Sheet 3: Module 5 (Q9, OR, Q10)
      const p3Items = [
        ...buildSubItems(questions[8], 8),
        { type: 'or' },
        ...buildSubItems(questions[9], 9),
      ];

      return [
        { pageNum: 1, totalPages: 3, items: p1Items },
        { pageNum: 2, totalPages: 3, items: p2Items },
        { pageNum: 3, totalPages: 3, items: p3Items, isEnd: true },
      ];
    }

    if (questions.length <= 2) {
      const p1Items = [
        ...buildSubItems(questions[0], 0),
        ...(questions[1] ? [{ type: 'or' }, ...buildSubItems(questions[1], 1)] : []),
      ];
      return [
        { pageNum: 1, totalPages: 1, items: p1Items, isEnd: true },
      ];
    }

    // Generic pagination: 2 questions per A4 sheet
    const chunks = [];
    const pageSize = 2;
    const totalP = Math.ceil(questions.length / pageSize);
    for (let i = 0; i < questions.length; i += pageSize) {
      const pIdx = Math.floor(i / pageSize) + 1;
      const qA = questions[i];
      const qB = questions[i + 1];
      const pageItems = [
        ...buildSubItems(qA, i),
        ...(qB ? [{ type: 'or' }, ...buildSubItems(qB, i + 1)] : []),
      ];
      chunks.push({
        pageNum: pIdx,
        totalPages: totalP,
        items: pageItems,
        isEnd: pIdx === totalP,
      });
    }
    return chunks;
  }, [editableQuestions, isIA, iaLayoutMode]);

  function handleMetaChange(field, value) {
    setMetaOverrides((prev) => ({ ...prev, [field]: value }));
  }

  function handleSubquestionChange(qIndex, subIndex, field, value) {
    const key = `${qIndex}-${subIndex}`;
    setQuestionOverrides((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        [field]: value,
      },
    }));
  }

  function handleReset() {
    setMetaOverrides({});
    setQuestionOverrides({});
  }

  function handleDownloadPDF() {
    window.print();
  }

  if (!paper) return null;

  return (
    <div className="space-y-6 max-w-5xl mx-auto select-none">
      {/* Top Action Toolbar (Hidden during print) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#292929] gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1AA] uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#A31C1B]" />
            <span>JCER Belagavi · Autonomous Assessment Studio</span>
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight mt-0.5">
            Question Paper Preview &amp; Editorial Studio
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Institutional examination format authenticated against JCER Belagavi scheme
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Review</span>
            </button>
          )}

          {/* IA Sheet Layout Distribution Switcher */}
          {(isIA || editableQuestions.length === 4) && (
            <div className="flex items-center gap-1.5 bg-[#171717] border border-[#292929] rounded p-1 text-xs">
              <span className="text-[#A1A1AA] text-[11px] px-1 font-mono uppercase">
                Sheet 1:
              </span>
              <button
                type="button"
                onClick={() => setIaLayoutMode('3abc_p1')}
                className={`px-2.5 py-1 rounded text-xs transition-all cursor-pointer font-medium ${
                  iaLayoutMode === '3abc_p1'
                    ? 'bg-[#A31C1B] text-white shadow-sm font-semibold'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
                title="Fill Sheet 1 with Q1, Q2, and all of Q3 (1abc, 2abc, 3abc) · Sheet 2 has Q4"
              >
                1abc, 2abc, 3abc
              </button>
              <button
                type="button"
                onClick={() => setIaLayoutMode('3ab_p1')}
                className={`px-2.5 py-1 rounded text-xs transition-all cursor-pointer font-medium ${
                  iaLayoutMode === '3ab_p1'
                    ? 'bg-[#A31C1B] text-white shadow-sm font-semibold'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
                title="Include Q1, Q2, and 3(a,b) on Sheet 1 · Sheet 2 has 3c and Q4"
              >
                Split Q3 [3(a,b)]
              </button>
            </div>
          )}

          {/* Teacher Edit Mode Toggle Button */}
          {!readOnly && (
          <button
            type="button"
            onClick={() => setIsEditing(!isEditing)}
            className={`text-xs py-1.5 px-3 rounded font-medium transition-all cursor-pointer flex items-center gap-1.5 border ${
              isEditing
                ? 'bg-[#A31C1B] text-white border-[#A31C1B] shadow-sm font-semibold'
                : 'bg-[#1f1f1f] text-white border-[#292929] hover:border-[#383838]'
            }`}
            title="Edit Semester, Date, Course, Code, Max Marks, Coordinator, Duration"
          >
            {isEditing ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Finish Editing</span>
              </>
            ) : (
              <>
                <Edit3 className="w-3.5 h-3.5 text-[#A31C1B]" />
                <span>Edit Paper Details</span>
              </>
            )}
          </button>
          )}

          {!readOnly && userRole === 'teacher' && (
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="text-xs py-1.5 px-3.5 rounded font-semibold bg-[#0D2418] hover:bg-[#123322] border border-[rgba(25,185,120,0.45)] text-[#19B978] flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Send this formatted question paper to students"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send to Students</span>
            </button>
          )}

          {isEditing && (
            <button
              type="button"
              onClick={handleReset}
              className="sq-btn-ghost text-xs py-1.5 px-2.5 cursor-pointer text-[#A1A1AA] hover:text-white"
              title="Reset to Generated Defaults"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}

          {onExportTxt && (
            <button
              type="button"
              onClick={onExportTxt}
              className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
              title="Download Plain Text Format"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>TXT</span>
            </button>
          )}

          {onExportJson && (
            <button
              type="button"
              onClick={onExportJson}
              className="sq-btn-ghost text-xs py-1.5 px-3 cursor-pointer"
              title="Download JSON Spec"
            >
              <Code className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadPDF}
            className="sq-btn-red text-xs py-2 px-5 font-semibold shadow-md cursor-pointer flex items-center gap-2"
            title="Download Examination Paper as PDF"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Question Paper (PDF)</span>
          </button>
        </div>
      </div>

      {/* Teacher Editorial Control Drawer (Shown when Edit mode is active) */}
      {isEditing && (
        <div className="sq-card p-5 sm:p-6 bg-[#171717] border border-[#A31C1B]/40 space-y-4 print:hidden animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-[#292929]">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#A31C1B]" />
              <h3 className="text-sm font-bold text-white">
                Teacher Editorial Controls — Exam Metadata Configuration
              </h3>
            </div>
            <span className="text-[11px] text-[#A1A1AA] font-mono">
              Changes reflect live on the examination paper below
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {/* 1. Semester */}
            <div>
              <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                Semester / Section
              </label>
              <input
                type="text"
                value={meta.semester}
                onChange={(e) => handleMetaChange('semester', e.target.value)}
                placeholder="5th [A,B]"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs text-white outline-none focus:border-[#A31C1B]"
              />
            </div>

            {/* 2. Date */}
            <div>
              <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                Examination Date (DD/MM/YYYY)
              </label>
              <input
                type="text"
                value={meta.date}
                onChange={(e) => handleMetaChange('date', e.target.value)}
                placeholder="02/11/2026"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs font-mono text-white outline-none focus:border-[#A31C1B]"
              />
            </div>

            {/* 3. Course (Subject Title) */}
            <div>
              <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                Course Title
              </label>
              <input
                type="text"
                value={meta.course}
                onChange={(e) => handleMetaChange('course', e.target.value)}
                placeholder="Theory of Computation"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs text-white outline-none focus:border-[#A31C1B]"
              />
            </div>

            {/* 4. Code (Course Code) */}
            <div>
              <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                Course Code
              </label>
              <input
                type="text"
                value={meta.code}
                onChange={(e) => handleMetaChange('code', e.target.value)}
                placeholder="BCS503"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs font-mono text-white outline-none focus:border-[#A31C1B]"
              />
            </div>

            {/* 5. Max Marks */}
            <div>
              <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                Max. Marks
              </label>
              <input
                type="number"
                value={meta.maxMarks}
                onChange={(e) => handleMetaChange('maxMarks', e.target.value)}
                placeholder="50"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs font-mono text-white outline-none focus:border-[#A31C1B]"
              />
            </div>

            {/* 6. Course Coordinator */}
            <div>
              <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                Course Coordinator
              </label>
              <input
                type="text"
                value={meta.courseCoordinator}
                onChange={(e) => handleMetaChange('courseCoordinator', e.target.value)}
                placeholder="Prof. Vijayalaxmi N"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs text-white outline-none focus:border-[#A31C1B]"
              />
            </div>

            {/* 7. Duration */}
            <div>
              <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                Duration
              </label>
              <input
                type="text"
                value={meta.duration}
                onChange={(e) => handleMetaChange('duration', e.target.value)}
                placeholder="1 Hour 30 Min"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs text-white outline-none focus:border-[#A31C1B]"
              />
            </div>

            {/* 8. Program / Department */}
            <div>
              <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                Program / Department
              </label>
              <input
                type="text"
                value={meta.program}
                onChange={(e) => handleMetaChange('program', e.target.value)}
                placeholder="Computer Science and Engineering"
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs text-white outline-none focus:border-[#A31C1B]"
              />
            </div>

            {/* Sheet Layout Distribution Selector for IA */}
            {(isIA || editableQuestions.length === 4) && (
              <div className="sm:col-span-2 lg:col-span-4 p-3 bg-[#111111] rounded border border-[#292929] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-white">Page Layout Distribution (A4 Sheets)</div>
                  <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                    Eliminates empty space at the bottom of Sheet 1 by positioning Question 3 on Sheet 1 and Question 4 on Sheet 2 without repeating college headers.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIaLayoutMode('3abc_p1')}
                    className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer border transition-all ${
                      iaLayoutMode === '3abc_p1'
                        ? 'bg-[#A31C1B] text-white border-[#A31C1B] font-semibold'
                        : 'bg-[#171717] text-[#A1A1AA] border-[#292929] hover:text-white'
                    }`}
                  >
                    Sheet 1: 1abc, 2abc, 3abc (Recommended)
                  </button>
                  <button
                    type="button"
                    onClick={() => setIaLayoutMode('3ab_p1')}
                    className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer border transition-all ${
                      iaLayoutMode === '3ab_p1'
                        ? 'bg-[#A31C1B] text-white border-[#A31C1B] font-semibold'
                        : 'bg-[#171717] text-[#A1A1AA] border-[#292929] hover:text-white'
                    }`}
                  >
                    Sheet 1: 1abc, 2abc, 3(a,b) · Sheet 2: 3c, 4abc
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#292929]">
            <div className="flex items-center gap-2 text-xs text-[#10B981]">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>You can also click on question text, marks, CO, and Bloom level directly in the paper to edit.</span>
            </div>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="sq-btn-red text-xs py-1.5 px-4 font-semibold cursor-pointer"
            >
              Apply &amp; Lock Preview
            </button>
          </div>
        </div>
      )}

      {/* Floating White Paper Sheets Container (Discrete A4 Pages: 210mm x 297mm) */}
      <div className="flex flex-col items-center p-3 sm:p-8 bg-[#111111] rounded-lg border border-[#292929] overflow-x-auto print:p-0 print:border-none print:bg-white print:m-0 space-y-8 print:space-y-0">
        {pagesData.map((page, pageIndex) => (
          <Fragment key={page.pageNum}>
            {/* Visual Page Break Indicator on Screen */}
            {pageIndex > 0 && (
              <div className="text-center text-xs text-[#A1A1AA] font-mono py-1 print:hidden flex items-center justify-center gap-3">
                <span className="w-16 h-[1px] bg-[#292929]" />
                <span className="bg-[#171717] px-3 py-1 rounded border border-[#292929] text-[11px]">
                  PAGE BREAK · Sheet {page.pageNum} of {page.totalPages}
                </span>
                <span className="w-16 h-[1px] bg-[#292929]" />
              </div>
            )}

            <div className="a4-sheet-page w-[210mm] max-w-[794px] min-h-[1123px] bg-white text-black p-8 sm:p-10 shadow-2xl rounded-xs select-text text-sm font-serif box-border print:shadow-none print:p-0 print:w-full print:max-w-none flex flex-col justify-between">
              <div>
                {/* Full Institutional Header on Page 1 */}
                {page.pageNum === 1 ? (
                  <>
                    <div className="pb-3 border-b-2 border-black mb-3">
                      <div className="flex items-center gap-4">
                        {initialMeta.institutionName === defaultInstitutionSettings.institutionName && (
                        <>
                        {/* Official Round JCER / JGI College Logo */}
                        <img
                          src={jcerLogo}
                          alt="Jain College of Engineering & Research Logo"
                          className="w-18 h-18 sm:w-20 sm:h-20 object-contain shrink-0"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = '/jcer-logo.png';
                          }}
                        />

                        </>
                        )}
                        {/* College Heading Lines */}
                        <div className="flex-1 text-center pr-4 sm:pr-8">
                          <h1 className="font-serif font-bold text-lg sm:text-2xl text-black tracking-tight leading-tight">
                            {initialMeta.institutionName}
                          </h1>
                          <h2 className="font-sans font-bold text-xs sm:text-sm text-black mt-0.5">
                            {initialMeta.institutionLocation}
                          </h2>
                          {initialMeta.institutionName === defaultInstitutionSettings.institutionName && (
                            <>
                          <p className="font-sans text-[10px] sm:text-[11px] text-zinc-800 leading-tight mt-0.5">
                            (Approved by AICTE, New Delhi, Affiliated to VTU Belagavi &amp; Recognized by Govt. of Karnataka)
                          </p>
                          <p className="font-sans italic text-[10px] sm:text-[11px] text-zinc-700 leading-tight mt-0.5">
                            NBA Accredited Programs- ECE &amp; ME
                          </p>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Sub-Header: Program and Evaluation Title */}
                    <div className="text-center space-y-1 mb-3">
                      <div>
                        <span className="font-sans font-bold text-xs sm:text-sm tracking-wide border-b border-black pb-0.5 inline-block">
                          Program: {meta.program}
                        </span>
                      </div>
                      <h2 className="font-sans font-bold text-xs sm:text-base tracking-wider uppercase text-black">
                        {meta.evaluationTitle}
                      </h2>
                    </div>

                    {/* Three-row Metadata Grid matching exact layout of Image 1 */}
                    <div className="text-xs font-sans space-y-1.5 pb-2 mb-2 border-b border-zinc-300">
                      {/* Row 1: Semester and Date */}
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-bold">Semester: :</span>{' '}
                          <span>{meta.semester}</span>
                        </div>
                        <div>
                          <span className="font-bold">Date:</span>{' '}
                          <span className="font-mono">{meta.date}</span>
                        </div>
                      </div>

                      {/* Row 2: Course, Code, Max. Marks */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1 truncate">
                          <span className="font-bold">Course:</span>{' '}
                          <span>{meta.course}</span>
                        </div>
                        <div className="text-center px-4">
                          <span className="font-bold">Code:</span>{' '}
                          <span className="font-mono font-bold">{meta.code}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold">Max. Marks:</span>{' '}
                          <span className="font-mono font-bold">{meta.maxMarks}</span>
                        </div>
                      </div>

                      {/* Row 3: Course Coordinator and Duration */}
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-bold">Course Coordinator:</span>{' '}
                          <span>{meta.courseCoordinator}</span>
                        </div>
                        <div>
                          <span className="font-bold">Duration:</span>{' '}
                          <span>{meta.duration}</span>
                        </div>
                      </div>
                    </div>

                    {/* Centered Instructions Note */}
                    <div className="text-center text-xs font-sans font-bold pb-2 mb-3">
                      {meta.note}
                    </div>
                  </>
                ) : null}

                {/* Full Enclosed Academic Examination Table */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-black text-xs font-sans">
                    <thead>
                      <tr className="border-b border-black bg-zinc-50">
                        <th className="border border-black p-1.5 text-center w-[60px] font-bold text-xs">
                          Q.<br />No.
                        </th>
                        <th className="border border-black p-1.5 text-center font-bold text-xs">
                          Question
                        </th>
                        <th className="border border-black p-1.5 text-center w-[55px] font-bold text-xs">
                          Marks
                        </th>
                        <th className="border border-black p-1.5 text-center w-[50px] font-bold text-xs">
                          CO
                        </th>
                        <th className="border border-black p-1.5 text-center w-[85px] font-bold text-xs">
                          R.B.T.<br />Level
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {page.items.map((item, itemIdx) => {
                        if (item.type === 'or') {
                          return (
                            <tr key={`or-${page.pageNum}-${itemIdx}`} className="bg-zinc-100">
                              <td
                                colSpan={5}
                                className="border border-black text-center font-bold font-sans py-1 text-xs tracking-wider"
                              >
                                OR
                              </td>
                            </tr>
                          );
                        }

                        const { qIdx, sIdx, qNum, sub } = item;
                        const qNumberDisplay = `${qNum} ${sub.partLabel || String.fromCharCode(97 + sIdx)})`;
                        const coDisplay = typeof sub.co === 'string'
                          ? sub.co.replace(/^CO/i, '')
                          : (sub.co || String(editableQuestions[qIdx]?.moduleNumber || 1));

                        return (
                          <tr key={`${qIdx}-${sIdx}`} className="border-b border-black align-top hover:bg-zinc-50/50">
                            {/* 1. Q. No. Column */}
                            <td className="border border-black p-2 text-center font-bold text-xs font-sans whitespace-nowrap">
                              {qNumberDisplay}
                            </td>

                            {/* 2. Question Stem Column */}
                            <td className="border border-black p-2 text-left font-serif leading-relaxed text-justify">
                              {isEditing ? (
                                <textarea
                                  value={sub.text}
                                  onChange={(e) =>
                                    handleSubquestionChange(qIdx, sIdx, 'text', e.target.value)
                                  }
                                  className="w-full p-1 border border-dashed border-[#A31C1B] rounded bg-red-50/20 text-xs font-serif outline-none resize-y"
                                  rows={3}
                                />
                              ) : (
                                <div className="text-[13px] text-black">
                                  {sub.text}
                                </div>
                              )}
                            </td>

                            {/* 3. Marks Column */}
                            <td className="border border-black p-2 text-center font-bold font-sans text-xs">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={sub.marks || 10}
                                  onChange={(e) =>
                                    handleSubquestionChange(qIdx, sIdx, 'marks', Number(e.target.value))
                                  }
                                  className="w-10 p-0.5 text-center border border-dashed border-[#A31C1B] rounded font-bold font-sans text-xs"
                                />
                              ) : (
                                sub.marks || 10
                              )}
                            </td>

                            {/* 4. Course Outcome (CO) Column */}
                            <td className="border border-black p-2 text-center font-sans text-xs">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={coDisplay}
                                  onChange={(e) =>
                                    handleSubquestionChange(qIdx, sIdx, 'co', e.target.value)
                                  }
                                  className="w-8 p-0.5 text-center border border-dashed border-[#A31C1B] rounded font-sans text-xs"
                                />
                              ) : (
                                coDisplay
                              )}
                            </td>

                            {/* 5. R.B.T. Level Column */}
                            <td className="border border-black p-2 text-center font-sans text-xs font-medium">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={sub.bloomLevel || 'L2'}
                                  onChange={(e) =>
                                    handleSubquestionChange(qIdx, sIdx, 'bloomLevel', e.target.value)
                                  }
                                  className="w-14 p-0.5 text-center border border-dashed border-[#A31C1B] rounded font-sans text-xs"
                                />
                              ) : (
                                sub.bloomLevel || 'L2'
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Bottom End of Question Paper Signoff on Last Page */}
                {page.isEnd && (
                  <div className="mt-6 pt-3 border-t border-black text-center text-xs font-sans text-zinc-600">
                    *** End of Question Paper ***
                  </div>
                )}
              </div>

              {/* Discrete A4 Page Footer */}
              <div className="pt-3 mt-4 border-t border-zinc-300 flex items-center justify-between text-[11px] font-sans text-zinc-600">
                <span>Faculty / Coordinator Signature: __________________</span>
                <span className="font-semibold text-black">
                  Page {page.pageNum} of {page.totalPages}
                </span>
              </div>
            </div>
          </Fragment>
        ))}
      </div>

      <ClassroomShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        mode="paper"
        paper={paper}
        defaultTitle={meta.evaluationTitle}
        subjectCode={meta.code}
        subjectName={meta.course}
        onOpenClassroom={onOpenClassroom}
      />
    </div>
  );
}
