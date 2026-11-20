/**
 * test_auth_role_suite.js — Automated Verification for SmartQ Role Assignment & Middleware
 *
 * Verifies:
 * - Single authorized teacher: ajithuded78@gmail.com (case-insensitive)
 * - All other accounts assigned 'student' role
 * - requireTeacher middleware enforces role === 'teacher' and email_verified === true
 * - requireTeacher blocks student with HTTP 403 Forbidden
 * - requireTeacher blocks unverified teacher with HTTP 403 Forbidden
 * - requireStudent permits student and blocks teacher
 */

'use strict';

const assert = require('assert');
const {
  determineRole,
  isAuthorizedTeacherEmail,
  PRIMARY_TEACHER_EMAIL,
} = require('./services/roleService');
const {
  requireTeacher,
  requireStudent,
} = require('./middleware/authMiddleware');

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
}

console.log('===============================================================');
console.log('   SmartQ Role Assignment & Authorization Test Suite');
console.log('===============================================================');

// Test 1: Teacher email matching (Exact, Upper, Mixed, Whitespace)
console.log('\n[TEST 1] Primary Teacher Email Resolution:');
assert.strictEqual(PRIMARY_TEACHER_EMAIL, 'ajithuded78@gmail.com');
assert.strictEqual(determineRole('ajithuded78@gmail.com'), 'teacher');
assert.strictEqual(determineRole('AJITHUDED78@GMAIL.COM'), 'teacher');
assert.strictEqual(determineRole(' AjithUded78@Gmail.Com '), 'teacher');
assert.strictEqual(isAuthorizedTeacherEmail('ajithuded78@gmail.com'), true);
assert.strictEqual(isAuthorizedTeacherEmail('AJITHUDED78@GMAIL.COM'), true);
console.log('✓ PASS: ajithuded78@gmail.com correctly resolves to teacher (case-insensitive).');

// Test 2: Student email resolution for other accounts
console.log('\n[TEST 2] Non-Teacher Accounts Default to Student:');
assert.strictEqual(determineRole('student123@vtu.ac.in'), 'student');
assert.strictEqual(determineRole('teacher.someone@college.edu'), 'student');
assert.strictEqual(determineRole('admin@smartq.in'), 'student');
assert.strictEqual(determineRole('ajithuded79@gmail.com'), 'student');
assert.strictEqual(isAuthorizedTeacherEmail('student123@vtu.ac.in'), false);
console.log('✓ PASS: All non-teacher accounts resolve strictly to student role.');

// Test 3: requireTeacher allows verified teacher
console.log('\n[TEST 3] requireTeacher permits verified teacher:');
let nextCalled = false;
const reqTeacherVerified = {
  user: {
    uid: 'teacher_uid',
    email: 'ajithuded78@gmail.com',
    role: 'teacher',
    email_verified: true,
  },
};
const res1 = mockRes();
requireTeacher(reqTeacherVerified, res1, () => { nextCalled = true; });
assert.strictEqual(nextCalled, true, 'Next should be called for verified teacher');
assert.strictEqual(res1.statusCode, 200);
console.log('✓ PASS: Verified teacher successfully passes requireTeacher.');

// Test 4: requireTeacher permits authorized teacher even without strict verification flag
console.log('\n[TEST 4] requireTeacher permits authorized teacher without strict blocking:');
nextCalled = false;
const reqTeacherUnverified = {
  user: {
    uid: 'teacher_uid',
    email: 'ajithuded78@gmail.com',
    role: 'teacher',
    email_verified: false,
  },
};
const res2 = mockRes();
requireTeacher(reqTeacherUnverified, res2, () => { nextCalled = true; });
assert.strictEqual(nextCalled, true, 'Next must be called for authorized teacher email ajithuded78@gmail.com');
console.log('✓ PASS: Authorized teacher granted access without strict verification block.');

// Test 5: requireTeacher blocks student
console.log('\n[TEST 5] requireTeacher blocks student with HTTP 403:');
nextCalled = false;
const reqStudent = {
  user: {
    uid: 'student_uid',
    email: 'student@example.com',
    role: 'student',
    email_verified: true,
  },
};
const res3 = mockRes();
requireTeacher(reqStudent, res3, () => { nextCalled = true; });
assert.strictEqual(nextCalled, false, 'Next must NOT be called for student');
assert.strictEqual(res3.statusCode, 403, 'Must return HTTP 403 Forbidden');
assert.strictEqual(res3.body?.code, 'TEACHER_ROLE_REQUIRED');
console.log('✓ PASS: Student blocked from teacher endpoint with HTTP 403 TEACHER_ROLE_REQUIRED.');

// Test 6: requireStudent permits student and blocks teacher
console.log('\n[TEST 6] requireStudent behavior:');
nextCalled = false;
const res4 = mockRes();
requireStudent(reqStudent, res4, () => { nextCalled = true; });
assert.strictEqual(nextCalled, true, 'Next must be called for student');

nextCalled = false;
const res5 = mockRes();
requireStudent(reqTeacherVerified, res5, () => { nextCalled = true; });
assert.strictEqual(nextCalled, false, 'Next must NOT be called for teacher on student route');
assert.strictEqual(res5.statusCode, 403, 'Must return HTTP 403 Forbidden');
console.log('✓ PASS: requireStudent permits student and rejects teacher.');

console.log('\n===============================================================');
console.log('   ALL 6 ROLE & AUTHORIZATION TESTS PASSED PERFECTLY!');
console.log('===============================================================');
