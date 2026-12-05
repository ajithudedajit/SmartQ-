/**
 * server.js — SmartQ Express Backend
 *
 * Endpoints:
 *   GET  /api/health                  — health check and Groq AI status
 *   GET  /api/patterns                — list available examination patterns
 *   GET  /api/patterns/:id            — get full pattern rules and structure
 *   POST /api/extract                 — upload PDF, run Python extractor
 *   POST /api/modules/normalize       — convert page-wise JSON to module-wise notes
 *   POST /api/modules/override        — update user-edited module assignments
 *   POST /api/generate/paper          — generate VTU question paper (Full Exam or Module Practice)
 *   POST /api/generate/replace-question — replace single question/part with duplicate checks
 *   POST /api/generate/mcq            — generate multiple-choice questions
 *   POST /api/generate/replace-mcq    — replace single MCQ with duplicate checks
 *   POST /api/validate/paper          — validate paper against pattern rules V01-V21
 *   POST /api/export/paper            — export formatted paper or MCQs as TXT or JSON
 */

'use strict';

// Suppress external Google Auth fromJSON deprecation warnings in terminal
const _origConsoleWarn = console.warn;
console.warn = function (...args) {
  if (typeof args[0] === 'string' && args[0].includes('fromJSON') && args[0].includes('deprecated')) {
    return;
  }
  _origConsoleWarn.apply(console, args);
};
process.on('warning', (warning) => {
  if (warning.message && warning.message.includes('fromJSON')) return;
});

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
require('dotenv').config({ path: path.resolve(process.cwd(), 'backend/.env') });
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const { randomUUID: uuidv4 } = require('crypto');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');

// Services
const patternService = require('./services/patternService');
const moduleAggregator = require('./services/moduleAggregator');
const groqService = require('./services/groqService');
const losslessIndexService = require('./services/losslessIndexService');
const retrievalService = require('./services/retrievalService');
const questionGenerator = require('./services/questionGenerator');
const validationService = require('./services/validationService');
const exportService = require('./services/exportService');
const simpleNotesService = require('./services/simpleNotesService');
const imageSearchService = require('./services/imageSearchService');
const firebaseAdmin = require('./services/firebaseAdmin');
const roleService = require('./services/roleService');
const studentDataService = require('./services/studentDataService');
const allocationService = require('./services/allocationService');

// Auth Routes & Middleware
const authRoutes = require('./routes/authRoutes');
const { verifyFirebaseToken, requireTeacher, requireStudent } = require('./middleware/authMiddleware');

const PORT = process.env.PORT || 3001;
const PYTHON_SCRIPT = path.join(__dirname, 'python', 'extractor.py');
const TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes per extraction

// Auto-detect venv Python (Windows: venv\Scripts\python.exe, Unix: venv/bin/python)
function detectPython() {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
  const venvWin = path.join(__dirname, 'venv', 'Scripts', 'python.exe');
  const venvUnix = path.join(__dirname, 'venv', 'bin', 'python');
  if (fs.existsSync(venvWin)) return venvWin;
  if (fs.existsSync(venvUnix)) return venvUnix;
  return 'python';
}
const PYTHON_BIN = detectPython();

// ---------------------------------------------------------------------------
// Temp upload directory
// ---------------------------------------------------------------------------
const TMP_DIR = path.join(os.tmpdir(), 'smartq-uploads');
if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Multer storage
// ---------------------------------------------------------------------------
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, TMP_DIR),
  filename: (_req, _file, cb) => cb(null, `${uuidv4()}.pdf`),
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter(_req, file, cb) {
    if (
      file.mimetype !== 'application/pdf' &&
      !file.originalname.toLowerCase().endsWith('.pdf')
    ) {
      return cb(new Error('Only PDF files are accepted.'));
    }
    cb(null, true);
  },
});

// ---------------------------------------------------------------------------
// App setup
// ---------------------------------------------------------------------------
const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '50mb' }));

// ---------------------------------------------------------------------------
// Authentication & Role-Based Routes
// ---------------------------------------------------------------------------
app.use('/api/auth', authRoutes);

