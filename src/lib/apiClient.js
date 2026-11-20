/**
 * apiClient.js
 * Typed wrappers around the SmartQ Express backend endpoints.
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

let authTokenProvider = null;

/**
 * Configure dynamic token provider for authenticated backend requests.
 * @param {Function} provider - Async function returning Firebase ID token
 */
export function setAuthTokenProvider(provider) {
  authTokenProvider = provider;
}

/**
 * Obtain authorization headers for authenticated requests.
 * @returns {Promise<Object>}
 */
export async function getAuthHeaders() {
  if (typeof authTokenProvider === 'function') {
    try {
      const token = await authTokenProvider();
      if (token) {
        return { Authorization: `Bearer ${token}` };
      }
    } catch {
      // Continue without token
    }
  }
  return {};
}

/**
 * Upload a PDF file to the backend for server-side extraction.
 * Supports streaming progress updates via Server-Sent Events over HTTP POST.
 *
 * @param {File} file
 * @param {Function} [onProgress] - (percent: number, message: string) => void
 * @param {Object} [options] - extraction options { max_pages, skip_ocr, ocr_word_threshold }
 * @param {AbortSignal} [signal]
 * @returns {Promise<ExtractionResult>}
 */
export async function uploadAndExtract(file, onProgress, options = {}, signal) {
  const formData = new FormData();
  formData.append('pdf', file);
  if (options && Object.keys(options).length > 0) {
    formData.append('options', JSON.stringify(options));
  }

  if (onProgress) onProgress(3, 'Uploading PDF to extraction server...');

  const authHeaders = await getAuthHeaders();

  let response;
  try {
    response = await fetch(`${BASE_URL}/api/extract`, {
      method: 'POST',
      headers: {
        Accept: 'text/event-stream',
        ...authHeaders,
      },
      body: formData,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error(
      'Cannot reach the extraction server. Make sure the backend is running on port 3001.',
      { cause: err }
    );
  }

  if (!response.ok) {
    let errorMsg = `Server error (HTTP ${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson?.error) errorMsg = errJson.error;
    } catch {
      // ignore
    }
    throw new Error(errorMsg);
  }

  // Handle SSE streaming response
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/event-stream') && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let finalResult = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop();

      for (const part of parts) {
        const lines = part.split('\n');
        let event = 'message';
        let dataStr = '';

        for (const line of lines) {
          if (line.startsWith('event: ')) {
            event = line.slice(7).trim();
          } else if (line.startsWith('data: ')) {
            dataStr = line.slice(6).trim();
          }
        }

        if (!dataStr) continue;

        try {
          const parsed = JSON.parse(dataStr);
          if (event === 'progress') {
            if (onProgress) onProgress(parsed.percent ?? 50, parsed.message ?? 'Processing...');
          } else if (event === 'result') {
            finalResult = parsed;
          } else if (event === 'error') {
            throw new Error(parsed.error || 'Server-side extraction failed.');
          }
        } catch (e) {
          if (event === 'error') throw e;
        }
      }
    }

    if (finalResult) return finalResult;
    throw new Error('Extraction stream ended without returning a result.');
  }

  // Fallback if server returned plain JSON
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`Server returned an unreadable response (HTTP ${response.status}).`);
  }

  return body;
}

/**
 * Health-check the backend.
 * Returns { ok: boolean, message: string }
 */
export async function checkBackendHealth() {
  try {
    const res = await fetch(`${BASE_URL}/api/health`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { ok: false, message: 'Backend unhealthy.' };
    const data = await res.json();
    return { ok: true, message: data.message || 'Backend is ready.' };
  } catch {
    return { ok: false, message: 'Backend not reachable.' };
  }
}

/**
 * Fetch available examination patterns.
 */
export async function fetchPatterns() {
  const res = await fetch(`${BASE_URL}/api/patterns`);
  if (!res.ok) throw new Error('Failed to fetch patterns');
  return res.json();
}

/**
 * Normalize page-wise extracted text into module-wise notes.
 * @param {Array} pages
 * @param {Object} [manualOverrides]
 * @param {string} [filename]
 */
export async function normalizeModules(pages, manualOverrides = null, filename = '') {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/modules/normalize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ pages, manualOverrides, filename }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to normalize notes into modules');
  return data;
}

/**
 * Add or update a module in an existing normalized document.
 * @param {Object} normalizedDoc
 * @param {Object} moduleData
 */
export async function addOrUpdateModuleApi(normalizedDoc, moduleData) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/modules/add-or-update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ normalizedDoc, moduleData }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to add or update module');
  return data;
}

/**
 * Generate a VTU question paper (Full Exam or Module Practice).
 */
export async function generatePaper(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/generate/paper`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Question paper generation failed');
  return data;
}

/**
 * Fetch allocation configuration based on assessment type and available modules.
 */
export async function getAllocationConfig(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/allocation/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch allocation config');
  return data;
}

/**
 * Fetch distinct topics for allowed modules.
 */
export async function getAllocationTopics(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/allocation/topics`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch allocation topics');
  return data;
}

/**
 * Replace a single question or subpart in an existing question paper.
 */
export async function replaceQuestion(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/generate/replace-question`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Question replacement failed');
  return data;
}

/**
 * Generate an MCQ question set.
 */
export async function generateMCQs(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/generate/mcq`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'MCQ generation failed');
  return data;
}

/**
 * Replace a single MCQ in an MCQ set.
 */
export async function replaceMCQ(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/generate/replace-mcq`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'MCQ replacement failed');
  return data;
}

/**
 * Validate a question paper against VTU examination constraints.
 */
export async function validatePaper(paper, options = {}) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/validate/paper`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ paper, options }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Paper validation failed');
  return data.validation;
}

/**
 * Export a paper as text or json download.
 */
export async function exportPaper(paper, format = 'txt') {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/export/paper`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ paper, format }),
  });
  if (!res.ok) throw new Error('Paper export failed');
  if (format === 'txt') {
    return await res.text();
  }
  return await res.json();
}

