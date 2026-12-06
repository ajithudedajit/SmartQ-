'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const classroom = require('./services/classroomService');
const records = require('./services/studentDataService');
const learning = require('./services/simpleNotes/simpleNotesStore');
const { createPersistentStore } = require('./services/persistentStore');

async function readAfterRestart([teacherUid, studentUid, quizId]) {
  const overview = await classroom.getTeacherOverview(teacherUid);
  assert.equal(overview.quizzes.find(quiz => quiz.id === quizId).submissions[0].score, 1);
  assert.equal((await records.getStudentRecords(studentUid)).uploads[0].filename, 'routing.pdf');
  const state = await learning.getLearningState(studentUid, 'routing');
  assert.deepEqual(state.completedTopicIds, ['topic-1']);
}

async function run() {
  if (process.argv[2] === '--read') return readAfterRestart(process.argv.slice(3));

  const teacher = { uid: randomUUID(), role: 'teacher' };
  const student = { uid: randomUUID(), role: 'student' };
  const overview = await classroom.getTeacherOverview(teacher.uid);
  await classroom.joinClassroom(student, overview.classroom.inviteCode);
  const quiz = await classroom.createQuiz(teacher, {
    title: 'Routing basics',
    mcqs: [{
      question: 'Which layer makes routing decisions?',
      options: { A: 'Network', B: 'Physical', C: 'Session', D: 'Presentation' },
      correctAnswer: 'A',
    }],
  });
  const attempts = await Promise.all([
    classroom.startQuizAttempt(student, quiz.id),
    classroom.startQuizAttempt(student, quiz.id),
  ]);
  assert.equal(attempts[0].id, attempts[1].id);
  const submissions = await Promise.allSettled(attempts.map(async attempt =>
    classroom.submitQuizAttempt(student, quiz.id, { attemptId: attempt.id, answers: ['A'] })
  ));
  assert.equal(submissions.filter(result => result.status === 'fulfilled').length, 1);

  await records.recordStudentUpload(student.uid, { filename: 'routing.pdf' });
  await learning.updateProgress(student.uid, 'routing', { topicId: 'topic-1', completed: true });
  const verification = spawnSync(process.execPath, [__filename, '--read', teacher.uid, student.uid, quiz.id], { encoding: 'utf8' });
  assert.equal(verification.status, 0, verification.stderr || verification.stdout);
  assert.equal(await classroom.deleteQuiz(quiz.id, teacher.uid), true);
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    const migration = createPersistentStore('migration_test', {}, { perUser: true });
    const legacy = { [student.uid]: { notes: ['Legacy routing notes'] } };
    assert.deepEqual(await migration.importToFirestore(legacy), { imported: 1, existing: 0 });
    assert.deepEqual(await migration.importToFirestore(legacy), { imported: 0, existing: 1 });
    const read = migration.wrap(uid => migration.load()[uid]);
    assert.deepEqual(await read(student.uid), legacy[student.uid]);
  }
  console.log('Persistence, concurrent quiz submission and restart verification passed.');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
