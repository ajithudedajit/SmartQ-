/**
 * simpleNotesStore.js — Isolated Per-User Persistence for Simple Notes Learning System
 *
 * Persists learning progress, concept mastery, quiz attempts & mistakes,
 * spaced-repetition flashcards (SM-2), personal notebook items, and bookmarks
 * in an isolated JSON store under backend/data/simple_notes_learning_store.json.
 *
 * Strictly scoped to Simple Notes — does not touch any other tables or data files.
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'smartq-data')
  : path.resolve(__dirname, '../../data');
const STORE_FILE = path.resolve(DATA_DIR, 'simple_notes_learning_store.json');

// Configurable heuristic mastery thresholds (not scientifically validated measurements)
const MASTERY_THRESHOLDS = [
  { min: 95, max: 100, label: 'Mastered', key: 'mastered', color: 'emerald' },
  { min: 80, max: 94, label: 'Strong understanding', key: 'strong', color: 'green' },
  { min: 60, max: 79, label: 'Moderate understanding', key: 'moderate', color: 'amber' },
  { min: 40, max: 59, label: 'Developing understanding', key: 'developing', color: 'orange' },
  { min: 0, max: 39, label: 'Needs foundational understanding', key: 'foundational', color: 'red' },
];

let storeCache = null;

function ensureLoaded() {
  if (storeCache !== null) return storeCache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      storeCache = JSON.parse(raw) || {};
    } else {
      storeCache = {};
      fs.writeFileSync(STORE_FILE, JSON.stringify(storeCache, null, 2), 'utf8');
    }
  } catch (err) {
    console.error('[simpleNotesStore] Load error:', err.message);
    storeCache = {};
  }
  return storeCache;
}

function persist() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(storeCache || {}, null, 2), 'utf8');
  } catch (err) {
    console.error('[simpleNotesStore] Persist error:', err.message);
  }
}

function getMasteryBand(score) {
  const s = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  return MASTERY_THRESHOLDS.find((b) => s >= b.min && s <= b.max) || MASTERY_THRESHOLDS[MASTERY_THRESHOLDS.length - 1];
}

function getBucket(userId, docHash) {
  const safeUser = String(userId || 'guest').slice(0, 128);
  const safeDoc = String(docHash || 'default_doc').slice(0, 128);
  const store = ensureLoaded();
  if (!store[safeUser]) store[safeUser] = {};
  if (!store[safeUser][safeDoc]) {
    store[safeUser][safeDoc] = {
      userId: safeUser,
      docHash: safeDoc,
      updatedAt: new Date().toISOString(),
      completedTopicIds: [],
      timeSpentSec: {}, // { [topicId]: number }
      mastery: {}, // { [topicId]: { score, attempts, correct, incorrect, confidence, weakConcepts[], band, updatedAt } }
      mistakes: [], // recent quiz mistakes for AI Teacher & adaptive review
      flashcards: [], // SM-2 scheduled flashcards
      notebook: {
        notes: [], // personal notes
        bookmarks: [], // bookmarked explanations/examples/diagrams/questions
        highlights: [],
      },
    };
  }
  return store[safeUser][safeDoc];
}

function getLearningState(userId, docHash) {
  const bucket = getBucket(userId, docHash);
  const now = Date.now();
  const dueFlashcards = (bucket.flashcards || []).filter(
    (c) => !c.nextReviewAt || new Date(c.nextReviewAt).getTime() <= now
  );
  const difficultTopics = Object.entries(bucket.mastery || {})
    .filter(([, m]) => (m.score || 0) < 60)
    .map(([topicId, m]) => ({ topicId, ...m }));
  const masteredTopics = Object.entries(bucket.mastery || {})
    .filter(([, m]) => (m.score || 0) >= 80)
    .map(([topicId, m]) => ({ topicId, ...m }));

  return {
    ...bucket,
    revisionSummary: {
      dueFlashcardCount: dueFlashcards.length,
      difficultTopics,
      masteredTopics,
    },
    masteryThresholds: MASTERY_THRESHOLDS,
  };
}

function recordQuizOutcome(userId, docHash, {
  topicId,
  topicTitle = '',
  questionId = '',
  question = '',
  studentAnswer = '',
  correctAnswer = '',
  isCorrect = false,
  misconception = '',
  confidence = null,
}) {
  const bucket = getBucket(userId, docHash);
  const existing = bucket.mastery[topicId] || {
    topicId,
    topicTitle,
    score: 50,
    attempts: 0,
    correct: 0,
    incorrect: 0,
    confidence: 3,
    weakConcepts: [],
  };

  existing.topicTitle = topicTitle || existing.topicTitle;
  existing.attempts += 1;
  if (isCorrect) {
    existing.correct += 1;
    // Weighted mastery progression toward 100
    existing.score = Math.min(100, Math.round(existing.score + (100 - existing.score) * 0.28 + 6));
  } else {
    existing.incorrect += 1;
    existing.score = Math.max(5, Math.round(existing.score - 14));
    if (misconception && !existing.weakConcepts.includes(misconception)) {
      existing.weakConcepts = [misconception, ...existing.weakConcepts].slice(0, 6);
    }
    bucket.mistakes = [
      {
        id: `mistake_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        topicId,
        topicTitle,
        questionId,
        question,
        studentAnswer,
        correctAnswer,
        misconception: misconception || `Needs review on ${topicTitle || topicId}`,
        timestamp: new Date().toISOString(),
      },
      ...(bucket.mistakes || []),
    ].slice(0, 40);
  }

  if (confidence !== null && Number.isFinite(Number(confidence))) {
    existing.confidence = Math.max(1, Math.min(5, Number(confidence)));
  }

  existing.band = getMasteryBand(existing.score);
  existing.updatedAt = new Date().toISOString();
  bucket.mastery[topicId] = existing;
  bucket.updatedAt = new Date().toISOString();
  persist();

  return {
    mastery: existing,
    recentMistakes: bucket.mistakes.slice(0, 10),
  };
}

function updateProgress(userId, docHash, { topicId, completed, addTimeSec = 0, confidence = null, topicTitle = '' }) {
  const bucket = getBucket(userId, docHash);
  if (topicId) {
    if (completed === true && !bucket.completedTopicIds.includes(topicId)) {
      bucket.completedTopicIds.push(topicId);
    } else if (completed === false) {
      bucket.completedTopicIds = bucket.completedTopicIds.filter((id) => id !== topicId);
    }
    if (Number(addTimeSec) > 0) {
      bucket.timeSpentSec[topicId] = (bucket.timeSpentSec[topicId] || 0) + Number(addTimeSec);
    }
    if (confidence !== null && Number.isFinite(Number(confidence))) {
      const m = bucket.mastery[topicId] || {
        topicId,
        topicTitle,
        score: Math.min(100, Number(confidence) * 18),
        attempts: 0,
        correct: 0,
        incorrect: 0,
        weakConcepts: [],
      };
      m.confidence = Math.max(1, Math.min(5, Number(confidence)));
      m.band = getMasteryBand(m.score);
      m.updatedAt = new Date().toISOString();
      bucket.mastery[topicId] = m;
    }
  }
  bucket.updatedAt = new Date().toISOString();
  persist();
  return getLearningState(userId, docHash);
}

/**
 * Configurable SM-2 Spaced Repetition review update.
 * rating: 'again' (1) | 'difficult' (2) | 'good' (4) | 'easy' (5)
 */
