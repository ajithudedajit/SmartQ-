/**
 * classroomService.js — SmartQ Teacher-Student Sharing & Live Quiz Marks Service
 *
 * Persists:
 *   1. sharedNotes: Teacher-generated study notes published to students
 *   2. sharedPapers: Teacher-generated VTU/IA question papers published to students
 *   3. quizzes: Live or closed MCQ quizzes conducted by teachers
 *   4. quizSubmissions: Graded student quiz attempts with marks visible in Teacher Panel
 *
 * Storage file: backend/data/classroom_store.json
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const SEED_DATA_DIR = path.resolve(__dirname, '../data');
const DATA_DIR = process.env.VERCEL ? path.join(os.tmpdir(), 'smartq-data') : SEED_DATA_DIR;
const STORE_FILE = path.resolve(DATA_DIR, 'classroom_store.json');
const SEED_STORE_FILE = path.resolve(SEED_DATA_DIR, 'classroom_store.json');

const DEFAULT_STORE = {
  sharedNotes: [],
  sharedPapers: [],
  quizzes: [],
  quizSubmissions: [],
};

let storeCache = null;

function ensureLoaded() {
  if (storeCache !== null) return storeCache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const sourceFile = fs.existsSync(STORE_FILE)
      ? STORE_FILE
      : fs.existsSync(SEED_STORE_FILE)
      ? SEED_STORE_FILE
      : null;

    if (sourceFile) {
      const raw = fs.readFileSync(sourceFile, 'utf8');
      const parsed = JSON.parse(raw);
      storeCache = {
        sharedNotes: Array.isArray(parsed?.sharedNotes) ? parsed.sharedNotes : [],
        sharedPapers: Array.isArray(parsed?.sharedPapers) ? parsed.sharedPapers : [],
        quizzes: Array.isArray(parsed?.quizzes) ? parsed.quizzes : [],
        quizSubmissions: Array.isArray(parsed?.quizSubmissions) ? parsed.quizSubmissions : [],
      };
      if (sourceFile !== STORE_FILE) {
        fs.writeFileSync(STORE_FILE, JSON.stringify(storeCache, null, 2), 'utf8');
      }
    } else {
      storeCache = {
        sharedNotes: [],
        sharedPapers: [],
        quizzes: [],
        quizSubmissions: [],
      };
      fs.writeFileSync(STORE_FILE, JSON.stringify(storeCache, null, 2), 'utf8');
    }
  } catch (err) {
    console.error('[classroomService] Load error:', err.message);
    storeCache = {
      sharedNotes: [],
      sharedPapers: [],
      quizzes: [],
      quizSubmissions: [],
    };
  }
  return storeCache;
}

function persist() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(storeCache || DEFAULT_STORE, null, 2), 'utf8');
  } catch (err) {
    console.error('[classroomService] Persist error:', err.message);
  }
}

function makeId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function makeQuizCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `SQ-${num}`;
}

function normalizeAnswerLetter(val) {
  if (val === null || val === undefined) return '';
  return String(val).trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
}

// ---------------------------------------------------------------------------
// 1. Shared Notes
// ---------------------------------------------------------------------------

function shareNotes(teacherUser, payload = {}) {
  const store = ensureLoaded();
  const notes = Array.isArray(payload.notes) ? payload.notes : [];
  if (notes.length === 0) {
    throw new Error('At least one generated topic note is required to share with students.');
  }

  const record = {
    id: makeId('sn'),
    title: String(payload.title || `${payload.subjectCode || 'Study'} Notes Package`).trim(),
    subjectCode: String(payload.subjectCode || 'BCS502').trim(),
    subjectName: String(payload.subjectName || 'Academic Course').trim(),
    description: String(payload.description || '').trim(),
    notes,
    topicsCount: notes.length,
    teacherUid: teacherUser?.uid || 'teacher',
    teacherEmail: teacherUser?.email || 'ajithuded78@gmail.com',
    teacherName: teacherUser?.name || teacherUser?.displayName || 'Faculty Administrator',
    createdAt: new Date().toISOString(),
  };

  store.sharedNotes = [record, ...store.sharedNotes].slice(0, 100);
  persist();
  return record;
}

function deleteSharedNotes(id) {
  const store = ensureLoaded();
  const prevLen = store.sharedNotes.length;
  store.sharedNotes = store.sharedNotes.filter((n) => n.id !== id);
  if (store.sharedNotes.length !== prevLen) {
    persist();
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// 2. Shared Question Papers
// ---------------------------------------------------------------------------

function sharePaper(teacherUser, payload = {}) {
  const store = ensureLoaded();
  const paper = payload.paper;
  if (!paper || !Array.isArray(paper.questions) || paper.questions.length === 0) {
    throw new Error('A valid generated question paper is required to share with students.');
  }

  const record = {
    id: makeId('sp'),
    title: String(
      payload.title ||
        paper.paperMeta?.evaluationTitle ||
        `${paper.subjectCode || 'VTU'} Question Paper`
    ).trim(),
    subjectCode: String(payload.subjectCode || paper.subjectCode || paper.paperMeta?.code || 'BCS502').trim(),
    subjectName: String(payload.subjectName || paper.subjectName || paper.paperMeta?.course || 'Academic Course').trim(),
    mode: paper.mode || 'vtu',
    instructions: String(payload.instructions || '').trim(),
    paper,
    questionCount: paper.questions.length,
    teacherUid: teacherUser?.uid || 'teacher',
    teacherEmail: teacherUser?.email || 'ajithuded78@gmail.com',
    teacherName: teacherUser?.name || teacherUser?.displayName || 'Faculty Administrator',
    createdAt: new Date().toISOString(),
  };

  store.sharedPapers = [record, ...store.sharedPapers].slice(0, 100);
  persist();
  return record;
}

function deleteSharedPaper(id) {
  const store = ensureLoaded();
  const prevLen = store.sharedPapers.length;
  store.sharedPapers = store.sharedPapers.filter((p) => p.id !== id);
  if (store.sharedPapers.length !== prevLen) {
    persist();
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// 3. Quizzes (Teacher Conducts, Students Attend, Marks Stored)
// ---------------------------------------------------------------------------

function sanitizeMcqs(rawMcqs = []) {
  if (!Array.isArray(rawMcqs) || rawMcqs.length === 0) {
    throw new Error('At least one MCQ question is required to conduct a quiz.');
  }

  return rawMcqs.map((q, idx) => {
    const questionText = String(q.question || '').trim();
    if (!questionText) {
      throw new Error(`Question ${idx + 1} is missing question text.`);
    }

    // Support both {A, B, C, D} object and array options
    let optionsObj = {};
    if (Array.isArray(q.options)) {
      q.options.forEach((opt, i) => {
        const letter = String.fromCharCode(65 + i);
        if (typeof opt === 'string') {
          optionsObj[letter] = opt;
        } else if (opt && opt.key) {
          optionsObj[String(opt.key).toUpperCase()] = String(opt.text || '');
        }
      });
    } else if (q.options && typeof q.options === 'object') {
      for (const [k, v] of Object.entries(q.options)) {
        optionsObj[String(k).toUpperCase()] = String(v || '');
      }
    }

    if (Object.keys(optionsObj).length < 2) {
      throw new Error(`Question ${idx + 1} must have at least 2 answer options.`);
    }

    const correctAnswer = normalizeAnswerLetter(q.correctAnswer || 'A') || 'A';

    return {
      question: questionText,
      options: optionsObj,
      correctAnswer,
      explanation: String(q.explanation || '').trim(),
      moduleNumber: Number(q.moduleNumber || 1),
      topic: String(q.topic || '').trim(),
      bloomLevel: String(q.bloomLevel || 'L2').trim(),
      courseOutcome: String(q.courseOutcome || q.co || `CO${q.moduleNumber || 1}`).trim(),
    };
  });
}

function createQuiz(teacherUser, payload = {}) {
  const store = ensureLoaded();
  const mcqs = sanitizeMcqs(payload.mcqs);
  const marksPerQuestion = Math.max(1, Number(payload.marksPerQuestion || 1));
  const durationMinutes = Math.max(0, Number(payload.durationMinutes || 0));

  const quiz = {
    id: makeId('qz'),
    quizCode: makeQuizCode(),
    title: String(payload.title || `${payload.subjectCode || 'SmartQ'} Live Quiz`).trim(),
    subjectCode: String(payload.subjectCode || 'BCS502').trim(),
    subjectName: String(payload.subjectName || 'Academic Course').trim(),
    instructions: String(payload.instructions || 'Answer all questions carefully before submitting.').trim(),
    durationMinutes,
    marksPerQuestion,
    totalQuestions: mcqs.length,
    totalMarks: mcqs.length * marksPerQuestion,
    status: payload.status === 'closed' ? 'closed' : 'active',
    allowRetake: Boolean(payload.allowRetake),
    showAnswersAfterSubmit: payload.showAnswersAfterSubmit !== false,
    mcqs,
    teacherUid: teacherUser?.uid || 'teacher',
    teacherEmail: teacherUser?.email || 'ajithuded78@gmail.com',
    teacherName: teacherUser?.name || teacherUser?.displayName || 'Faculty Administrator',
    createdAt: new Date().toISOString(),
  };

  store.quizzes = [quiz, ...store.quizzes].slice(0, 100);
  persist();
  return quiz;
}

function updateQuiz(quizId, updates = {}) {
  const store = ensureLoaded();
  const idx = store.quizzes.findIndex((q) => q.id === quizId);
  if (idx === -1) return null;

  const existing = store.quizzes[idx];
  const updated = {
    ...existing,
    ...(updates.status === 'active' || updates.status === 'closed' ? { status: updates.status } : {}),
    ...(typeof updates.allowRetake === 'boolean' ? { allowRetake: updates.allowRetake } : {}),
    ...(typeof updates.showAnswersAfterSubmit === 'boolean'
      ? { showAnswersAfterSubmit: updates.showAnswersAfterSubmit }
      : {}),
    ...(updates.title ? { title: String(updates.title).trim() } : {}),
    updatedAt: new Date().toISOString(),
  };

  store.quizzes[idx] = updated;
  persist();
  return updated;
}

function deleteQuiz(quizId) {
  const store = ensureLoaded();
  const prevLen = store.quizzes.length;
  store.quizzes = store.quizzes.filter((q) => q.id !== quizId);
  if (store.quizzes.length !== prevLen) {
    store.quizSubmissions = store.quizSubmissions.filter((s) => s.quizId !== quizId);
    persist();
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// 4. Quiz Attendance & Server-Side Grading
// ---------------------------------------------------------------------------

function submitQuizAttempt(studentUser, quizId, payload = {}) {
  const store = ensureLoaded();
  const quiz = store.quizzes.find((q) => q.id === quizId);
  if (!quiz) {
    throw new Error('Quiz not found.');
  }
  if (quiz.status !== 'active') {
    throw new Error('This quiz is currently closed by the teacher.');
  }

  const studentUid = studentUser?.uid || `student_${Date.now()}`;
  const studentEmail = (studentUser?.email || payload.studentEmail || 'student@smartq.in').toLowerCase().trim();
  const studentName = String(
    payload.studentName || studentUser?.name || studentUser?.displayName || studentEmail.split('@')[0] || 'Student'
  ).trim();

  // Enforce single attempt unless allowRetake is enabled
  const existingSubmissions = store.quizSubmissions.filter(
    (s) => s.quizId === quizId && s.studentUid === studentUid
  );
  if (existingSubmissions.length > 0 && !quiz.allowRetake) {
    throw new Error('You have already submitted this quiz. Retakes are disabled by your teacher.');
  }

  const submittedAnswers = payload.answers && typeof payload.answers === 'object' ? payload.answers : {};
  const marksPerQ = Number(quiz.marksPerQuestion || 1);

  let correctCount = 0;
  const questionResults = quiz.mcqs.map((q, idx) => {
    const selected = normalizeAnswerLetter(submittedAnswers[idx] ?? submittedAnswers[String(idx)]);
    const correct = normalizeAnswerLetter(q.correctAnswer);
    const isCorrect = Boolean(selected && correct && selected === correct);
    if (isCorrect) correctCount += 1;

    return {
      questionIndex: idx,
      question: q.question,
      selectedAnswer: selected || null,
      correctAnswer: correct,
      isCorrect,
      explanation: q.explanation || '',
    };
  });

  const totalQuestions = quiz.mcqs.length;
  const totalMarks = totalQuestions * marksPerQ;
  const score = correctCount * marksPerQ;
  const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

  const submission = {
    id: makeId('sub'),
    quizId: quiz.id,
    quizTitle: quiz.title,
    quizCode: quiz.quizCode,
    subjectCode: quiz.subjectCode,
    subjectName: quiz.subjectName,
    studentUid,
    studentEmail,
    studentName,
    attemptNumber: existingSubmissions.length + 1,
    answers: submittedAnswers,
    correctCount,
    totalQuestions,
    score,
    totalMarks,
    percentage,
    timeTakenSeconds: Math.max(0, Math.round(Number(payload.timeTakenSeconds || 0))),
    questionResults,
    submittedAt: new Date().toISOString(),
  };

  // Replace previous submission for retake so leaderboard/marks stay clean per student (or keep latest)
  store.quizSubmissions = [
    submission,
    ...store.quizSubmissions.filter((s) => !(s.quizId === quizId && s.studentUid === studentUid)),
  ];
  persist();

  return sanitizeSubmissionForStudent(submission, quiz);
}

function sanitizeSubmissionForStudent(submission, quiz) {
  if (!submission) return null;
  if (quiz && quiz.showAnswersAfterSubmit === false) {
    return {
      ...submission,
      questionResults: (submission.questionResults || []).map((r) => ({
        questionIndex: r.questionIndex,
        selectedAnswer: r.selectedAnswer,
        // hide correctAnswer and explanation when showAnswersAfterSubmit is disabled
      })),
    };
  }
  return submission;
}

// ---------------------------------------------------------------------------
// 5. Feed & Teacher Panel Overviews
// ---------------------------------------------------------------------------

function getTeacherOverview() {
  const store = ensureLoaded();

  const quizzesWithStats = store.quizzes.map((quiz) => {
    const subs = store.quizSubmissions
      .filter((s) => s.quizId === quiz.id)
      .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

    const attemptCount = subs.length;
    const avgPercentage =
      attemptCount > 0
        ? Math.round(subs.reduce((sum, s) => sum + Number(s.percentage || 0), 0) / attemptCount)
        : 0;
    const avgScore =
      attemptCount > 0
        ? Number((subs.reduce((sum, s) => sum + Number(s.score || 0), 0) / attemptCount).toFixed(1))
        : 0;
    const highestScore =
      attemptCount > 0 ? Math.max(...subs.map((s) => Number(s.score || 0))) : 0;
    const passCount = subs.filter((s) => Number(s.percentage || 0) >= 40).length;

    return {
      ...quiz,
      stats: {
        attemptCount,
        avgScore,
        avgPercentage,
        highestScore,
        passRate: attemptCount > 0 ? Math.round((passCount / attemptCount) * 100) : 0,
      },
      submissions: subs,
    };
  });

  return {
    sharedNotes: store.sharedNotes,
    sharedPapers: store.sharedPapers,
    quizzes: quizzesWithStats,
    totalSubmissions: store.quizSubmissions.length,
  };
}

function getQuizSubmissions(quizId) {
  const store = ensureLoaded();
  const quiz = store.quizzes.find((q) => q.id === quizId);
  if (!quiz) return null;
  const submissions = store.quizSubmissions
    .filter((s) => s.quizId === quizId)
    .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
  return { quiz, submissions };
}

function getStudentFeed(user) {
  const store = ensureLoaded();
  const studentUid = user?.uid || '';
  const isTeacher = user?.role === 'teacher';

  const quizzesForStudent = store.quizzes.map((quiz) => {
    const mySub = store.quizSubmissions.find(
      (s) => s.quizId === quiz.id && s.studentUid === studentUid
    );

    const canRevealAnswers =
      isTeacher || (Boolean(mySub) && quiz.showAnswersAfterSubmit !== false);

    // Strip answer keys & explanations unless already submitted with reveal enabled (or teacher)
    const safeMcqs = quiz.mcqs.map((q) => ({
      question: q.question,
      options: q.options,
      moduleNumber: q.moduleNumber,
      topic: q.topic,
      bloomLevel: q.bloomLevel,
      courseOutcome: q.courseOutcome,
      ...(canRevealAnswers
        ? {
            correctAnswer: q.correctAnswer,
            explanation: q.explanation,
          }
        : {}),
    }));

    return {
      id: quiz.id,
      quizCode: quiz.quizCode,
      title: quiz.title,
      subjectCode: quiz.subjectCode,
      subjectName: quiz.subjectName,
      instructions: quiz.instructions,
      durationMinutes: quiz.durationMinutes,
      marksPerQuestion: quiz.marksPerQuestion,
      totalQuestions: quiz.totalQuestions,
      totalMarks: quiz.totalMarks,
      status: quiz.status,
      allowRetake: quiz.allowRetake,
      showAnswersAfterSubmit: quiz.showAnswersAfterSubmit,
      teacherName: quiz.teacherName,
      createdAt: quiz.createdAt,
      mcqs: safeMcqs,
      mySubmission: mySub ? sanitizeSubmissionForStudent(mySub, quiz) : null,
    };
  });

  return {
    sharedNotes: store.sharedNotes,
    sharedPapers: store.sharedPapers,
    quizzes: quizzesForStudent,
  };
}

module.exports = {
  shareNotes,
  deleteSharedNotes,
  sharePaper,
  deleteSharedPaper,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  submitQuizAttempt,
  getTeacherOverview,
  getQuizSubmissions,
  getStudentFeed,
};
