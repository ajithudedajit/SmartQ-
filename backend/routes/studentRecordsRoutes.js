'use strict';

const { Router } = require('express');
const { verifyFirebaseToken, requireStudent } = require('../middleware/authMiddleware');
const studentDataService = require('../services/studentDataService');

const router = Router();
router.use(verifyFirebaseToken, requireStudent);

// Student records endpoints (strict per-student data isolation by verified Firebase UID)
router.get('/', async (req, res) => {
  const records = await studentDataService.getStudentRecords(req.user.uid);
  res.json({ success: true, records });
});

router.post('/upload', async (req, res) => {
  const record = await studentDataService.recordStudentUpload(req.user.uid, req.body);
  res.json({ success: true, record });
});

router.post('/notes', async (req, res) => {
  const record = await studentDataService.recordStudentNotes(req.user.uid, req.body);
  res.json({ success: true, record });
});

router.delete('/:id', async (req, res) => {
  const success = await studentDataService.deleteStudentRecord(req.user.uid, req.params.id);
  res.json({ success });
});

module.exports = router;
