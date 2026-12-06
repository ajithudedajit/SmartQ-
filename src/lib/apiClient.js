/**
 * apiClient.js
 * Typed wrappers around the SmartQ Express backend endpoints.
 */

export function getApiBaseUrl() {
  const configured = (import.meta.env.VITE_API_URL || '').trim();
  if (!configured) return '';

  // Use same-origin Vite proxy in dev and Vercel rewrite in prod when configured URL points to local host
  if (typeof window !== 'undefined') {
    const isLocalhostConfigured = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configured);
    if (isLocalhostConfigured) {
      return '';
    }
  }

  return configured.replace(/\/$/, '');
}

const BASE_URL = getApiBaseUrl();
const OCR_BASE_URL = (import.meta.env.VITE_OCR_API_URL || '').trim().replace(/\/+$/, '') || BASE_URL;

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
  const headers = {};
  try {
    const portalRole = localStorage.getItem('smartq_portal_role');
    if (portalRole === 'teacher' || portalRole === 'student') {
      headers['X-SmartQ-Role'] = portalRole;
    }
  } catch {
    // ignore
  }

  if (typeof authTokenProvider === 'function') {
    try {
      const token = await authTokenProvider();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Continue without token
    }
  }
  return headers;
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
    // Quick pre-flight check so large PDFs don't hit serverless upload limits when Python isn't present
    try {
      const hRes = await fetch(`${OCR_BASE_URL}/api/health`, { signal: AbortSignal.timeout(2500) });
      if (hRes.ok) {
        const hJson = await hRes.json();
        if (hJson && hJson.pythonAvailable === false) {
          const err = new Error('Server-side Python extraction is unavailable in this environment.');
          err.fallbackToBrowser = true;
          throw err;
        }
      }
    } catch (preErr) {
      if (preErr?.fallbackToBrowser) throw preErr;
      // Ignore preflight timeout/network error; main fetch below handles connection reporting cleanly
    }

    response = await fetch(`${OCR_BASE_URL}/api/extract`, {
      method: 'POST',
      headers: {
        Accept: 'text/event-stream',
        ...authHeaders,
      },
      body: formData,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError' || err.fallbackToBrowser) throw err;
    const netErr = new Error(
      'Cannot reach the extraction server. Make sure the backend is running on port 3001.',
      { cause: err }
    );
    netErr.fallbackToBrowser = true;
    throw netErr;
  }

  if (!response.ok) {
    let errorMsg = `Server error (HTTP ${response.status})`;
    let fallbackToBrowser = [413, 500, 501, 502, 503, 504].includes(response.status);
    try {
      const errJson = await response.json();
      if (errJson?.error) errorMsg = errJson.error;
      if (errJson?.fallbackToBrowser) fallbackToBrowser = true;
    } catch {
      // ignore
    }
    const err = new Error(errorMsg);
    if (fallbackToBrowser) err.fallbackToBrowser = true;
    throw err;
  }

  // Handle SSE streaming response
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/event-stream') && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let finalResult = null;

    const processSsePart = (part) => {
      const lines = part.split(/\r?\n/);
      let event = 'message';
      let dataStr = '';

      for (const line of lines) {
        if (line.startsWith('event: ')) {
          event = line.slice(7).trim();
        } else if (line.startsWith('data: ')) {
          dataStr = line.slice(6).trim();
        }
      }

      if (!dataStr) return;

      let parsed;
      try {
        parsed = JSON.parse(dataStr);
      } catch (parseErr) {
        if (event === 'result') {
          const e = new Error('Received incomplete extraction result from server.');
          e.cause = parseErr;
          e.fallbackToBrowser = true;
          throw e;
        }
        return;
      }

      if (event === 'progress') {
        if (onProgress) onProgress(parsed.percent ?? 50, parsed.message ?? 'Processing...');
      } else if (event === 'result') {
        finalResult = parsed;
      } else if (event === 'error') {
        const err = new Error(parsed.error || 'Server-side extraction failed.');
        if (parsed.fallbackToBrowser) err.fallbackToBrowser = true;
        throw err;
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (value) {
        buffer += decoder.decode(value, { stream: !done });
        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() || '';
        for (const part of parts) {
          if (part.trim()) processSsePart(part);
        }
      }
      if (done) {
        if (buffer.trim()) {
          processSsePart(buffer);
        }
        break;
      }
    }

    if (finalResult) return finalResult;
    const streamErr = new Error('Extraction stream ended without returning a result.');
    streamErr.fallbackToBrowser = true;
    throw streamErr;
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
    const res = await fetch(`${OCR_BASE_URL}/api/health`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { ok: false, message: 'Backend unhealthy.' };
    const data = await res.json();
    return {
      ok: true,
      pythonAvailable: data.pythonAvailable,
      ocrAvailable: data.ocrAvailable,
      message: data.message || 'Backend is ready.',
    };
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
  // Strip heavy base64 image dataUrls when sending pages for text/module normalization
  const lightweightPages = Array.isArray(pages)
    ? pages.map((p) => {
        const copy = { ...p };
        delete copy.images;
        return copy;
      })
    : pages;
  const res = await fetch(`${BASE_URL}/api/modules/normalize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ pages: lightweightPages, manualOverrides, filename }),
  });
  return readAssessmentResponse(res, 'Failed to normalize notes into modules');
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
function assessmentRequestBody(payload) {
  const doc = payload.normalizedDoc;
  if (!doc?.modules?.some(module => module.sections?.length)) return JSON.stringify(payload);
  // Structured sections carry the original text and page references used by the generator.
  const structured = { ...doc, rawExtractionResult: undefined };
  const modules = doc.modules.map(module => ({
    ...module,
    rawPages: undefined,
    images: undefined,
    sections: (module.sections || []).map(section => ({ ...section, images: undefined })),
  }));
  return JSON.stringify({ ...payload, normalizedDoc: { ...structured, modules } });
}

async function readAssessmentResponse(response, fallback) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = response.status === 413
      ? 'This document is too large for the current server. Try a smaller module or a standalone SmartQ backend.'
      : data.error || fallback;
    throw Object.assign(new Error(message), { code: data.code, status: response.status });
  }
  return data;
}

export async function generatePaper(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/generate/paper`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: assessmentRequestBody(payload),
  });
  return readAssessmentResponse(res, 'Question paper generation failed');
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
    body: assessmentRequestBody(payload),
  });
  return readAssessmentResponse(res, 'Question replacement failed');
}

