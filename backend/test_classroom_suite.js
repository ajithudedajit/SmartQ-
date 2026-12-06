/**
 * test_classroom_suite.js — Automated Tests for Teacher-Student Sharing & Live Quiz Marks
 *
 * Verifies:
 * 1. Teacher can share generated notes & question papers, visible in student feed
 * 2. Teacher can conduct a quiz; answer keys are stripped in unsubmitted student feed
 * 3. Student quiz attendance grades server-side and stores marks for Teacher Panel
 * 4. Retake restriction & quiz closing enforcement work properly
 * 5. Role-based middleware blocks students from Teacher classroom endpoints (HTTP 403)
 */

'use strict';

const assert = require('assert');
const classroomService = require('./services/classroomService');
const { requireTeacher } = require('./middleware/authMiddleware');

const teacherUser = {
  uid: 'ajith_teacher_test',
  email: 'ajithuded78@gmail.com',
  role: 'teacher',
  name: 'Prof. Ajith',
};

const studentUser = {
  uid: 'student_test_uid_001',
  email: 'rahul.student@college.edu',
  role: 'student',
  name: 'Rahul Sharma',
};

console.log('===============================================================');
console.log('   SmartQ Classroom Sharing & Quiz Marks Verification Suite    ');
console.log('===============================================================');

const createdIds = { notes: [], papers: [], quizzes: [] };

