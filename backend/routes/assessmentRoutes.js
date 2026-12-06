'use strict';

const { Router } = require('express');
const { verifyFirebaseToken, requireTeacher } = require('../middleware/authMiddleware');
const questionGenerator = require('../services/questionGenerator');
const allocationService = require('../services/allocationService');
const validationService = require('../services/validationService');
const exportService = require('../services/exportService');

const router = Router();

// ---------------------------------------------------------------------------
// Long-Answer Question Paper Generation Routes (Teacher Only)
// ---------------------------------------------------------------------------

router.post('/generate/paper', verifyFirebaseToken, requireTeacher, async (req, res) => {
  try {
    const {
      normalizedDoc,
      patternId = 'vtu_pattern_BCS502_2022_corrected',
      mode = 'module_practice',
      assessmentType,
      allocationMode,
      questionParts = [],
      selectedModules = [1],
      questionModuleMapping = {},
      taughtPortions = {},
      marksConfig = {},
      history = [],
      allowOfflineFallback = false,
      subjectCode,
      subjectName,
      paperMeta,
    } = req.body;

    if (!normalizedDoc) {
      return res.status(400).json({ error: 'Missing normalizedDoc in request body.' });
    }

    const paper = await questionGenerator.generatePaper({
      normalizedDoc,
      patternId,
      mode,
      assessmentType: assessmentType || (mode === 'ia2' ? 'ia2' : mode === 'ia' ? 'ia1' : mode),
      allocationMode,
      questionParts,
      selectedModules,
      questionModuleMapping,
      taughtPortions,
      marksConfig,
      history,
      allowOfflineFallback,
      subjectCode,
      subjectName,
      paperMeta,
    });

    res.json({ success: true, paper });
  } catch (err) {
    console.error('[generate paper error]', err.cause?.message || err.message);
    res.status(err.status || 400).json({ error: err.message, code: err.code || 'INVALID_ASSESSMENT_REQUEST' });
  }
});

router.post('/allocation/config', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const { assessmentType = 'practice', availableModules = [1], options = {} } = req.body;
    const config = allocationService.getAllocationConfig(assessmentType, availableModules, options);
    res.json({ success: true, config });
  } catch (err) {
    console.error('[allocation config error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

router.post('/allocation/topics', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const { normalizedDoc, allowedModules = [1] } = req.body;
    const topics = allocationService.getTopicsForAllowedModules(normalizedDoc, allowedModules);
    res.json({ success: true, topics });
  } catch (err) {
    console.error('[allocation topics error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

router.post('/generate/replace-question', verifyFirebaseToken, requireTeacher, async (req, res) => {
  try {
    const {
      paper,
      questionNumber,
      partLabel,
      normalizedDoc,
      patternId = 'vtu_pattern_BCS502_2022_corrected',
      history = [],
      allowOfflineFallback = false,
    } = req.body;

    if (!paper || !questionNumber || !normalizedDoc) {
      return res.status(400).json({ error: 'Missing paper, questionNumber, or normalizedDoc.' });
    }

    const updatedPaper = await questionGenerator.replaceQuestion({
      paper,
      questionNumber: Number(questionNumber),
      partLabel,
      normalizedDoc,
      patternId,
      history,
      allowOfflineFallback,
    });

    res.json({ success: true, paper: updatedPaper });
  } catch (err) {
    console.error('[replace question error]', err.cause?.message || err.message);
    res.status(err.status || 400).json({ error: err.message, code: err.code || 'INVALID_ASSESSMENT_REQUEST' });
  }
});

// ---------------------------------------------------------------------------
// MCQ Generation Routes (Teacher Only)
// ---------------------------------------------------------------------------

router.post('/generate/mcq', verifyFirebaseToken, requireTeacher, async (req, res) => {
  try {
    const {
      normalizedDoc,
      count = 20,
      selectedModules = [],
      taughtPortions = {},
      history = [],
      allowOfflineFallback = false,
    } = req.body;

    if (!normalizedDoc) {
      return res.status(400).json({ error: 'Missing normalizedDoc in request body.' });
    }

    const mcqSet = await questionGenerator.generateMCQs({
      normalizedDoc,
      count: Number(count),
      selectedModules,
      taughtPortions,
      history,
      allowOfflineFallback,
    });

    res.json({ success: true, mcqSet });
  } catch (err) {
    console.error('[generate mcq error]', err.cause?.message || err.message);
    res.status(err.status || 400).json({ error: err.message, code: err.code || 'INVALID_ASSESSMENT_REQUEST' });
  }
});

router.post('/generate/replace-mcq', verifyFirebaseToken, requireTeacher, async (req, res) => {
  try {
    const {
      mcqSet,
      mcqIndex,
      normalizedDoc,
      history = [],
      allowOfflineFallback = false,
    } = req.body;

    if (!mcqSet || mcqIndex === undefined || !normalizedDoc) {
      return res.status(400).json({ error: 'Missing mcqSet, mcqIndex, or normalizedDoc.' });
    }

    const updatedSet = await questionGenerator.replaceMCQ({
      mcqSet,
      mcqIndex: Number(mcqIndex),
      normalizedDoc,
      history,
      allowOfflineFallback,
    });

    res.json({ success: true, mcqSet: updatedSet });
  } catch (err) {
    console.error('[replace mcq error]', err.cause?.message || err.message);
    res.status(err.status || 400).json({ error: err.message, code: err.code || 'INVALID_ASSESSMENT_REQUEST' });
  }
});

// ---------------------------------------------------------------------------
// Validation & Export Routes (Teacher Only)
// ---------------------------------------------------------------------------

router.post('/validate/paper', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const { paper, options } = req.body;
    const result = validationService.validateQuestionPaper(paper, options);
    res.json({ success: true, validation: result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/export/paper', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const { paper, format = 'txt' } = req.body;
    if (!paper) {
      return res.status(400).json({ error: 'Missing paper in request body.' });
    }

    if (format === 'txt') {
      const text = exportService.formatPaperAsText(paper);
      res.setHeader('Content-Type', 'text/plain;charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${paper.subjectCode || 'paper'}.txt"`);
      return res.send(text);
    }

    return res.json({ success: true, paper });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/export/mcq', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const { mcqSet, format = 'txt' } = req.body;
    if (!mcqSet) {
      return res.status(400).json({ error: 'Missing mcqSet in request body.' });
    }

    if (format === 'txt') {
      const text = exportService.formatMCQsAsText(mcqSet);
      res.setHeader('Content-Type', 'text/plain;charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="smartq_mcqs.txt"`);
      return res.send(text);
    }

    return res.json({ success: true, mcqSet });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