/**
 * Generate an MCQ question set.
 */
export async function generateMCQs(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/generate/mcq`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: assessmentRequestBody(payload),
  });
  return readAssessmentResponse(res, 'MCQ generation failed');
}

/**
 * Replace a single MCQ in an MCQ set.
 */
export async function replaceMCQ(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/generate/replace-mcq`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: assessmentRequestBody(payload),
  });
  return readAssessmentResponse(res, 'MCQ replacement failed');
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

// ---------------------------------------------------------------------------
// Classroom Sharing & Live Quiz Marks API Wrappers
// ---------------------------------------------------------------------------

/**
 * Fetch complete Teacher Classroom overview (shared notes, papers, quizzes & student marks).
 */
export async function fetchTeacherClassroomOverview() {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/classroom/teacher/overview`, {
    headers: { ...authHeaders },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load teacher classroom overview');
  return data;
}

/**
 * Share generated Simple Notes package with students.
 */
export async function shareNotesToStudents(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/classroom/notes/share`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to share notes with students');
  return data.sharedNote;
}

/**
 * Delete a shared notes package.
 */
export async function deleteSharedNotesApi(id) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/classroom/notes/${id}`, {
    method: 'DELETE',
    headers: { ...authHeaders },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to delete shared notes');
  return data.success;
}

/**
 * Share generated VTU/IA question paper with students.
 */
export async function sharePaperToStudents(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/classroom/papers/share`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to share question paper with students');
  return data.sharedPaper;
}

/**
 * Delete a shared question paper.
 */
export async function deleteSharedPaperApi(id) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/classroom/papers/${id}`, {
    method: 'DELETE',
    headers: { ...authHeaders },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to delete shared paper');
  return data.success;
}

/**
 * Publish a live quiz for students.
 */
export async function publishQuizToStudents(payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/classroom/quizzes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to publish quiz');
  return data.quiz;
}

/**
 * Update quiz configuration/status (active/closed, allowRetake, showAnswersAfterSubmit).
 */
export async function updateQuizStatusApi(quizId, updates) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/classroom/quizzes/${quizId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(updates),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update quiz');
  return data.quiz;
}

/**
 * Delete a quiz and its student submissions.
 */
export async function deletePublishedQuizApi(quizId) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/classroom/quizzes/${quizId}`, {
    method: 'DELETE',
    headers: { ...authHeaders },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to delete quiz');
  return data.success;
}

/**
 * Fetch student classroom feed (shared notes, shared papers, quizzes).
 */
export async function fetchStudentClassroomFeed() {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/classroom/student/feed`, {
    headers: { ...authHeaders },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load student classroom feed');
  return data;
}

/**
 * Submit a student's quiz attempt for server-side grading and marks recording.
 */
export async function submitStudentQuizAttempt(quizId, payload) {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}/api/classroom/quizzes/${quizId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to submit quiz');
  return data.submission;
}

export async function joinStudentClassroom(inviteCode) {
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`${BASE_URL}/api/classroom/student/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ inviteCode }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Failed to join classroom');
}

export async function startStudentQuizAttempt(quizId) {
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`${BASE_URL}/api/classroom/quizzes/${encodeURIComponent(quizId)}/start`, {
    method: 'POST',
    headers: authHeaders,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Failed to start quiz');
  const attempt = data.attempt;
  return {
    ...attempt,
    localDeadline: attempt.deadline === null ? null : performance.now() + Math.max(0, attempt.deadline - attempt.serverNow),
  };
}
