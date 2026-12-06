import { useState } from 'react';
import {
  Send,
  X,
  CheckCircle2,
  Loader2,
  Award,
  BookOpen,
  FileText,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import {
  fetchTeacherClassroomOverview,
  shareNotesToStudents,
  sharePaperToStudents,
  publishQuizToStudents,
} from '../../lib/apiClient';
import ClassroomInviteCode from './ClassroomInviteCode';

/**
 * ClassroomShareModal.jsx
 * Reusable modal allowing Teachers to send generated Notes, Question Papers,
 * or publish Live MCQ Quizzes directly to Students from any studio view.
 */
export default function ClassroomShareModal(props) {
  if (!props.isOpen) return null;
  return <ClassroomShareModalInner key={`${props.mode}-${props.subjectCode}`} {...props} />;
}

function ClassroomShareModalInner({
  onClose,
  mode = 'notes', // 'notes' | 'paper' | 'quiz'
  defaultTitle = '',
  subjectCode = 'BCS502',
  subjectName = 'Computer Networks',
  // For notes
  allCompletedNotes = [],
  selectedCompletedNotes = [],
  // For paper
  paper = null,
  // For quiz
  mcqs = [],
  onOpenClassroom,
}) {
  const initialCode = subjectCode || paper?.subjectCode || 'BCS502';
  const initialName = subjectName || paper?.subjectName || 'Computer Networks';
  const initialTitle =
    mode === 'notes'
      ? defaultTitle || `${initialCode || 'Study'} Notes Package`
      : mode === 'paper'
      ? defaultTitle ||
        paper?.paperMeta?.evaluationTitle ||
        `${paper?.subjectCode || initialCode || 'VTU'} Model Question Paper`
      : defaultTitle || `${initialCode || 'SmartQ'} Live Assessment Quiz`;
  const initialInstructions =
    mode === 'notes'
      ? 'Read these AI-structured notes and diagrams carefully before class.'
      : mode === 'paper'
      ? 'Practice solving this question paper within the prescribed university duration.'
      : 'Attempt all questions carefully. Your marks will be recorded automatically.';

  const [title, setTitle] = useState(initialTitle);
  const [subjCode, setSubjCode] = useState(initialCode);
  const [subjName, setSubjName] = useState(initialName);
  const [instructions, setInstructions] = useState(initialInstructions);
  const [notesScope, setNotesScope] = useState(
    selectedCompletedNotes.length > 0 ? 'selected' : 'all'
  ); // 'selected' | 'all'
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [marksPerQuestion, setMarksPerQuestion] = useState(1);
  const [showAnswersAfterSubmit, setShowAnswersAfterSubmit] = useState(true);
  const [allowRetake, setAllowRetake] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [publishedResult, setPublishedResult] = useState(null);
  const [classroomInviteCode, setClassroomInviteCode] = useState(null);

  const notesToSend =
    notesScope === 'selected' && selectedCompletedNotes.length > 0
      ? selectedCompletedNotes
      : allCompletedNotes;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'notes') {
        if (notesToSend.length === 0) {
          throw new Error('No generated notes available to share.');
        }
        const res = await shareNotesToStudents({
          title: title.trim() || `${subjCode} Notes`,
          subjectCode: subjCode.trim(),
          subjectName: subjName.trim(),
          description: instructions.trim(),
          notes: notesToSend,
        });
        setPublishedResult({ type: 'notes', item: res });
      } else if (mode === 'paper') {
        if (!paper) {
          throw new Error('No question paper available to share.');
        }
        const res = await sharePaperToStudents({
          title: title.trim() || `${subjCode} Question Paper`,
          subjectCode: subjCode.trim(),
          subjectName: subjName.trim(),
          instructions: instructions.trim(),
          paper,
        });
        setPublishedResult({ type: 'paper', item: res });
      } else if (mode === 'quiz') {
        if (!mcqs || mcqs.length === 0) {
          throw new Error('No MCQ questions available to conduct quiz.');
        }
        const res = await publishQuizToStudents({
          title: title.trim() || `${subjCode} Quiz`,
          subjectCode: subjCode.trim(),
          subjectName: subjName.trim(),
          instructions: instructions.trim(),
          durationMinutes: Number(durationMinutes || 0),
          marksPerQuestion: Number(marksPerQuestion || 1),
          showAnswersAfterSubmit,
          allowRetake,
          mcqs,
        });
        setPublishedResult({ type: 'quiz', item: res });
      }
      try {
        const overview = await fetchTeacherClassroomOverview();
        setClassroomInviteCode(overview.classroom?.inviteCode || '');
      } catch {
        setClassroomInviteCode('');
      }
    } catch (err) {
      setError(err.message || 'Failed to publish to students.');
    } finally {
      setSubmitting(false);
    }
  }

  const headerMeta =
    mode === 'notes'
      ? {
          icon: BookOpen,
          heading: 'Send Notes to Students',
          sub: 'Publish generated study notes directly to the Student Portal',
          cta: 'Send Notes Now',
        }
      : mode === 'paper'
      ? {
          icon: FileText,
          heading: 'Send Question Paper to Students',
          sub: 'Distribute formatted examination paper to all enrolled students',
          cta: 'Send Question Paper',
        }
      : {
          icon: Award,
          heading: 'Conduct Live Quiz for Students',
          sub: `Publish ${mcqs.length} MCQs as an interactive graded quiz`,
          cta: 'Publish Live Quiz',
        };

  const HeaderIcon = headerMeta.icon;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-gradient-to-b from-[#170F10] via-[#120B0C] to-[#0D0708] border border-[rgba(239,52,69,0.4)] shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden text-white font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[rgba(210,170,150,0.14)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2E1015] border border-[#C91F32]/70 flex items-center justify-center text-[#EF3445]">
              <HeaderIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold font-serif text-white">{headerMeta.heading}</h3>
              <p className="text-[11px] text-[#B9B0A8]">{headerMeta.sub}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#B9B0A8] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {publishedResult ? (
          <div className="p-6 space-y-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#0D2418] border border-[#19B978]/50 flex items-center justify-center text-[#19B978] mx-auto shadow-[0_0_24px_rgba(25,185,120,0.25)]">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h4 className="text-lg font-bold font-serif text-white">
                {publishedResult.type === 'quiz'
                  ? 'Quiz Published & Live!'
                  : publishedResult.type === 'paper'
                  ? 'Question Paper Sent to Students!'
                  : 'Study Notes Sent to Students!'}
              </h4>
              <p className="text-xs text-[#B9B0A8]">
                <strong className="text-[#F1E7D8]">{publishedResult.item?.title}</strong> is available to students who join your classroom.
              </p>
            </div>

            {classroomInviteCode ? (
              <div className="rounded-xl border border-white/15 bg-[#1A1113] p-3.5">
                <ClassroomInviteCode code={classroomInviteCode} />
              </div>
            ) : (
              <p role="status" className="text-xs text-[#B9B0A8]">
                {classroomInviteCode === null
                  ? 'Loading classroom invite code…'
                  : 'Find the classroom invite code in Classroom & Marks.'}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {onOpenClassroom && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenClassroom();
                  }}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] border border-[#EF3445]/70 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Classroom &amp; Marks</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-xs font-medium text-[#F1E7D8] hover:text-white cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
            {error && (
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-700/60 text-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block font-semibold text-[#F1E7D8]">Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter a clear title for students..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white outline-none focus:border-[#EF3445]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block font-semibold text-[#F1E7D8]">Subject Code</label>
                <input
                  type="text"
                  value={subjCode}
                  onChange={(e) => setSubjCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white font-mono outline-none focus:border-[#EF3445]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block font-semibold text-[#F1E7D8]">Subject Name</label>
                <input
                  type="text"
                  value={subjName}
                  onChange={(e) => setSubjName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white outline-none focus:border-[#EF3445]"
                />
              </div>
            </div>

            {mode === 'notes' && (
              <div className="space-y-1.5">
                <label className="block font-semibold text-[#F1E7D8]">Notes Package Scope</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNotesScope('selected')}
                    disabled={selectedCompletedNotes.length === 0}
                    className={`py-2 px-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-40 ${
                      notesScope === 'selected'
                        ? 'bg-[#2E1015] border-[#EF3445] text-white font-semibold'
                        : 'bg-[#1A1113] border-[rgba(210,170,150,0.18)] text-[#B9B0A8]'
                    }`}
                  >
                    Selected ({selectedCompletedNotes.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotesScope('all')}
                    className={`py-2 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                      notesScope === 'all'
                        ? 'bg-[#2E1015] border-[#EF3445] text-white font-semibold'
                        : 'bg-[#1A1113] border-[rgba(210,170,150,0.18)] text-[#B9B0A8]'
                    }`}
                  >
                    All Generated ({allCompletedNotes.length})
                  </button>
                </div>
              </div>
            )}

            {mode === 'quiz' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block font-semibold text-[#F1E7D8]">Time Limit</label>
                    <select
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white outline-none focus:border-[#EF3445] cursor-pointer"
                    >
                      <option value={0}>Untimed</option>
                      <option value={5}>5 Minutes</option>
                      <option value={10}>10 Minutes</option>
                      <option value={15}>15 Minutes</option>
                      <option value={30}>30 Minutes</option>
                      <option value={45}>45 Minutes</option>
                      <option value={60}>60 Minutes</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block font-semibold text-[#F1E7D8]">Marks / Question</label>
                    <select
                      value={marksPerQuestion}
                      onChange={(e) => setMarksPerQuestion(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white outline-none focus:border-[#EF3445] cursor-pointer"
                    >
                      <option value={1}>1 Mark ({mcqs.length} Total)</option>
                      <option value={2}>2 Marks ({mcqs.length * 2} Total)</option>
                      <option value={5}>5 Marks ({mcqs.length * 5} Total)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2.5 cursor-pointer text-[#F1E7D8]">
                    <input
                      type="checkbox"
                      checked={showAnswersAfterSubmit}
                      onChange={(e) => setShowAnswersAfterSubmit(e.target.checked)}
                      className="accent-[#EF3445] w-4 h-4"
                    />
                    <span>Show correct answers &amp; explanations to students after submission</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer text-[#F1E7D8]">
                    <input
                      type="checkbox"
                      checked={allowRetake}
                      onChange={(e) => setAllowRetake(e.target.checked)}
                      className="accent-[#EF3445] w-4 h-4"
                    />
                    <span>Allow students to retake quiz multiple times</span>
                  </label>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="block font-semibold text-[#F1E7D8]">
                Note / Instructions for Students
              </label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.22)] text-white outline-none focus:border-[#EF3445] resize-none"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[rgba(210,170,150,0.12)]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-[#B9B0A8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] hover:from-[#EF3445] hover:to-[#A31C1B] border border-[rgba(239,52,69,0.85)] shadow-[0_4px_16px_rgba(201,31,50,0.45)] text-white font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{submitting ? 'Publishing...' : headerMeta.cta}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