try {
  const otherTeacher = { uid: 'other_teacher', role: 'teacher' };
  const unregisteredStudent = { uid: 'student_002', email: 'other@college.edu', role: 'student' };
  const overviewBefore = classroomService.getTeacherOverview(teacherUser.uid);
  const code = overviewBefore.classroom.inviteCode;
  classroomService.joinClassroom(studentUser, code);
  assert.throws(() => classroomService.joinClassroom(unregisteredStudent, 'invalid'), /invite code/i);
  // [TEST 1] Share Generated Notes
  const sharedNote = classroomService.shareNotes(teacherUser, {
    title: 'Module 1 TCP/IP Study Notes',
    subjectCode: 'BCS502',
    subjectName: 'Computer Networks',
    description: 'Revise before CIE-1',
    notes: [
      {
        topicId: 't1',
        topicTitle: 'OSI & TCP/IP Reference Model',
        moduleNumber: 1,
        levels: { intuitive: { summary: 'Layered communication architecture.' } },
      },
    ],
  });
  createdIds.notes.push(sharedNote.id);
  assert.strictEqual(sharedNote.topicsCount, 1);

  assert.ok(!classroomService.getStudentFeed(unregisteredStudent).sharedNotes.some(n => n.id === sharedNote.id));
  assert.equal(classroomService.deleteSharedNotes(sharedNote.id, otherTeacher.uid), false);
  const feed1 = classroomService.getStudentFeed(studentUser);
  assert.ok(feed1.sharedNotes.some((n) => n.id === sharedNote.id), 'Shared notes must appear in student feed');
  console.log('[TEST 1] Share Notes -> Student Feed: PASS');

  // [TEST 2] Share Generated Question Paper
  const sharedPaper = classroomService.sharePaper(teacherUser, {
    title: 'CIE-I Model Paper',
    subjectCode: 'BCS502',
    subjectName: 'Computer Networks',
    paper: {
      mode: 'ia',
      subjectCode: 'BCS502',
      questions: [
        {
          questionNumber: 1,
          moduleNumber: 1,
          subquestions: [{ partLabel: 'a', text: 'Explain OSI layers.', marks: 10 }],
        },
      ],
    },
  });
  createdIds.papers.push(sharedPaper.id);
  const feed2 = classroomService.getStudentFeed(studentUser);
  assert.ok(feed2.sharedPapers.some((p) => p.id === sharedPaper.id), 'Shared paper must appear in student feed');
  console.log('[TEST 2] Share Question Paper -> Student Feed: PASS');

  // [TEST 3] Conduct Quiz & Strip Answer Keys Before Submission
  const quiz = classroomService.createQuiz(teacherUser, {
    title: 'Module 1 Surprise Quiz',
    subjectCode: 'BCS502',
    subjectName: 'Computer Networks',
    durationMinutes: 10,
    marksPerQuestion: 2,
    allowRetake: false,
    showAnswersAfterSubmit: true,
    mcqs: [
      {
        question: 'Which layer handles routing?',
        options: { A: 'Physical', B: 'Network', C: 'Data Link', D: 'Session' },
        correctAnswer: 'B',
        explanation: 'Network layer handles IP addressing and routing.',
      },
      {
        question: 'How many layers are in the OSI model?',
        options: { A: '5', B: '6', C: '7', D: '4' },
        correctAnswer: 'C',
        explanation: 'OSI has 7 layers.',
      },
    ],
  });
  createdIds.quizzes.push(quiz.id);
  assert.strictEqual(quiz.totalMarks, 4);

  const feedBefore = classroomService.getStudentFeed(studentUser);
  const studentQuiz = feedBefore.quizzes.find((q) => q.id === quiz.id);
  assert.ok(studentQuiz, 'Quiz must be visible in student feed');
  assert.equal(studentQuiz.mcqs.length, 0, 'Questions stay hidden before starting');
  assert.throws(() => classroomService.startQuizAttempt(unregisteredStudent, quiz.id), /not found/i);
  const attempt = classroomService.startQuizAttempt(studentUser, quiz.id);
  assert.equal(attempt.deadline - attempt.startedAt, 600_000);
  assert.equal(classroomService.startQuizAttempt(studentUser, quiz.id).id, attempt.id);
  assert.strictEqual(attempt.questions[0].correctAnswer, undefined, 'Answer key must be stripped before submission');
  assert.equal(classroomService.updateQuiz(quiz.id, { status: 'closed' }, otherTeacher.uid), null);
  assert.equal(classroomService.getQuizSubmissions(quiz.id, otherTeacher.uid), null);
  console.log('[TEST 3] Quiz creation & pre-submission answer protection: PASS');

  // [TEST 4] Student Attends Quiz -> Graded Marks Shown in Teacher Panel
  const submission = classroomService.submitQuizAttempt(studentUser, quiz.id, {
    answers: { 0: 'B', 1: 'A' }, // 1 correct (2 marks), 1 wrong -> 2/4 = 50%
    attemptId: attempt.id,
    timeTakenSeconds: 45,
    studentName: 'Rahul Sharma',
  });

  assert.ok(submission.timeTakenSeconds < 45, 'The server ignores client-reported duration');
  assert.strictEqual(submission.correctCount, 1);
  assert.strictEqual(submission.score, 2);
  assert.strictEqual(submission.totalMarks, 4);
  assert.strictEqual(submission.percentage, 50);

  const overview = classroomService.getTeacherOverview(teacherUser.uid);
  const teacherQuiz = overview.quizzes.find((q) => q.id === quiz.id);
  assert.ok(teacherQuiz, 'Quiz must appear in teacher overview');
  assert.strictEqual(teacherQuiz.submissions.length, 1);
  assert.strictEqual(teacherQuiz.submissions[0].studentName, 'Rahul Sharma');
  assert.strictEqual(teacherQuiz.submissions[0].score, 2);
  assert.strictEqual(teacherQuiz.stats.avgPercentage, 50);
  console.log('[TEST 4] Student submission graded & marks shown in Teacher Panel: PASS');

  // [TEST 5] Retake Blocked & Closing Enforcement
  assert.throws(
    () =>
      classroomService.submitQuizAttempt(studentUser, quiz.id, {
        answers: { 0: 'B', 1: 'C' },
      }),
    /already submitted/i
  );

  const now = Date.now;
  classroomService.joinClassroom(unregisteredStudent, code);
  try {
    const timedAttempt = classroomService.startQuizAttempt(unregisteredStudent, quiz.id);
    Date.now = () => timedAttempt.deadline + 5_001;
    assert.throws(() => classroomService.submitQuizAttempt(unregisteredStudent, quiz.id, {
      attemptId: timedAttempt.id,
      answers: { 0: 'B' },
    }), /time limit/i);
  } finally {
    Date.now = now;
  }
  classroomService.updateQuiz(quiz.id, { status: 'closed' }, teacherUser.uid);
  assert.throws(
    () =>
      classroomService.submitQuizAttempt(
        { uid: 'student_002', email: 'other@college.edu', role: 'student' },
        quiz.id,
        { answers: { 0: 'B', 1: 'C' } }
      ),
    /closed/i
  );
  console.log('[TEST 5] Retake restriction & quiz closing enforcement: PASS');

  // [TEST 6] Student Blocked From Teacher Classroom Management Endpoints
  let nextCalled = false;
  const mockRes = {
    statusCode: 200,
    body: null,
    status(c) {
      this.statusCode = c;
      return this;
    },
    json(o) {
      this.body = o;
      return this;
    },
  };
  requireTeacher({ user: studentUser }, mockRes, () => {
    nextCalled = true;
  });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(mockRes.statusCode, 403);
  console.log('[TEST 6] Teacher endpoint protection (HTTP 403 for students): PASS');

  console.log('\n===============================================================');
  console.log('ALL CLASSROOM SHARING & QUIZ MARKS TESTS PASSED (6 / 6)');
  console.log('===============================================================');
} finally {
  // Clean up test records from store
  createdIds.notes.forEach((id) => classroomService.deleteSharedNotes(id, teacherUser.uid));
  createdIds.papers.forEach((id) => classroomService.deleteSharedPaper(id, teacherUser.uid));
  createdIds.quizzes.forEach((id) => classroomService.deleteQuiz(id, teacherUser.uid));
}
