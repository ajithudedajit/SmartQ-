/**
 * studentDataService.js — SmartQ Student Data Ownership & Storage Service
 *
 * Enforces strict per-student data isolation using verified Firebase UID.
 * Stored records are associated exclusively with the authenticated student.
 */

'use strict';

const { createPersistentStore } = require('./persistentStore');
const storage = createPersistentStore('student_records', {}, { perUser: true, defaultUser: 'guest' });

/**
 * Get all records owned by a student UID.
 * @param {string} studentUid - Verified Firebase UID
 */
function getStudentRecords(studentUid) {
  const recordsStore = storage.load();
  if (!studentUid) return { uploads: [], notes: [], activities: [] };
  const userBucket = Object.hasOwn(recordsStore, studentUid) ? recordsStore[studentUid] : { uploads: [], notes: [], activities: [] };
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
  const recordsStore = storage.load();
  if (!studentUid) throw new Error('studentUid is required.');

  if (!Object.hasOwn(recordsStore, studentUid)) {
    Object.defineProperty(recordsStore, studentUid, { value: { uploads: [], notes: [], activities: [] }, enumerable: true });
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

  storage.save();
  return record;
}

/**
 * Record student-generated study notes.
 * @param {string} studentUid - Verified Firebase UID
 * @param {Object} notesMeta - { topicCount, subjectCode, subjectName, topics }
 */
function recordStudentNotes(studentUid, notesMeta) {
  const recordsStore = storage.load();
  if (!studentUid) throw new Error('studentUid is required.');

  if (!Object.hasOwn(recordsStore, studentUid)) {
    Object.defineProperty(recordsStore, studentUid, { value: { uploads: [], notes: [], activities: [] }, enumerable: true });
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

  storage.save();
  return record;
}

/**
 * Delete a student-owned record.
 * Validates ownership before deletion.
 */
function deleteStudentRecord(studentUid, recordId) {
  const recordsStore = storage.load();
  if (!studentUid || !recordId) return false;
  if (!Object.hasOwn(recordsStore, studentUid)) return false;
  const userBucket = recordsStore[studentUid];

  const initialUploadLen = userBucket.uploads.length;
  userBucket.uploads = userBucket.uploads.filter((r) => r.id !== recordId);

  const initialNotesLen = userBucket.notes.length;
  userBucket.notes = userBucket.notes.filter((r) => r.id !== recordId);

  const modified = userBucket.uploads.length !== initialUploadLen || userBucket.notes.length !== initialNotesLen;
  if (modified) storage.save();
  return modified;
}

module.exports = {
  getStudentRecords: storage.wrap(getStudentRecords),
  recordStudentUpload: storage.wrap(recordStudentUpload),
  recordStudentNotes: storage.wrap(recordStudentNotes),
  deleteStudentRecord: storage.wrap(deleteStudentRecord),
};
