/**
 * simpleNotesLearningRoutes.js — Isolated Express Router for Simple Notes Interactive Learning System
 *
 * Mounted at /api/notes/learning/*
 * All persistence endpoints enforce per-user ownership isolation using verified req.user.uid.
 */

'use strict';

const express = require('express');
const router = express.Router();
const { verifyFirebaseToken } = require('../middleware/authMiddleware');
const learningService = require('../services/simpleNotes/simpleNotesLearningService');
const learningStore = require('../services/simpleNotes/simpleNotesStore');

// Apply existing token verifier to identify owner UID cleanly for both students & teachers
router.use(verifyFirebaseToken);

function getOwnerUid(req) {
  return req.user?.uid || 'local_user';
}

// 1. Document Intelligence Engine: Analyze structure, hierarchy, formulas, simulations & Knowledge Graph
router.post('/analyze', (req, res) => {
  try {
    const { normalizedDoc } = req.body || {};
    if (!normalizedDoc || typeof normalizedDoc !== 'object') {
      return res.status(400).json({ success: false, error: 'Missing normalizedDoc in request body.' });
    }
    const analysis = learningService.analyzeDocumentIntelligence(normalizedDoc);
    return res.json(analysis);
  } catch (err) {
    console.error('[SimpleNotes /analyze error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 2. Modular Topic Learning Package Generation (5-level explanations, pedagogy, examples, visuals, quiz, flashcards, exam prep)
router.post('/generate-topic', async (req, res) => {
  try {
    const { topic, subjectName, subjectCode, difficulty, learningMode, documentTitle } = req.body || {};
    if (!topic || typeof topic !== 'object' || !topic.topicTitle) {
      return res.status(400).json({ success: false, error: 'Missing valid topic object with topicTitle.' });
    }
    const result = await learningService.generateTopicLearningModule({
      topic,
      subjectName,
      subjectCode,
      difficulty,
      learningMode,
      documentTitle,
    });
    return res.json(result);
  } catch (err) {
    console.error('[SimpleNotes /generate-topic error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 3. Targeted Single-Component Regeneration (simpler, deeper, analogy, example, visualization, harder_quiz, remediation)
router.post('/regenerate-component', async (req, res) => {
  try {
    const { topic, currentNote, action, subjectName, weakConcepts } = req.body || {};
    const allowedActions = ['simpler', 'deeper', 'analogy', 'example', 'visualization', 'harder_quiz', 'remediation'];
    if (!allowedActions.includes(action)) {
      return res.status(400).json({ success: false, error: `Invalid regeneration action "${action}".` });
    }
    const result = await learningService.regenerateComponent({
      topic,
      currentNote,
      action,
      subjectName,
      weakConcepts: Array.isArray(weakConcepts) ? weakConcepts : [],
    });
    return res.json(result);
  } catch (err) {
    console.error('[SimpleNotes /regenerate-component error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 4. Textbook Diagram Intelligence
router.post('/explain-diagram', async (req, res) => {
  try {
    const { topic, imageCaption, pageNumber, mode, subjectName } = req.body || {};
    const result = await learningService.explainTextbookDiagram({
      topic,
      imageCaption,
      pageNumber: Number(pageNumber) || 1,
      mode: mode || 'explain',
      subjectName,
    });
    return res.json(result);
  } catch (err) {
    console.error('[SimpleNotes /explain-diagram error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 5. Contextual AI Teacher (Direct / Guided / Exam modes + Quick Actions + Mistake Review)
router.post('/ai-teacher', async (req, res) => {
  try {
    const { question, mode, quickAction, context } = req.body || {};
    const validModes = ['direct', 'guided', 'exam'];
    const safeMode = validModes.includes(mode) ? mode : 'direct';
    const result = await learningService.askAITeacher({
      question,
      mode: safeMode,
      quickAction,
      context: context || {},
    });
    return res.json(result);
  } catch (err) {
    console.error('[SimpleNotes /ai-teacher error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 6. Evaluate Knowledge Check + Record Adaptive Mastery & Mistake Log
router.post('/evaluate-quiz', async (req, res) => {
  try {
    const { docHash, topicId, topicTitle, questionObj, studentAnswer, confidence } = req.body || {};
    if (!questionObj || typeof questionObj !== 'object') {
      return res.status(400).json({ success: false, error: 'Missing questionObj.' });
    }

    const evaluation = await learningService.evaluateQuizAnswer({
      questionObj,
      studentAnswer,
      topicTitle,
    });

    const uid = getOwnerUid(req);
    const adaptive = await learningStore.recordQuizOutcome(uid, docHash || 'default_doc', {
      topicId: topicId || 'general',
      topicTitle: topicTitle || '',
      questionId: questionObj.id || '',
      question: questionObj.question || '',
      studentAnswer: Array.isArray(studentAnswer) ? studentAnswer.join(' -> ') : String(studentAnswer || ''),
      correctAnswer: questionObj.correctAnswer || (questionObj.correctOrder || []).join(' -> '),
      isCorrect: evaluation.isCorrect,
      misconception: evaluation.misconception,
      confidence,
    });

    return res.json({
      ...evaluation,
      mastery: adaptive.mastery,
      recentMistakes: adaptive.recentMistakes,
    });
  } catch (err) {
    console.error('[SimpleNotes /evaluate-quiz error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 7. Quick Revision Planner (15m / 30m / 1h / custom)
router.post('/revision-plan', async (req, res) => {
  try {
    const { docHash, topics, notesMap, durationMinutes } = req.body || {};
    const uid = getOwnerUid(req);
    const state = await learningStore.getLearningState(uid, docHash || 'default_doc');
    const plan = learningService.buildQuickRevisionPlan({
      topics: Array.isArray(topics) ? topics : [],
      notesMap: notesMap || {},
      learningState: state,
      durationMinutes: Number(durationMinutes) || 30,
    });
    return res.json(plan);
  } catch (err) {
    console.error('[SimpleNotes /revision-plan error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 8. Get Per-User Learning State (progress, mastery, mistakes, flashcards, notebook)
router.get('/state/:docHash', async (req, res) => {
  try {
    const uid = getOwnerUid(req);
    const state = await learningStore.getLearningState(uid, req.params.docHash);
    return res.json({ success: true, state });
  } catch (err) {
    console.error('[SimpleNotes GET /state error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 9. Update Progress / Time Spent / Confidence
router.post('/progress', async (req, res) => {
  try {
    const { docHash, topicId, topicTitle, completed, addTimeSec, confidence } = req.body || {};
    const uid = getOwnerUid(req);
    const state = await learningStore.updateProgress(uid, docHash || 'default_doc', {
      topicId,
      topicTitle,
      completed,
      addTimeSec,
      confidence,
    });
    return res.json({ success: true, state });
  } catch (err) {
    console.error('[SimpleNotes /progress error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 10. Spaced Repetition Flashcard Review (SM-2)
router.post('/flashcards/review', async (req, res) => {
  try {
    const { docHash, cardId, front, back, topicId, topicTitle, rating, bookmarked } = req.body || {};
    const uid = getOwnerUid(req);
    const card = await learningStore.reviewFlashcard(uid, docHash || 'default_doc', {
      cardId,
      front,
      back,
      topicId,
      topicTitle,
      rating,
      bookmarked,
    });
    const state = await learningStore.getLearningState(uid, docHash || 'default_doc');
    return res.json({ success: true, card, state });
  } catch (err) {
    console.error('[SimpleNotes /flashcards/review error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 11. Personal Notebook & Bookmarks CRUD (strictly scoped to owner UID)
router.post('/notebook', async (req, res) => {
  try {
    const { docHash, type, item } = req.body || {};
    const uid = getOwnerUid(req);
    const notebook = await learningStore.upsertNotebookItem(uid, docHash || 'default_doc', {
      type: type || 'note',
      item,
    });
    return res.json({ success: true, notebook });
  } catch (err) {
    console.error('[SimpleNotes POST /notebook error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/notebook/:docHash/:type/:id', async (req, res) => {
  try {
    const uid = getOwnerUid(req);
    const notebook = await learningStore.deleteNotebookItem(uid, req.params.docHash, {
      type: req.params.type,
      id: req.params.id,
    });
    return res.json({ success: true, notebook });
  } catch (err) {
    console.error('[SimpleNotes DELETE /notebook error]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
