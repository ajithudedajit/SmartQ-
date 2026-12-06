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

const { createPersistentStore } = require('./persistentStore');
const { randomBytes, randomUUID } = require('node:crypto');
const storage = createPersistentStore('classroom_store', {
  sharedNotes: [],
  sharedPapers: [],
  quizzes: [],
  quizSubmissions: [],
  classrooms: [],
  quizAttempts: [],
});
const ensureLoaded = storage.load;
const persist = storage.save;

function makeId(prefix) {
  return prefix + '_' + randomUUID();
}

function makeQuizCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `SQ-${num}`;
}

function getClassroom(store, teacherUid) {
  let classroom = store.classrooms.find(item => item.teacherUid === teacherUid);
  if (!classroom) {
    classroom = { teacherUid, inviteCode: randomBytes(9).toString('hex'), studentUids: [] };
    store.classrooms.push(classroom);
    persist();
  }
  return classroom;
}

function joinClassroom(student, inviteCode) {
  const store = ensureLoaded();
  const code = typeof inviteCode === 'string' ? inviteCode.trim().toLowerCase() : '';
  const classroom = store.classrooms.find(item => item.inviteCode === code);
  if (!classroom) throw new Error('Classroom invite code not found.');
  if (!classroom.studentUids.includes(student.uid)) {
    classroom.studentUids.push(student.uid);
    persist();
  }
  return { joined: true };
}

function studentCanAccess(store, studentUid, record) {
  return store.classrooms.some(item =>
    item.teacherUid === record.teacherUid && item.studentUids.includes(studentUid)
  );
}

function getActiveQuiz(store, student, quizId) {
  const quiz = store.quizzes.find(item => item.id === quizId);
  if (!quiz || !studentCanAccess(store, student.uid, quiz)) throw new Error('Quiz not found.');
  if (quiz.status !== 'active') throw new Error('This quiz is currently closed by the teacher.');
  const previousSubmission = store.quizSubmissions.find(item =>
    item.quizId === quizId && item.studentUid === student.uid
  );
  if (previousSubmission && !quiz.allowRetake) {
    throw new Error('You have already submitted this quiz. Retakes are disabled by your teacher.');
  }
  return { quiz, previousSubmission };
}

function startQuizAttempt(student, quizId) {
  const store = ensureLoaded();
  const { quiz } = getActiveQuiz(store, student, quizId);
  const existing = store.quizAttempts.find(item => item.quizId === quizId && item.studentUid === student.uid);
  const startedAt = Date.now();
  const questions = quiz.mcqs.map(({ correctAnswer: _answer, explanation: _explanation, ...question }) => question);
  if (existing && (existing.deadline === null || startedAt <= existing.deadline)) {
    return { ...existing, serverNow: startedAt, questions };
  }
  if (existing && (!quiz.allowRetake || startedAt <= existing.deadline + 5_000)) {
    throw new Error('The quiz time limit has expired.');
  }
  if (existing) store.quizAttempts = store.quizAttempts.filter(item => item.id !== existing.id);
  const attempt = {
    id: makeId('attempt'),
    quizId,
    studentUid: student.uid,
    startedAt,
    deadline: quiz.durationMinutes > 0 ? startedAt + quiz.durationMinutes * 60_000 : null,
  };
  store.quizAttempts.push(attempt);
  persist();
  return { ...attempt, serverNow: startedAt, questions };
}

function normalizeAnswerLetter(val) {
  const match = String(val ?? '').trim().match(/^(?:option\s+)?([A-D])(?:[.)]|$)/i);
  return match?.[1].toUpperCase() || '';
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

  store.sharedNotes.unshift(record);
  persist();
  return record;
}

function deleteSharedNotes(id, teacherUid) {
  const store = ensureLoaded();
  const prevLen = store.sharedNotes.length;
  store.sharedNotes = store.sharedNotes.filter(n => n.id !== id || n.teacherUid !== teacherUid);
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

  store.sharedPapers.unshift(record);
  persist();
  return record;
}

function deleteSharedPaper(id, teacherUid) {
  const store = ensureLoaded();
  const prevLen = store.sharedPapers.length;
  store.sharedPapers = store.sharedPapers.filter(p => p.id !== id || p.teacherUid !== teacherUid);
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
  const marksPerQuestion = Number(payload.marksPerQuestion ?? 1);
  const durationMinutes = Number(payload.durationMinutes ?? 0);
  if (!Number.isFinite(marksPerQuestion) || marksPerQuestion < 1 || !Number.isFinite(durationMinutes) || durationMinutes < 0) {
    throw new Error('Enter valid marks per question and quiz duration.');
  }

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

  store.quizzes.unshift(quiz);
  persist();
  return quiz;
}

