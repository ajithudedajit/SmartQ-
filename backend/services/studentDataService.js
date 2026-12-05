/**
 * studentDataService.js — SmartQ Student Data Ownership & Storage Service
 *
 * Enforces strict per-student data isolation using verified Firebase UID.
 * Stored records are associated exclusively with the authenticated student.
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'smartq-data')
  : path.resolve(__dirname, '../data');
const STORAGE_FILE = path.resolve(DATA_DIR, 'student_records.json');

// In-memory cache for fast lookups
let recordsStore = {};

function initStorage() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORAGE_FILE)) {
      const raw = fs.readFileSync(STORAGE_FILE, 'utf8');
      recordsStore = JSON.parse(raw) || {};
    } else {
      recordsStore = {};
      fs.writeFileSync(STORAGE_FILE, JSON.stringify(recordsStore, null, 2), 'utf8');
    }
  } catch (err) {
    console.error('[studentDataService] Storage init error:', err.message);
    recordsStore = {};
  }
}

function persistStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORAGE_FILE, JSON.stringify(recordsStore, null, 2), 'utf8');
  } catch (err) {
    console.error('[studentDataService] Persist error:', err.message);
  }
}

// Initialize on module load
initStorage();

/**
 * Get all records owned by a student UID.
 * @param {string} studentUid - Verified Firebase UID
 */
function getStudentRecords(studentUid) {
  if (!studentUid) return { uploads: [], notes: [], activities: [] };
  const userBucket = recordsStore[studentUid] || { uploads: [], notes: [], activities: [] };
  return {
    uploads: [...(userBucket.uploads || [])],
    notes: [...(userBucket.notes || [])],
    activities: [...(userBucket.activities || [])],
  };
}

/**
 * Record a student PDF upload and extraction.
 * @param {string} studentUid - Verified Firebase UID
 * @param {Object} uploadMeta - { filename, fileSize, pageCount, subjectCode, subjectName, moduleCount }
 */
function recordStudentUpload(studentUid, uploadMeta) {
  if (!studentUid) throw new Error('studentUid is required.');

  if (!recordsStore[studentUid]) {
    recordsStore[studentUid] = { uploads: [], notes: [], activities: [] };
  }

  const record = {
    id: `upload_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    studentUid,
    filename: uploadMeta.filename || 'Academic_Notes.pdf',
    fileSize: uploadMeta.fileSize || 0,
    pageCount: uploadMeta.pageCount || 0,
    subjectCode: uploadMeta.subjectCode || 'BCS502',
    subjectName: uploadMeta.subjectName || 'Computer Networks',
    moduleCount: uploadMeta.moduleCount || 0,
    uploadedAt: new Date().toISOString(),
  };

  recordsStore[studentUid].uploads = [record, ...(recordsStore[studentUid].uploads || [])].slice(0, 50);

  // Add activity log
  const activity = {
    id: `act_${Date.now()}`,
    studentUid,
    title: 'PDF extracted',
    desc: record.filename,
    time: 'Just now',
    target: 'study',
    timestamp: Date.now(),
  };
  recordsStore[studentUid].activities = [activity, ...(recordsStore[studentUid].activities || [])].slice(0, 30);

  persistStore();
  return record;
}

/**
 * Record student-generated study notes.
 * @param {string} studentUid - Verified Firebase UID
 * @param {Object} notesMeta - { topicCount, subjectCode, subjectName, topics }
 */
function recordStudentNotes(studentUid, notesMeta) {
  if (!studentUid) throw new Error('studentUid is required.');

  if (!recordsStore[studentUid]) {
    recordsStore[studentUid] = { uploads: [], notes: [], activities: [] };
  }

  const record = {
    id: `notes_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    studentUid,
    topicCount: notesMeta.topicCount || (notesMeta.topics ? notesMeta.topics.length : 1),
    subjectCode: notesMeta.subjectCode || 'BCS502',
    subjectName: notesMeta.subjectName || 'Computer Networks',
    generatedAt: new Date().toISOString(),
  };

  recordsStore[studentUid].notes = [record, ...(recordsStore[studentUid].notes || [])].slice(0, 50);

  // Add activity log
  const activity = {
    id: `act_${Date.now()}`,
    studentUid,
    title: 'Notes generated',
    desc: `${record.topicCount} topic${record.topicCount === 1 ? '' : 's'} – ${record.subjectCode}`,
    time: 'Just now',
    target: 'notes',
    timestamp: Date.now(),
  };
  recordsStore[studentUid].activities = [activity, ...(recordsStore[studentUid].activities || [])].slice(0, 30);

  persistStore();
  return record;
}

/**
 * Delete a student-owned record.
 * Validates ownership before deletion.
 */
function deleteStudentRecord(studentUid, recordId) {
  if (!studentUid || !recordId) return false;
  const userBucket = recordsStore[studentUid];
  if (!userBucket) return false;

  const initialUploadLen = userBucket.uploads.length;
  userBucket.uploads = userBucket.uploads.filter((r) => r.id !== recordId);

  const initialNotesLen = userBucket.notes.length;
  userBucket.notes = userBucket.notes.filter((r) => r.id !== recordId);

  const modified = userBucket.uploads.length !== initialUploadLen || userBucket.notes.length !== initialNotesLen;
  if (modified) persistStore();
  return modified;
}

module.exports = {
  getStudentRecords,
  recordStudentUpload,
  recordStudentNotes,
  deleteStudentRecord,
};
