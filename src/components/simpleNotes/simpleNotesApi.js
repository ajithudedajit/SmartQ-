/**
 * simpleNotesApi.js — Isolated Frontend API Client for Simple Notes Interactive Learning System
 *
 * Calls /api/notes/learning/* endpoints and reuses existing extraction helpers
 * without modifying src/lib/apiClient.js.
 */

import { getAuthHeaders, uploadAndExtract, normalizeModules, recordStudentNotes } from '../../lib/apiClient';

const BASE_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://localhost:3001');

async function postJson(endpoint, body, signal) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (HTTP ${res.status})`);
  }
  return data;
}

async function getJson(endpoint) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: { ...authHeaders },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (HTTP ${res.status})`);
  }
  return data;
}

export function analyzeDocumentLearning(normalizedDoc) {
  return postJson('/api/notes/learning/analyze', { normalizedDoc });
}

export function generateTopicLearning(payload, signal) {
  return postJson('/api/notes/learning/generate-topic', payload, signal);
}

export function regenerateLearningComponent(payload) {
  return postJson('/api/notes/learning/regenerate-component', payload);
}

export function explainTextbookDiagramApi(payload) {
  return postJson('/api/notes/learning/explain-diagram', payload);
}

export function askAITeacherApi(payload) {
  return postJson('/api/notes/learning/ai-teacher', payload);
}

export function evaluateQuizApi(payload) {
  return postJson('/api/notes/learning/evaluate-quiz', payload);
}

export function fetchRevisionPlanApi(payload) {
  return postJson('/api/notes/learning/revision-plan', payload);
}

export function fetchLearningStateApi(docHash) {
  return getJson(`/api/notes/learning/state/${encodeURIComponent(docHash || 'default_doc')}`);
}

export function saveLearningProgressApi(payload) {
  return postJson('/api/notes/learning/progress', payload);
}

export function reviewFlashcardApi(payload) {
  return postJson('/api/notes/learning/flashcards/review', payload);
}

export function saveNotebookItemApi(payload) {
  return postJson('/api/notes/learning/notebook', payload);
}

export async function deleteNotebookItemApi(docHash, type, id) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${BASE_URL}/api/notes/learning/notebook/${encodeURIComponent(docHash)}/${encodeURIComponent(type)}/${encodeURIComponent(id)}`,
    { method: 'DELETE', headers: { ...authHeaders } }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to delete item');
  return data;
}

export { uploadAndExtract, normalizeModules, recordStudentNotes };