function updateQuiz(quizId, updates = {}, teacherUid) {
  const store = ensureLoaded();
  const idx = store.quizzes.findIndex(q => q.id === quizId && q.teacherUid === teacherUid);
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

function deleteQuiz(quizId, teacherUid) {
  const store = ensureLoaded();
  const prevLen = store.quizzes.length;
  store.quizzes = store.quizzes.filter(q => q.id !== quizId || q.teacherUid !== teacherUid);
  if (store.quizzes.length !== prevLen) {
    store.quizSubmissions = store.quizSubmissions.filter((s) => s.quizId !== quizId);
    store.quizAttempts = store.quizAttempts.filter(attempt => attempt.quizId !== quizId);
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
  const { quiz, previousSubmission } = getActiveQuiz(store, studentUser, quizId);
  const studentUid = studentUser.uid;
  const studentEmail = String(studentUser.email || '').toLowerCase().trim();
  const studentName = String(studentUser.name || studentUser.displayName || studentEmail.split('@')[0] || 'Student').trim();
  const attempt = store.quizAttempts.find(item => item.quizId === quizId && item.studentUid === studentUid);
  const submittedAt = Date.now();
  if (!attempt || attempt.id !== payload.attemptId) throw new Error('Start the quiz before submitting.');
  // Allow a small transport grace period for the countdown's automatic submission.
  if (attempt.deadline !== null && submittedAt > attempt.deadline + 5_000) {
    if (!quiz.allowRetake) throw new Error('The quiz time limit has expired.');
    store.quizAttempts = store.quizAttempts.filter(item => item.id !== attempt.id);
    persist();
    return { expired: true };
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
    attemptNumber: (previousSubmission?.attemptNumber || 0) + 1,
    answers: submittedAnswers,
    correctCount,
    totalQuestions,
    score,
    totalMarks,
    percentage,
    timeTakenSeconds: Math.max(0, Math.round((Math.min(submittedAt, attempt.deadline ?? submittedAt) - attempt.startedAt) / 1_000)),
    questionResults,
    submittedAt: new Date(submittedAt).toISOString(),
  };

  store.quizAttempts = store.quizAttempts.filter(item => item.id !== attempt.id);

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
  if (quiz && (quiz.showAnswersAfterSubmit === false || (quiz.status === 'active' && quiz.allowRetake))) {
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

function getTeacherOverview(teacherUid) {
  const store = ensureLoaded();

  const classroom = getClassroom(store, teacherUid);
  const quizzesWithStats = store.quizzes.filter(quiz => quiz.teacherUid === teacherUid).map((quiz) => {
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
    classroom: { inviteCode: classroom.inviteCode, memberCount: classroom.studentUids.length },
    sharedNotes: store.sharedNotes.filter(note => note.teacherUid === teacherUid),
    sharedPapers: store.sharedPapers.filter(paper => paper.teacherUid === teacherUid),
    quizzes: quizzesWithStats,
    totalSubmissions: quizzesWithStats.reduce((total, quiz) => total + quiz.stats.attemptCount, 0),
  };
}

function getQuizSubmissions(quizId, teacherUid) {
  const store = ensureLoaded();
  const quiz = store.quizzes.find(q => q.id === quizId && q.teacherUid === teacherUid);
  if (!quiz) return null;
  const submissions = store.quizSubmissions
    .filter((s) => s.quizId === quizId)
    .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
  return { quiz, submissions };
}

function getStudentFeed(user) {
  const store = ensureLoaded();
  const studentUid = user?.uid || '';
  const canAccess = record => studentCanAccess(store, studentUid, record);

  const quizzesForStudent = store.quizzes.filter(canAccess).map((quiz) => {
    const mySub = store.quizSubmissions.find(
      (s) => s.quizId === quiz.id && s.studentUid === studentUid
    );

    const canRevealAnswers = Boolean(mySub) && quiz.showAnswersAfterSubmit !== false && (quiz.status === 'closed' || !quiz.allowRetake);

    // Strip answer keys & explanations unless already submitted with reveal enabled (or teacher)
    const safeMcqs = (mySub ? quiz.mcqs : []).map((q) => ({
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
    sharedNotes: store.sharedNotes.filter(canAccess),
    sharedPapers: store.sharedPapers.filter(canAccess),
    quizzes: quizzesForStudent,
  };
}

module.exports = {
  shareNotes: storage.wrap(shareNotes),
  deleteSharedNotes: storage.wrap(deleteSharedNotes),
  sharePaper: storage.wrap(sharePaper),
  deleteSharedPaper: storage.wrap(deleteSharedPaper),
  createQuiz: storage.wrap(createQuiz),
  updateQuiz: storage.wrap(updateQuiz),
  deleteQuiz: storage.wrap(deleteQuiz),
  submitQuizAttempt: storage.wrap(submitQuizAttempt),
  getTeacherOverview: storage.wrap(getTeacherOverview),
  getQuizSubmissions: storage.wrap(getQuizSubmissions),
  getStudentFeed: storage.wrap(getStudentFeed),
  joinClassroom: storage.wrap(joinClassroom),
  startQuizAttempt: storage.wrap(startQuizAttempt),
};
