/**
 * classroomRoutes.js — SmartQ Teacher-Student Sharing & Live Quiz Marks Routes
 *
 * Teacher Endpoints (requireTeacher):
 *   GET    /api/classroom/teacher/overview         — All shared notes, papers, quizzes & student marks
 *   POST   /api/classroom/notes/share              — Share generated notes with students
 *   DELETE /api/classroom/notes/:id                — Remove shared notes package
 *   POST   /api/classroom/papers/share             — Share generated question paper with students
 *   DELETE /api/classroom/papers/:id               — Remove shared question paper
 *   POST   /api/classroom/quizzes                  — Create & publish live quiz for students
 *   PATCH  /api/classroom/quizzes/:id              — Update quiz status/options (active/closed/retake)
 *   DELETE /api/classroom/quizzes/:id              — Delete quiz & its submissions
 *   GET    /api/classroom/quizzes/:id/submissions  — Detailed student marks for a quiz
 *
 * Student / Shared Authenticated Endpoints (verifyFirebaseToken):
 *   GET    /api/classroom/student/feed             — Shared notes, papers, active/attempted quizzes
 *   POST   /api/classroom/quizzes/:id/submit       — Submit student quiz answers & grade server-side
 */

'use strict';

const express = require('express');
const router = express.Router();
const classroomService = require('../services/classroomService');
const { verifyFirebaseToken, requireTeacher } = require('../middleware/authMiddleware');

// ---------------------------------------------------------------------------
// Teacher Panel Overview & Distribution Routes
// ---------------------------------------------------------------------------

router.get('/teacher/overview', verifyFirebaseToken, requireTeacher, (_req, res) => {
  try {
    const overview = classroomService.getTeacherOverview();
    res.json({ success: true, ...overview });
  } catch (err) {
    console.error('[classroom teacher overview error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post('/notes/share', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const record = classroomService.shareNotes(req.user, req.body);
    res.json({ success: true, sharedNote: record });
  } catch (err) {
    console.error('[classroom share notes error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

router.delete('/notes/:id', verifyFirebaseToken, requireTeacher, (req, res) => {
  const deleted = classroomService.deleteSharedNotes(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Shared notes package not found.' });
  }
  res.json({ success: true });
});

router.post('/papers/share', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const record = classroomService.sharePaper(req.user, req.body);
    res.json({ success: true, sharedPaper: record });
  } catch (err) {
    console.error('[classroom share paper error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

router.delete('/papers/:id', verifyFirebaseToken, requireTeacher, (req, res) => {
  const deleted = classroomService.deleteSharedPaper(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Shared question paper not found.' });
  }
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Teacher Quiz Conduct & Marks Routes
// ---------------------------------------------------------------------------

router.post('/quizzes', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const quiz = classroomService.createQuiz(req.user, req.body);
    res.json({ success: true, quiz });
  } catch (err) {
    console.error('[classroom create quiz error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

router.patch('/quizzes/:id', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const updated = classroomService.updateQuiz(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }
    res.json({ success: true, quiz: updated });
  } catch (err) {
    console.error('[classroom update quiz error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

router.delete('/quizzes/:id', verifyFirebaseToken, requireTeacher, (req, res) => {
  const deleted = classroomService.deleteQuiz(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Quiz not found.' });
  }
  res.json({ success: true });
});

router.get('/quizzes/:id/submissions', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const data = classroomService.getQuizSubmissions(req.params.id);
    if (!data) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }
    res.json({ success: true, ...data });
  } catch (err) {
    console.error('[classroom submissions error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Student Feed & Quiz Attendance Routes
// ---------------------------------------------------------------------------

router.get('/student/feed', verifyFirebaseToken, (req, res) => {
  try {
    const feed = classroomService.getStudentFeed(req.user);
    res.json({ success: true, ...feed });
  } catch (err) {
    console.error('[classroom student feed error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post('/quizzes/:id/submit', verifyFirebaseToken, (req, res) => {
  try {
    const submission = classroomService.submitQuizAttempt(req.user, req.params.id, req.body);
    res.json({ success: true, submission });
  } catch (err) {
    console.error('[classroom submit quiz error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