/**
 * Export MCQs as text or json download.
 */
export async function exportMCQs(mcqSet, format = 'txt') {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/export/mcq`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ mcqSet, format }),
  });
  if (!res.ok) throw new Error('MCQ export failed');
  if (format === 'txt') {
    return await res.text();
  }
  return await res.json();
}

/**
 * Add or update notes for a specific module number.
 */
export async function addOrUpdateModuleNotes(normalizedDoc, moduleData) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/modules/add-or-update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ normalizedDoc, moduleData }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update module notes');
  return data.normalizedDoc;
}

/**
 * Remove notes for a specific module number.
 */
export async function removeModuleNotes(normalizedDoc, moduleNumber) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/modules/remove`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ normalizedDoc, moduleNumber }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to remove module notes');
  return data.normalizedDoc;
}

/**
 * Update taught portions for a module.
 */
export async function updateTaughtPortions(normalizedDoc, moduleNumber, taughtPortions) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/modules/taught-portions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ normalizedDoc, moduleNumber, taughtPortions }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update taught portions');
  return data.normalizedDoc;
}

/**
 * Extract offline topic list from normalized document for Simple Notes Generation.
 * @param {Object} normalizedDoc
 */
export async function fetchNotesTopics(normalizedDoc) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/notes/topics`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ normalizedDoc }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to extract topics from document');
  return data;
}

/**
 * Generate study notes for a batch of 1-3 topics using Groq AI.
 * @param {Object} payload { topics: Array, subjectCode: string, subjectName: string }
 */
export async function generateNotesBatch(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/notes/generate-batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to generate notes batch');
  return data;
}

/**
 * Fetch an educational diagram/illustration from Wikimedia Commons.
 * @param {string} topic
 * @param {string} subject
 */
export async function fetchEducationalImage(topic, subject) {
  const params = new URLSearchParams({ topic, ...(subject ? { subject } : {}) });
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/notes/images?${params.toString()}`, {
    headers: { ...authHeaders },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to search image');
  return data.image;
}

/**
 * Fetch educational diagrams for a batch of topics from Wikimedia Commons.
 * @param {Array} topics
 * @param {string} subjectName
 */
export async function fetchImagesBatch(topics, subjectName) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/notes/images-batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ topics, subjectName }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to search images batch');
  return data.images || {};
}

/**
 * Verify session token with backend and synchronize custom claims.
 * @param {string} idToken
 * @param {string} email
 * @param {boolean} emailVerified
 */
export async function verifyBackendSession(idToken, email, emailVerified) {
  const res = await fetch(`${BASE_URL}/api/auth/verify-session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ idToken, email, emailVerified }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Backend session verification failed');
  return data;
}

/**
 * Fetch protected teacher workspace metadata.
 */
export async function fetchTeacherWorkspace() {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/teacher/workspace`, {
    headers: { ...authHeaders },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to access Teacher Workspace');
  return data;
}

/**
 * Fetch protected student workspace metadata.
 */
export async function fetchStudentWorkspace() {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/student/workspace`, {
    headers: { ...authHeaders },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to access Student Workspace');
  return data;
}

/**
 * Fetch all records owned by the authenticated student.
 */
export async function fetchStudentRecords() {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/student/records`, {
    headers: { ...authHeaders },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch student records');
  return data.records || { uploads: [], notes: [], activities: [] };
}

/**
 * Record a student PDF upload on the backend.
 * @param {Object} uploadMeta
 */
export async function recordStudentUpload(uploadMeta) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/student/records/upload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(uploadMeta),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to record student upload');
  return data.record;
}

/**
 * Record student generated notes on the backend.
 * @param {Object} notesMeta
 */
export async function recordStudentNotes(notesMeta) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/student/records/notes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(notesMeta),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to record student notes');
  return data.record;
}

/**
 * Delete a student record by ID.
 * @param {string} recordId
 */
export async function deleteStudentRecord(recordId) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/student/records/${recordId}`, {
    method: 'DELETE',
    headers: { ...authHeaders },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to delete student record');
  return data.success;
}

