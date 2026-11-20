/**
 * test_student_portal_suite.js — Automated Tests for Student Portal & Data Isolation
 *
 * Verifies:
 * 1. Student can record and retrieve their own uploads and notes
 * 2. Strict per-student data isolation (Student A cannot see Student B's data)
 * 3. requireTeacher blocks Student users from paper generation and teacher endpoints with HTTP 403
 * 4. requireStudent permits Student and blocks Teacher users
 */

'use strict';

const assert = require('assert');
const studentDataService = require('./services/studentDataService');
const { requireTeacher, requireStudent } = require('./middleware/authMiddleware');

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(obj) {
      this.body = obj;
      return this;
    },
  };
  return res;
}

console.log('===============================================================');
console.log('   SmartQ Student Portal & Data Ownership Verification Suite   ');
console.log('===============================================================');

// [TEST 1] Student Records Recording & Retrieval
const studentA_uid = 'student_test_uid_alpha_123';
const studentB_uid = 'student_test_uid_beta_456';

const uploadA = studentDataService.recordStudentUpload(studentA_uid, {
  filename: 'StudentA_DBMS_Notes.pdf',
  fileSize: 4500000,
  pageCount: 18,
  subjectCode: 'BCS502',
  subjectName: 'Database Management Systems',
  moduleCount: 3,
});

assert.strictEqual(uploadA.studentUid, studentA_uid);
assert.strictEqual(uploadA.filename, 'StudentA_DBMS_Notes.pdf');

const recordsA = studentDataService.getStudentRecords(studentA_uid);
assert.ok(recordsA.uploads.some(u => u.id === uploadA.id), 'Student A upload must exist in Student A records');
console.log('[TEST 1] Record student upload: PASS');

// [TEST 2] Student Notes Recording
const notesA = studentDataService.recordStudentNotes(studentA_uid, {
  topicCount: 4,
  subjectCode: 'BCS502',
  subjectName: 'Database Management Systems',
});

assert.strictEqual(notesA.studentUid, studentA_uid);
assert.strictEqual(notesA.topicCount, 4);

const updatedRecordsA = studentDataService.getStudentRecords(studentA_uid);
assert.ok(updatedRecordsA.notes.some(n => n.id === notesA.id), 'Student A notes must exist in Student A records');
console.log('[TEST 2] Record student notes: PASS');

// [TEST 3] Cross-Student Data Isolation (Student B cannot see Student A's records)
const recordsB = studentDataService.getStudentRecords(studentB_uid);
assert.ok(!recordsB.uploads.some(u => u.studentUid === studentA_uid), 'Student B must NOT see Student A uploads');
assert.ok(!recordsB.notes.some(n => n.studentUid === studentA_uid), 'Student B must NOT see Student A notes');
assert.ok(!recordsB.activities.some(a => a.studentUid === studentA_uid), 'Student B must NOT see Student A activities');
console.log('[TEST 3] Cross-student data isolation: PASS');

// [TEST 4] requireTeacher Blocks Student from Teacher APIs (HTTP 403)
const studentReq = {
  user: {
    uid: studentA_uid,
    email: 'student@college.edu',
    role: 'student',
    email_verified: true,
  },
};
const studentRes = mockRes();
let teacherNextCalled = false;
requireTeacher(studentReq, studentRes, () => {
  teacherNextCalled = true;
});

assert.strictEqual(teacherNextCalled, false, 'Student must NOT pass requireTeacher');
assert.strictEqual(studentRes.statusCode, 403, 'requireTeacher must respond with HTTP 403');
assert.strictEqual(studentRes.body.code, 'TEACHER_ROLE_REQUIRED');
console.log('[TEST 4] Student blocked from Teacher APIs with HTTP 403: PASS');

// [TEST 5] requireStudent Permits Student and Blocks Teacher
let studentNextCalled = false;
const studentPermitRes = mockRes();
requireStudent(studentReq, studentPermitRes, () => {
  studentNextCalled = true;
});
assert.strictEqual(studentNextCalled, true, 'Student must pass requireStudent');

const teacherReq = {
  user: {
    uid: 'teacher_uid',
    email: 'ajithuded78@gmail.com',
    role: 'teacher',
    email_verified: true,
  },
};
const teacherBlockRes = mockRes();
let teacherBlockNextCalled = false;
requireStudent(teacherReq, teacherBlockRes, () => {
  teacherBlockNextCalled = true;
});
assert.strictEqual(teacherBlockNextCalled, false, 'Teacher must NOT pass requireStudent');
assert.strictEqual(teacherBlockRes.statusCode, 403);
console.log('[TEST 5] requireStudent permits student and blocks teacher: PASS');

console.log('===============================================================');
console.log('   ALL 5 STUDENT PORTAL & SECURITY TESTS PASSED PERFECTLY!     ');
console.log('===============================================================');