// Teacher-only protected endpoint (Enforces role === 'teacher' && email_verified === true)
app.get('/api/teacher/workspace', verifyFirebaseToken, requireTeacher, (req, res) => {
  res.json({
    success: true,
    message: 'Authorized Teacher Workspace API access granted.',
    user: req.user,
  });
});

// Student-only protected endpoint (Enforces role === 'student')
app.get('/api/student/workspace', verifyFirebaseToken, requireStudent, (req, res) => {
  res.json({
    success: true,
    message: 'Student Workspace API access granted.',
    user: req.user,
  });
});

// Student records endpoints (strict per-student data isolation by verified Firebase UID)
app.get('/api/student/records', verifyFirebaseToken, requireStudent, (req, res) => {
  const records = studentDataService.getStudentRecords(req.user.uid);
  res.json({ success: true, records });
});

app.post('/api/student/records/upload', verifyFirebaseToken, requireStudent, (req, res) => {
  const record = studentDataService.recordStudentUpload(req.user.uid, req.body);
  res.json({ success: true, record });
});

app.post('/api/student/records/notes', verifyFirebaseToken, requireStudent, (req, res) => {
  const record = studentDataService.recordStudentNotes(req.user.uid, req.body);
  res.json({ success: true, record });
});

app.delete('/api/student/records/:id', verifyFirebaseToken, requireStudent, (req, res) => {
  const success = studentDataService.deleteStudentRecord(req.user.uid, req.params.id);
  res.json({ success });
});

// Rate limit: 30 extraction requests per minute
const extractLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: 'Too many requests. Please wait a moment before trying again.' },
});

// ---------------------------------------------------------------------------
// Utility: validate PDF magic bytes
// ---------------------------------------------------------------------------
function validatePdfMagic(filePath) {
  const buf = Buffer.alloc(5);
  const fd = fs.openSync(filePath, 'r');
  fs.readSync(fd, buf, 0, 5, 0);
  fs.closeSync(fd);
  return buf.toString('ascii', 0, 5) === '%PDF-';
}

// ---------------------------------------------------------------------------
// Utility: run Python extractor with streaming progress callbacks
// ---------------------------------------------------------------------------
function runPythonExtractor(pdfPath, options = {}, onProgress = null) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ pdfPath, options });

    let stdoutBuffer = '';
    let stderr = '';
    let timedOut = false;
    let finalResult = null;

    const child = spawn(PYTHON_BIN, [PYTHON_SCRIPT], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      reject(new Error('Python extractor timed out after 5 minutes.'));
    }, TIMEOUT_MS);

    child.stdin.on('error', () => {});
    child.stdin.write(payload);
    child.stdin.end();

    child.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk.toString();
      const lines = stdoutBuffer.split('\n');
      stdoutBuffer = lines.pop();

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('PROGRESS:')) {
          try {
            const data = JSON.parse(trimmed.slice(9));
            if (onProgress) onProgress(data);
          } catch {
            // ignore
          }
        } else if (trimmed.startsWith('RESULT:')) {
          try {
            finalResult = JSON.parse(trimmed.slice(7));
          } catch (e) {
            console.error('Failed to parse RESULT line:', e.message);
          }
        }
      }
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) return;

      if (stdoutBuffer.trim().startsWith('RESULT:')) {
        try {
          finalResult = JSON.parse(stdoutBuffer.trim().slice(7));
        } catch {
          // ignore
        }
      } else if (!finalResult && stdoutBuffer.trim().startsWith('{')) {
        try {
          finalResult = JSON.parse(stdoutBuffer.trim());
        } catch {
          // ignore
        }
      }

      if (stderr) console.error('[python stderr]', stderr.slice(-1000));

      if (code !== 0 && !finalResult) {
        return reject(new Error(`Python process exited with code ${code}. ${stderr.slice(-300)}`));
      }

      if (finalResult) {
        resolve(finalResult);
      } else {
        reject(new Error('Python extractor produced no result.'));
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(new Error(`Failed to start Python process: ${err.message}. Is Python installed in venv?`));
    });
  });
}