function reviewFlashcard(userId, docHash, { cardId, front, back, topicId, topicTitle, rating = 'good', bookmarked }) {
  const bucket = getBucket(userId, docHash);
  let card = (bucket.flashcards || []).find((c) => c.id === cardId);

  if (!card) {
    card = {
      id: cardId || `fc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      topicId: topicId || 'general',
      topicTitle: topicTitle || 'General',
      front: front || '',
      back: back || '',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      status: 'new',
      bookmarked: Boolean(bookmarked),
      createdAt: new Date().toISOString(),
    };
    bucket.flashcards.push(card);
  }

  if (typeof bookmarked === 'boolean') {
    card.bookmarked = bookmarked;
  }

  if (rating) {
    const qMap = { again: 1, difficult: 2, hard: 2, good: 4, easy: 5 };
    const q = qMap[String(rating).toLowerCase()] ?? 4;

    if (q < 3) {
      card.repetitions = 0;
      card.intervalDays = q === 1 ? 0.04 : 1; // ~1 hour for 'again', 1 day for 'difficult'
      card.status = 'difficult';
    } else {
      if (card.repetitions === 0) card.intervalDays = q === 5 ? 3 : 1;
      else if (card.repetitions === 1) card.intervalDays = q === 5 ? 7 : 4;
      else card.intervalDays = Math.round(card.intervalDays * card.easeFactor);

      card.repetitions += 1;
      card.status = card.intervalDays >= 7 ? 'mastered' : 'learning';
    }

    card.easeFactor = Math.max(
      1.3,
      Number((card.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2))
    );
    card.lastReviewedAt = new Date().toISOString();
    card.nextReviewAt = new Date(Date.now() + card.intervalDays * 24 * 60 * 60 * 1000).toISOString();
  }

  bucket.updatedAt = new Date().toISOString();
  persist();
  return card;
}

function upsertNotebookItem(userId, docHash, { type = 'note', item }) {
  const bucket = getBucket(userId, docHash);
  if (!bucket.notebook) bucket.notebook = { notes: [], bookmarks: [], highlights: [] };

  const targetKey = type === 'bookmark' ? 'bookmarks' : type === 'highlight' ? 'highlights' : 'notes';
  const list = bucket.notebook[targetKey] || [];

  const entry = {
    id: item?.id || `${type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    topicId: item?.topicId || '',
    topicTitle: item?.topicTitle || '',
    category: item?.category || type,
    title: String(item?.title || '').slice(0, 140),
    content: String(item?.content || '').slice(0, 4000),
    createdAt: item?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const existingIdx = list.findIndex((x) => x.id === entry.id);
  if (existingIdx >= 0) {
    list[existingIdx] = entry;
  } else {
    list.unshift(entry);
  }
  bucket.notebook[targetKey] = list.slice(0, 100);
  bucket.updatedAt = new Date().toISOString();
  persist();
  return bucket.notebook;
}

function deleteNotebookItem(userId, docHash, { type = 'note', id }) {
  const bucket = getBucket(userId, docHash);
  if (!bucket.notebook) return { notes: [], bookmarks: [], highlights: [] };
  const targetKey = type === 'bookmark' ? 'bookmarks' : type === 'highlight' ? 'highlights' : 'notes';
  bucket.notebook[targetKey] = (bucket.notebook[targetKey] || []).filter((x) => x.id !== id);
  bucket.updatedAt = new Date().toISOString();
  persist();
  return bucket.notebook;
}

module.exports = {
  MASTERY_THRESHOLDS,
  getMasteryBand,
  getLearningState,
  recordQuizOutcome,
  updateProgress,
  reviewFlashcard,
  upsertNotebookItem,
  deleteNotebookItem,
};