// ---------------------------------------------------------------------------
// Health & Diagnostic Routes
// ---------------------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  const pythonScriptExists = fs.existsSync(PYTHON_SCRIPT);
  const isVercel = Boolean(process.env.VERCEL);
  const pythonAvailable = pythonScriptExists && (!isVercel || Boolean(process.env.PYTHON_BIN));

  res.json({
    ok: true,
    message: pythonAvailable
      ? 'SmartQ backend is running with PyMuPDF, RapidOCR, lossless indexing, and Groq AI.'
      : 'SmartQ backend is running in serverless mode (Groq AI & Classroom active; browser PDF extractor active).',
    groqConfigured: groqService.isConfigured(),
    groqModel: groqService.getModel(),
    pythonScript: pythonScriptExists ? 'found' : 'MISSING',
    pythonAvailable,
    serverless: isVercel,
    pythonBin: PYTHON_BIN,
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/index/build', (req, res) => {
  try {
    const extractionResult = req.body.extractionResult || req.body.pages || req.body;
    const filename = req.body.filename || 'document.pdf';
    const index = losslessIndexService.buildLosslessIndex(extractionResult, filename);
    res.json({ success: true, index });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/index/integrity', (req, res) => {
  try {
    const { rawExtraction, index } = req.body;
    const check = losslessIndexService.verifyIntegrity(rawExtraction, index);
    res.json({ success: true, integrity: check });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/index/cache/invalidate', (_req, res) => {
  losslessIndexService.invalidateCache();
  res.json({ success: true, message: 'Index cache cleared successfully.' });
});

// ---------------------------------------------------------------------------
// Examination Pattern Routes
// ---------------------------------------------------------------------------

app.get('/api/patterns', (_req, res) => {
  try {
    const list = patternService.listPatterns();
    res.json({ success: true, patterns: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/patterns/:id', (req, res) => {
  try {
    const pattern = patternService.loadPattern(req.params.id);
    res.json({ success: true, pattern });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// PDF Text Extraction Route (Existing preserved pipeline)
// ---------------------------------------------------------------------------

app.post('/api/extract', extractLimiter, upload.single('pdf'), async (req, res) => {
  const tmpFile = req.file?.path;

  function cleanup() {
    if (tmpFile && fs.existsSync(tmpFile)) {
      try { fs.unlinkSync(tmpFile); } catch { /* ignore */ }
    }
  }

  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded or file was rejected.' });
  }

  // On Vercel Node serverless runtime without Python/PyMuPDF, signal browser PDF extractor fallback cleanly
  const isPythonMissing =
    (process.env.VERCEL && !process.env.PYTHON_BIN) || !fs.existsSync(PYTHON_SCRIPT);
  if (isPythonMissing) {
    cleanup();
    return res.status(501).json({
      error: 'PYTHON_UNAVAILABLE',
      fallbackToBrowser: true,
      message: 'Server-side Python extraction is not available in this environment. Switching to browser PDF extractor.',
    });
  }

  try {
    if (!validatePdfMagic(tmpFile)) {
      cleanup();
      return res.status(400).json({ error: 'Uploaded file does not appear to be a valid PDF (bad magic bytes).' });
    }
  } catch (err) {
    cleanup();
    return res.status(500).json({ error: `Failed to validate file: ${err.message}` });
  }

  let options = {};
  if (req.body?.options) {
    try { options = JSON.parse(req.body.options); } catch { /* ignore */ }
  }

  const acceptsSSE = req.headers.accept && req.headers.accept.includes('text/event-stream');

  if (acceptsSSE) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event, data) => {
      if (!res.writableEnded && !res.destroyed) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    try {
      const result = await runPythonExtractor(tmpFile, options, (prog) => {
        sendEvent('progress', prog);
      });
      cleanup();
      sendEvent('result', result);
      if (!res.writableEnded) res.end();
    } catch (err) {
      cleanup();
      console.error('[extract error]', err.message);
      sendEvent('error', { error: err.message, fallbackToBrowser: true });
      if (!res.writableEnded) res.end();
    }
  } else {
    try {
      const result = await runPythonExtractor(tmpFile, options);
      cleanup();
      return res.json(result);
    } catch (err) {
      cleanup();
      console.error('[extract error]', err.message);
      return res.status(500).json({ error: err.message, fallbackToBrowser: true });
    }
  }
});

// ---------------------------------------------------------------------------
// Module Normalization & Aggregation Routes
// ---------------------------------------------------------------------------

app.post('/api/modules/normalize', (req, res) => {
  try {
    const extractionResult = req.body.extractionResult || (req.body.pages ? { pages: req.body.pages } : (Array.isArray(req.body) ? { pages: req.body } : null));
    const filename = req.body.filename || 'notes.pdf';
    if (!extractionResult) {
      return res.status(400).json({ error: 'Missing extractionResult or pages in request body.' });
    }

    const normalized = moduleAggregator.aggregatePagesToModules(extractionResult, filename);
    res.json({ success: true, normalizedDoc: normalized });
  } catch (err) {
    console.error('[normalize error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/modules/override', (req, res) => {
  try {
    const { normalizedDoc, overrides } = req.body;
    if (!normalizedDoc) {
      return res.status(400).json({ error: 'Missing normalizedDoc in request body.' });
    }

    const updated = moduleAggregator.applyModuleOverrides(normalizedDoc, overrides);
    res.json({ success: true, normalizedDoc: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/modules/add-or-update', (req, res) => {
  try {
    const { normalizedDoc, moduleData } = req.body;
    if (!moduleData || !moduleData.moduleNumber) {
      return res.status(400).json({ error: 'Missing moduleData or moduleNumber in request body.' });
    }
    const updated = moduleAggregator.addOrUpdateModule(normalizedDoc, moduleData);
    // Invalidate cache for replaced notes
    losslessIndexService.invalidateCache();
    res.json({ success: true, normalizedDoc: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/modules/remove', (req, res) => {
  try {
    const { normalizedDoc, moduleNumber } = req.body;
    if (!moduleNumber) {
      return res.status(400).json({ error: 'Missing moduleNumber in request body.' });
    }
    const updated = moduleAggregator.removeModule(normalizedDoc, moduleNumber);
    losslessIndexService.invalidateCache();
    res.json({ success: true, normalizedDoc: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/modules/taught-portions', (req, res) => {
  try {
    const { normalizedDoc, moduleNumber, taughtPortions } = req.body;
    if (!normalizedDoc || !moduleNumber) {
      return res.status(400).json({ error: 'Missing normalizedDoc or moduleNumber.' });
    }
    const doc = JSON.parse(JSON.stringify(normalizedDoc));
    const mod = doc.modules.find(m => m.moduleNumber === Number(moduleNumber));
    if (mod) {
      mod.taughtPortions = taughtPortions;
    }
    res.json({ success: true, normalizedDoc: doc });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Long-Answer Question Paper Generation Routes (Teacher Only)
// ---------------------------------------------------------------------------

app.post('/api/generate/paper', verifyFirebaseToken, requireTeacher, async (req, res) => {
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
    console.error('[generate paper error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/allocation/config', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const { assessmentType = 'practice', availableModules = [1], options = {} } = req.body;
    const config = allocationService.getAllocationConfig(assessmentType, availableModules, options);
    res.json({ success: true, config });
  } catch (err) {
    console.error('[allocation config error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/allocation/topics', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const { normalizedDoc, allowedModules = [1] } = req.body;
    const topics = allocationService.getTopicsForAllowedModules(normalizedDoc, allowedModules);
    res.json({ success: true, topics });
  } catch (err) {
    console.error('[allocation topics error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/generate/replace-question', verifyFirebaseToken, requireTeacher, async (req, res) => {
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
    console.error('[replace question error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// MCQ Generation Routes (Teacher Only)
// ---------------------------------------------------------------------------

app.post('/api/generate/mcq', verifyFirebaseToken, requireTeacher, async (req, res) => {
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
    console.error('[generate mcq error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/generate/replace-mcq', verifyFirebaseToken, requireTeacher, async (req, res) => {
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
    console.error('[replace mcq error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Validation & Export Routes (Teacher Only)
// ---------------------------------------------------------------------------

app.post('/api/validate/paper', verifyFirebaseToken, requireTeacher, (req, res) => {
  try {
    const { paper, options } = req.body;
    const result = validationService.validateQuestionPaper(paper, options);
    res.json({ success: true, validation: result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/export/paper', verifyFirebaseToken, requireTeacher, (req, res) => {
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

app.post('/api/export/mcq', verifyFirebaseToken, requireTeacher, (req, res) => {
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

// ---------------------------------------------------------------------------
// Simple Notes Generation Routes (Textbook-style conceptual notes)
// ---------------------------------------------------------------------------

app.post('/api/notes/topics', (req, res) => {
  try {
    const { normalizedDoc } = req.body;
    if (!normalizedDoc) {
      return res.status(400).json({ error: 'Missing normalizedDoc in request body.' });
    }

    const result = simpleNotesService.extractTopicsFromDocument(normalizedDoc);
    res.json(result);
  } catch (err) {
    console.error('[notes topics error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notes/generate-batch', async (req, res) => {
  try {
    const { topics, subjectCode, subjectName } = req.body;
    if (!topics || !Array.isArray(topics) || topics.length === 0) {
      return res.status(400).json({ error: 'Missing topics array in request body.' });
    }

    const result = await simpleNotesService.generateNotesBatch({
      topics,
      subjectCode,
      subjectName,
    });

    res.json(result);
  } catch (err) {
    console.error('[generate notes batch error]', err.message);
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/notes/images', async (req, res) => {
  try {
    const { topic, subject } = req.query;
    if (!topic) return res.status(400).json({ error: 'Missing topic query parameter.' });
    const image = await imageSearchService.searchEducationalImage(topic, subject);
    res.json({ success: true, image });
  } catch (err) {
    console.error('[notes image error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notes/images-batch', async (req, res) => {
  try {
    const { topics, subjectName } = req.body;
    const images = await imageSearchService.searchImagesForTopics(topics, subjectName);
    res.json({ success: true, images });
  } catch (err) {
    console.error('[notes images batch error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Advanced Simple Notes Interactive AI Learning Routes (Strictly scoped to Simple Notes)
const simpleNotesLearningRoutes = require('./routes/simpleNotesLearningRoutes');
app.use('/api/notes/learning', simpleNotesLearningRoutes);

// Classroom Sharing & Live Quiz Marks Routes (Teacher -> Student Notes, Papers, Quizzes & Marks)
const classroomRoutes = require('./routes/classroomRoutes');
app.use('/api/classroom', classroomRoutes);

// ---------------------------------------------------------------------------
// Multer error handler
// ---------------------------------------------------------------------------
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File exceeds the 50 MB upload limit.' });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  _next();
});

// ---------------------------------------------------------------------------
// Start Server (local / standalone) & Export App (Vercel serverless)
// ---------------------------------------------------------------------------
if (require.main === module) {
  process.on('uncaughtException', (err) => {
    console.error('[SmartQ uncaughtException]', err?.stack || err?.message || err);
  });
  process.on('unhandledRejection', (reason) => {
    console.error('[SmartQ unhandledRejection]', reason);
  });

  app.listen(PORT, () => {
    console.log(`SmartQ backend running on http://localhost:${PORT}`);
    console.log(`Python binary: ${PYTHON_BIN}`);
    console.log(`Groq AI Configured: ${groqService.isConfigured()} (Model: ${groqService.getModel()})`);
    console.log(`Firebase Admin Configured: ${firebaseAdmin.isConfigured()}`);
    console.log(`Primary Teacher Account: ${roleService.PRIMARY_TEACHER_EMAIL}`);
  });
}

module.exports = app;
