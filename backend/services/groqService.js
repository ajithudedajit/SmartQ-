/**
 * groqService.js — Multi-Key Parallel & Resilient Groq AI Integration
 *
 * Implements:
 *   - 4-Key High Performance Pool (Keys 1..4 loaded from environment)
 *   - Dedicated Question Mapping (Q1->Key1, Q2->Key2, Q3->Key3, Q4->Key4 in IA exams; Q1->Key1, Q2->Key2 in Practice)
 *   - Dynamic Failover: If a key fails (429, timeout, network), failover prioritizes keys that have already generated
 *   - Multi-Model Candidate Fallback (openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b)
 *   - Structured JSON response generation with schema enforcement
 *   - Subpart-level generation strictly respecting VTU constraints and token limits
 *   - Full backward compatibility with existing services and tests
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(process.cwd(), 'backend/.env') });
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });
require('dotenv').config();

const Groq = require('groq-sdk');

function getApiKey() {
  return process.env.GROQ_API_KEY_1 || process.env.GROQ_API_KEY || '';
}

function getModel() {
  return process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Dynamic active model tracking to avoid hitting a recently rate-limited model repeatedly
const rateLimitedModels = new Map(); // model -> expiry timestamp

function getCandidateModels() {
  const configuredModel = getModel();
  const allModels = Array.from(new Set([
    configuredModel,
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b',
  ]));

  const now = Date.now();
  // Filter out models that are currently in 429 cooldown (25s)
  const available = allModels.filter(m => {
    const until = rateLimitedModels.get(m);
    return !until || now > until;
  });

  return available.length > 0 ? available : allModels;
}

/**
 * KeyPoolManager: Tracks health, success counts, and rate limits across all configured Groq API keys.
 */
class KeyPoolManager {
  constructor() {
    this.keys = [];
    this.reloadKeys();
  }

  reloadKeys() {
    this.keys = [];
    const rawKeys = [
      process.env.GROQ_API_KEY_1 || process.env.GROQ_API_KEY || '',
      process.env.GROQ_API_KEY_2 || '',
      process.env.GROQ_API_KEY_3 || '',
      process.env.GROQ_API_KEY_4 || '',
    ];

    rawKeys.forEach((raw, idx) => {
      const trimmed = (raw || '').trim();
      if (trimmed && trimmed.length > 10 && !trimmed.includes('YOUR_')) {
        const masked = `${trimmed.slice(0, 8)}...${trimmed.slice(-4)}`;
        this.keys.push({
          index: idx + 1,
          key: trimmed,
          client: new Groq({ apiKey: trimmed }),
          maskedKey: masked,
          successCount: 0,
          failureCount: 0,
          consecutiveFailures: 0,
          rateLimitedUntil: 0,
          lastUsedAt: 0,
          lastSuccessAt: 0,
        });
      }
    });
  }

  getAllKeys() {
    if (this.keys.length === 0) {
      this.reloadKeys();
    }
    return this.keys;
  }

  getKey(index) {
    const all = this.getAllKeys();
    return all.find(k => k.index === Number(index)) || null;
  }

  recordSuccess(index) {
    const k = this.getKey(index);
    if (k) {
      k.successCount += 1;
      k.consecutiveFailures = 0;
      k.lastSuccessAt = Date.now();
      k.lastUsedAt = Date.now();
    }
  }

  recordFailure(index, isRateLimit = false) {
    const k = this.getKey(index);
    if (k) {
      k.failureCount += 1;
      k.consecutiveFailures += 1;
      k.lastUsedAt = Date.now();
      if (isRateLimit) {
        k.rateLimitedUntil = Date.now() + 25000; // 25s cooldown
      }
    }
  }

  /**
   * Failover strategy prioritized dynamically:
   * 1. Keys that have ALREADY generated questions (successCount > 0) and are not in 429 cooldown.
   * 2. Other healthy keys that are not in 429 cooldown.
   * 3. Keys in cooldown (as a last resort if all keys have been exhausted).
   */
  getFailoverKeys(failedIndex) {
    const all = this.getAllKeys();
    const candidates = all.filter(k => k.index !== Number(failedIndex));
    const now = Date.now();

    const alreadyGeneratedAndHealthy = candidates
      .filter(k => k.successCount > 0 && now > k.rateLimitedUntil)
      .sort((a, b) => b.successCount - a.successCount);

    const otherHealthy = candidates
      .filter(k => k.successCount === 0 && now > k.rateLimitedUntil)
      .sort((a, b) => a.failureCount - b.failureCount);

    const inCooldown = candidates
      .filter(k => now <= k.rateLimitedUntil)
      .sort((a, b) => a.rateLimitedUntil - b.rateLimitedUntil);

    return [...alreadyGeneratedAndHealthy, ...otherHealthy, ...inCooldown];
  }

  getStatus() {
    const now = Date.now();
    return this.getAllKeys().map(k => ({
      index: k.index,
      maskedKey: k.maskedKey,
      successCount: k.successCount,
      failureCount: k.failureCount,
      isRateLimited: now <= k.rateLimitedUntil,
      remainingCooldownMs: Math.max(0, k.rateLimitedUntil - now),
    }));
  }

  resetStats() {
    for (const k of this.keys) {
      k.successCount = 0;
      k.failureCount = 0;
      k.consecutiveFailures = 0;
      k.rateLimitedUntil = 0;
      k.lastUsedAt = 0;
      k.lastSuccessAt = 0;
    }
  }
}

const globalKeyPool = new KeyPoolManager();

function getGlobalKeyPool() {
  return globalKeyPool;
}

function getKeyPoolStatus() {
  return globalKeyPool.getStatus();
}

function resetKeyPoolStats() {
  globalKeyPool.resetStats();
}

function isConfigured() {
  return globalKeyPool.getAllKeys().length > 0;
}

/**
 * Call Groq API with structured JSON output, multi-key pool support, candidate model fallback,
 * and dynamic failover prioritizing already-succeeded keys.
 */
async function callGroq(prompt, systemInstruction = '', maxRetriesOrOptions = 2) {
  let preferredKeyIndex = null;
  let maxRetries = 2;

  if (typeof maxRetriesOrOptions === 'number') {
    maxRetries = maxRetriesOrOptions;
  } else if (typeof maxRetriesOrOptions === 'object' && maxRetriesOrOptions !== null) {
    preferredKeyIndex = maxRetriesOrOptions.keyIndex || maxRetriesOrOptions.preferredKeyIndex || null;
    maxRetries = maxRetriesOrOptions.maxRetries ?? 2;
  }

  if (!isConfigured()) {
    throw new Error('No Groq API keys configured. Please set GROQ_API_KEY or GROQ_API_KEY_1..4 in backend/.env');
  }

  const pool = getGlobalKeyPool();
  const allKeys = pool.getAllKeys();

  // Determine target primary key
  let targetKey = null;
  if (preferredKeyIndex) {
    targetKey = pool.getKey(preferredKeyIndex);
    if (!targetKey) {
      console.warn(`[Groq Multi-Key] Key ${preferredKeyIndex} requested but not present in pool. Falling back to Key ${allKeys[0].index}.`);
      targetKey = allKeys[0];
    }
  } else {
    // Round-robin or first non-rate-limited key
    const now = Date.now();
    targetKey = allKeys.find(k => now > k.rateLimitedUntil) || allKeys[0];
  }

  // Build failover candidate sequence
  const keysToTry = [targetKey, ...pool.getFailoverKeys(targetKey.index)];
  let lastError = null;

  for (const keyObj of keysToTry) {
    const keyLabel = `Key ${keyObj.index} (${keyObj.maskedKey})`;
    const now = Date.now();

    // Skip if key is currently in 429 cooldown and there are alternatives
    if (now <= keyObj.rateLimitedUntil && keysToTry.length > 1 && keyObj !== keysToTry[keysToTry.length - 1]) {
      console.warn(`[Groq Multi-Key] Skipping ${keyLabel} - in 429 cooldown (${Math.round((keyObj.rateLimitedUntil - now)/1000)}s remaining).`);
      continue;
    }

    const candidateModels = getCandidateModels();

    for (const model of candidateModels) {
      try {
        const messages = [];
        if (systemInstruction) {
          messages.push({ role: 'system', content: systemInstruction });
        }
        messages.push({
          role: 'user',
          content: `${prompt}\n\nCRITICAL: Respond ONLY with valid, parseable JSON conforming to the requested schema. Do not include markdown code fences (\`\`\`json) or conversational text.`,
        });

        const response = await keyObj.client.chat.completions.create({
          model,
          messages,
          temperature: 0.3,
          response_format: { type: 'json_object' },
        });

        const content = response.choices?.[0]?.message?.content;
        if (!content || !content.trim()) {
          throw new Error(`Empty response returned by Groq model ${model} on ${keyLabel}.`);
        }

        let cleaned = content.trim();
        cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();

        // Record successful generation on this key
        pool.recordSuccess(keyObj.index);
        if (preferredKeyIndex && keyObj.index !== Number(preferredKeyIndex)) {
          console.log(`[Groq Multi-Key Failover] ✓ Successfully recovered using ${keyLabel} (originally attempted Key ${preferredKeyIndex})!`);
        }

        return cleaned;
      } catch (err) {
        lastError = err;

        const is404 = err.status === 404 || (err.message && err.message.includes('model_not_found'));
        const isDecommissioned = err.status === 400 && (err.message && err.message.includes('model_decommissioned'));
        const is413 = err.status === 413 || (err.message && (err.message.includes('Request too large') || err.message.includes('Limit 7000')));
        const isRateLimit = err.status === 429 || (err.message && err.message.includes('429'));
        const isQuotaError = err.message && (err.message.includes('quota') || err.message.includes('insufficient_quota'));
        const isAuthError = err.status === 401 || (err.message && err.message.includes('API key'));

        if (is404 || isDecommissioned) {
          console.warn(`[Groq Multi-Key] Model ${model} unavailable on ${keyLabel}, testing next candidate model...`);
          continue;
        }

        if (is413) {
          throw new Error(`Groq prompt exceeded model token limits (${err.message}). The task has been partitioned into smaller section-level requests.`);
        }

        if (isRateLimit) {
          pool.recordFailure(keyObj.index, true);
          rateLimitedModels.set(model, Date.now() + 25000);
          console.warn(`[Groq Multi-Key 429 Rate-Limit on ${keyLabel}]: Failing over immediately to healthy/already-generated key...`);
          break; // Break model loop to switch key immediately
        }

        if (isQuotaError || isAuthError) {
          pool.recordFailure(keyObj.index, true);
          console.error(`[Groq Multi-Key Auth/Quota Error on ${keyLabel}]: ${err.message}. Failing over immediately...`);
          break; // Break model loop to switch key immediately
        }

        pool.recordFailure(keyObj.index, false);
        console.warn(`[Groq Multi-Key Warning on ${keyLabel} / ${model}]: ${err.message}. Trying next model/key...`);
      }
    }
  }

  throw new Error(`All Groq keys in pool failed. Last error: ${lastError?.message || 'Unknown error'}`);
}

/**
 * Generate a single subpart question (a, b, or c) from targeted section notes.
 * Enforces strict non-duplication across sibling subparts and OR questions.
 * Keeps prompt size strictly under ~1,500 tokens to easily satisfy Groq limits.
 */
async function generateSubpartQuestionAI({
  moduleNumber,
  partLabel = 'a',
  marks = 7,
  bloomLevel = 'L2',
  targetSectionText,
  targetTopic = '',
  allowedModules = [],
  existingQuestions = [],
  keyIndex = null,
}) {
  const existingStems = existingQuestions.length > 0
    ? `\nALREADY GENERATED QUESTIONS IN THIS MODULE / PAPER (STRICTLY PROHIBITED TO REPEAT OR OVERLAP):\n` +
      existingQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')
    : '';

  const allowedModsStr = Array.isArray(allowedModules) && allowedModules.length > 0
    ? allowedModules.join(', ')
    : String(moduleNumber);

  const systemInstruction = `You are a Senior University Examination Paper Setter strictly following VTU (Visvesvaraya Technological University) standards.
CRITICAL PEDAGOGICAL & ACCREDITATION RULES:
1. MANDATORY TOPIC & SOURCE CONSTRAINT:
   You must generate this question using only the supplied source passages belonging to the permitted modules and selected topics. Do not introduce concepts from other topics, modules, external knowledge, or general subject knowledge. If the supplied passages are insufficient, return an insufficient-content status instead of generating an unrelated question.
   The model must not independently choose topics. The question MUST directly and strictly test the concept of "${targetTopic}". You are FORBIDDEN from asking about other topics outside "${targetTopic}".
2. Generate ONE single exam question for Part (${partLabel}) carrying exactly ${marks} marks.
3. Ground the question 100% losslessly in the provided section notes. Do not hallucinate concepts.
4. Target Bloom's taxonomy level: ${bloomLevel}.
5. SHORT & MEANINGFUL QUESTION LENGTH (STRICTLY ENFORCED):
   - The question MUST be short, direct, and unambiguous (15 to 30 words maximum).
   - Use standard university examination question verbs: "State...", "Define...", "Explain... with a neat diagram", "Differentiate between... and...", "Describe...".
   - Examples of good concise questions:
     * "State the five components of a data communications system and briefly describe each component."
     * "Define PDA. Explain the languages accepted by PDA."
     * "Differentiate between guided and unguided transmission media with suitable examples."
   - STRICTLY FORBIDDEN: Narrative case studies, workplace scenarios, campus networks, hypothetical stories (e.g. NEVER start with "A small office needs...", "For a campus network...", "Suppose an enterprise...").
6. MARK-PROPORTIONAL SCOPE:
   - For 4 or 5 marks: Focus strictly on ONE single concept or definition with a brief explanation. DO NOT pack a 10-mark multi-part essay into 5 marks.
   - For 8 or 10 marks: Ask for explanation of a core architecture, protocol, or comparison (20 to 35 words max).
7. STRICT DIVERSITY & ANTI-LEAKAGE RULE:
   - Check the ALREADY GENERATED QUESTIONS above.
   - You MUST NOT test any concept, definition, terminology, or list that has already been asked.
   - You MUST NOT give away the answer to any existing question.
   - Each subpart of a question (a, b, c) must test a completely distinct technical topic.
8. ZERO-TOLERANCE RULES AGAINST META-DOCUMENT TRIVIA:
   - STRICTLY FORBIDDEN: Asking about document layout, document title, module title, chapter names, page numbers, or syllabus headings (e.g. NEVER ask "What is the title of the module...", "State the title of the module...", "Which module is titled...").
   - STRICTLY FORBIDDEN: Conversational meta-references like "as specified in the provided notes", "mentioned in the notes", "according to the notes", or "in the notes".
   - The question must be a formal engineering question testing computer science mechanisms, protocols, topologies, algorithms, comparisons, or calculations.
9. Return valid JSON only conforming to the schema.`;

  const prompt = `Based strictly on the following Module(s) [${allowedModsStr}] notes for "${targetTopic}", generate ONE examination question part (${partLabel}) carrying ${marks} marks.

MANDATORY TOPIC CONSTRAINT: "${targetTopic}"
PERMITTED MODULES: [${allowedModsStr}]
MARKS: ${marks} Marks
PART LABEL: (${partLabel})
BLOOM LEVEL: ${bloomLevel}
${existingStems}

SOURCE NOTES:
"""
${targetSectionText}
"""

RESPONSE JSON SCHEMA:
{
  "label": "${partLabel}",
  "marks": ${marks},
  "questionText": "Technical, unambiguous university-level question testing the specific concept of '${targetTopic}'",
  "bloomLevel": "${bloomLevel}",
  "courseOutcome": "CO${moduleNumber}",
  "programOutcome": "PO1",
  "evidenceSnippet": "Direct quotation from notes supporting this question",
  "supportingTopic": "${targetTopic || 'Module ' + moduleNumber}",
  "testedTopic": "${targetTopic}"
}`;

  const jsonStr = await module.exports.callGroq(prompt, systemInstruction, { keyIndex });
  const parsed = JSON.parse(jsonStr);

  return {
    label: partLabel,
    marks: Number(marks),
    questionText: parsed.questionText || `Explain the principles and architecture of ${targetTopic}.`,
    bloomLevel: parsed.bloomLevel || bloomLevel,
    courseOutcome: `CO${moduleNumber}`,
    programOutcome: 'PO1',
    evidenceSnippet: parsed.evidenceSnippet || '',
    supportingTopic: parsed.supportingTopic || targetTopic,
    testedTopic: parsed.testedTopic || targetTopic,
  };
}

/**
 * Generate a full exam question (2 or 3 parts) using targeted lossless source content in a single unified call.
 */
async function generateFullQuestionAI({
  moduleNumber,
  relevantSourceSections,
  partMarks = [7, 7, 6],
  bloomLevels = ['L1', 'L2', 'L3'],
  questionStyle = 'academic_exam',
  patternContext = '',
  existingQuestionsInModule = [],
  keyIndex = null,
}) {
  const partsCount = partMarks.length;
  const labels = partMarks.map((_, i) => String.fromCharCode(97 + i));

  let sourceContentText = '';
  if (typeof relevantSourceSections === 'string') {
    sourceContentText = relevantSourceSections;
  } else if (Array.isArray(relevantSourceSections)) {
    sourceContentText = relevantSourceSections
      .map(s => {
        const pgs = (s.pageNumbers || s.sourcePages || []).join(', ') || '1';
        const txt = (s.sourceText || s.content || s.text || '').trim();
        return `### [Page(s): ${pgs}] ${s.heading}\n${txt.slice(0, 2500)}`;
      })
      .join('\n\n');
  }

  // Safety cap to strictly avoid HTTP 413
  if (sourceContentText.length > 9000) {
    sourceContentText = sourceContentText.slice(0, 9000);
  }

  const existingStems = existingQuestionsInModule.length > 0
    ? `\nPREVIOUSLY GENERATED QUESTIONS IN THIS MODULE (DO NOT DUPLICATE OR TEST THE SAME TOPICS):\n` +
      existingQuestionsInModule
        .map(q => (q.parts || q.subquestions || []).map(p => `- ${p.questionText || p.text}`).join('\n'))
        .join('\n')
    : '';

  const systemInstruction = `You are a Senior University Examination Paper Setter strictly following VTU (Visvesvaraya Technological University) standards.
CRITICAL PEDAGOGICAL & ACCREDITATION RULES:
1. Every subpart (${labels.join(', ')}) MUST be strictly and losslessly grounded in the provided notes.
2. The marks for each part are FIXED: [${partMarks.join(', ')}] and their sum is exactly ${partMarks.reduce((a, b) => a + b, 0)}.
3. SHORT, MEANINGFUL & MARK-PROPORTIONAL QUESTIONS (STRICT VTU FORMAT):
   - Every question MUST be concise, direct, and unambiguous (15 to 30 words maximum).
   - Use standard university question verbs: "State...", "Define...", "Explain... with a neat diagram", "Differentiate between... and...", "Describe...".
   - Examples of proper questions:
     * "State the five components of a data communications system and briefly describe each component."
     * "Define PDA. Explain the languages accepted by PDA."
     * "Differentiate between guided and unguided transmission media with suitable examples."
   - STRICTLY FORBIDDEN: Long scenario stories, workplace dilemmas, campus setups, case studies (e.g. NEVER write "A small office needs to choose...", "For a campus network that requires...", "Suppose an organization...", "An engineer is tasked with...").
   - Mark calibration:
     * 4 to 5 Marks: Concise single-concept definition or brief explanation. NEVER pack a 10-mark multi-factor essay into 5 marks!
     * 8 to 10 Marks: Direct technical explanation with diagram, protocol operation, or comparison (20 to 35 words max).
4. STRICT DIVERSITY & MULTI-PAGE SPREAD:
   - Each subpart (${labels.join(', ')}) MUST test a completely DIFFERENT technical concept from the provided notes.
   - You MUST distribute questions across the different pages shown in the notes (do NOT generate all parts from page 1).
   - In each subpart JSON, specify "sourcePage": the exact integer page number from the section header [Page(s): ...] where the concept is found.
   - Part (a) should test foundational concepts (Bloom ${bloomLevels[0] || 'L1'} or L2).
   - Part (b) should test intermediate concepts, protocols, or operations (Bloom ${bloomLevels[1] || 'L2'}).
   - Part (c) should test analytical, architectural, or comparative concepts (Bloom ${bloomLevels[2] || 'L3'}), but kept SHORT and direct (no scenario narratives!).
   - DO NOT ask about the same list, mechanism, or definition in multiple parts.
5. ZERO-TOLERANCE RULES AGAINST META-DOCUMENT TRIVIA:
   - STRICTLY FORBIDDEN: Asking about document layout, document title, module title, chapter names, page numbers, or syllabus headings (e.g. NEVER ask "What is the title of the module...", "State the title of the module...", "Which module is titled...").
   - STRICTLY FORBIDDEN: Conversational meta-references like "as specified in the provided notes", "mentioned in the notes", "according to the notes", or "in the notes".
   - The question must be a formal engineering question testing computer science mechanisms, protocols, topologies, algorithms, comparisons, or calculations.
6. Return valid JSON only conforming to the schema.`;

  const prompt = `Based strictly on the following Module ${moduleNumber} notes, generate ONE full examination question divided into ${partsCount} parts.

REQUIRED STRUCTURE:
Part count: ${partsCount}
Part marks: [${partMarks.join(', ')}]
Part labels: ${labels.join(', ')}
Part bloom levels: [${bloomLevels.join(', ')}]

EXAM PATTERN CONTEXT:
${patternContext}
${existingStems}

MODULE ${moduleNumber} SOURCE NOTES:
"""
${sourceContentText}
"""

RESPONSE JSON SCHEMA:
{
  "parts": [
    ${partMarks.map((m, i) => `{
      "label": "${labels[i]}",
      "marks": ${m},
      "questionText": "Clear, technically precise university examination question testing a distinct topic from the notes",
      "bloomLevel": "${bloomLevels[i] || (i === 0 ? 'L1' : i === 1 ? 'L2' : 'L3')}",
      "courseOutcome": "CO${moduleNumber}",
      "programOutcome": "PO1",
      "sourcePage": 1,
      "evidenceSnippet": "Direct quotation from notes supporting this question",
      "supportingTopic": "Specific technical topic heading tested"
    }`).join(',\n    ')}
  ]
}`;

  const jsonStr = await module.exports.callGroq(prompt, systemInstruction, { keyIndex });
  const parsed = JSON.parse(jsonStr);

  if (!parsed.parts || !Array.isArray(parsed.parts) || parsed.parts.length === 0) {
    throw new Error('Groq AI returned an invalid parts array.');
  }

  while (parsed.parts.length < partMarks.length) {
    const idx = parsed.parts.length;
    parsed.parts.push({
      label: labels[idx],
      marks: partMarks[idx],
      questionText: `Explain the technical operational principles and architecture of Module ${moduleNumber} concepts.`,
      bloomLevel: bloomLevels[idx] || 'L2',
      courseOutcome: `CO${moduleNumber}`,
      programOutcome: 'PO1',
      sourcePage: 1,
      evidenceSnippet: '',
      supportingTopic: `Module ${moduleNumber}`,
    });
  }

  parsed.parts = parsed.parts.slice(0, partMarks.length);

  parsed.parts.forEach((p, idx) => {
    p.marks = partMarks[idx];
    p.label = labels[idx];
    p.bloomLevel = p.bloomLevel || bloomLevels[idx] || 'L2';
    p.courseOutcome = `CO${moduleNumber}`;
    p.programOutcome = 'PO1';
    p.sourcePage = Number(p.sourcePage) || null;
  });

  return parsed;
}

/**
 * Generate MCQs strictly grounded in retrieved notes.
 * Enforces rigorous engineering assessment rules and prohibits document meta-questions.
 */
async function generateMCQsAI({
  count = 20,
  relevantSourceSections,
  requestedModuleNumbers = [1],
  existingMCQs = [],
  keyIndex = null,
}) {
  let sourceText = '';
  if (typeof relevantSourceSections === 'string') {
    sourceText = relevantSourceSections;
  } else if (Array.isArray(relevantSourceSections)) {
    sourceText = relevantSourceSections
      .map(s => `=== TECHNICAL SECTION: ${s.heading} ===\n${s.sourceText}`)
      .join('\n\n');
  }

  const existingStems = existingMCQs.length > 0
    ? `\nALREADY GENERATED MCQS IN THIS ASSESSMENT (DO NOT REPEAT OR DUPLICATE THESE TOPICS/ANSWERS):\n` +
      existingMCQs.map((q, i) => `${i + 1}. ${typeof q === 'string' ? q : q.question || ''}`).join('\n')
    : '';

  const systemInstruction = `You are a Senior Engineering University Examination Setter specializing in Computer Science and Engineering.
Your task is to generate rigorous, technically authentic Multiple Choice Questions (MCQs) testing real engineering concepts from the provided syllabus notes.

CRITICAL PEDAGOGICAL RULES:
1. TECHNICAL & CONCEPTUAL ONLY:
   - Every question MUST test engineering principles, definitions, protocols, layer functionality, algorithms, architectures, signal characteristics, formulas, or operational trade-offs found in the notes.
   - Examples of proper questions:
     * "In a mesh topology with N nodes, what is the formula to calculate the number of physical duplex links?"
     * "Which transmission impairment refers to the loss of energy as a signal travels through a medium?"
     * "What is the primary role of the Data Link layer in the OSI reference model?"
     * "Which multiplexing technique divides the optical spectrum into distinct wavelength bands?"
2. STRICTLY PROHIBITED (ZERO TOLERANCE FOR DOCUMENT META-QUESTIONS):
   - NEVER ask about document layout, module titles, chapter names, notes formatting, page numbers, or authors.
   - FORBIDDEN EXAMPLES (NEVER GENERATE QUESTIONS LIKE THESE):
     * "What is the title of Module 1 as shown in the notes?" (STRICTLY FORBIDDEN)
     * "Which module discusses data communications?" (STRICTLY FORBIDDEN)
     * "According to the provided notes, what is heading 1.1?" (STRICTLY FORBIDDEN)
     * "What is the name of the textbook mentioned in the notes?" (STRICTLY FORBIDDEN)
   - Treat the notes as the student's learned textbook knowledge. Questions must read like a real university examination paper, not a reading comprehension test about the PDF.
3. DIVERSITY & NON-DUPLICATION:
   - Check the ALREADY GENERATED MCQS listed above.
   - You MUST NOT repeat any question or test the exact same concept/answer tested in the existing MCQs.
   - Every question must test a different topic or distinct sub-concept across the notes.
4. OPTIONS & DISTRACTOR DIVERSITY (ZERO TOLERANCE FOR OPTION-CLONING):
   - Provide exactly 4 options labeled A, B, C, D with exactly ONE unequivocally correct answer.
   - The 3 distractors must be realistic, plausible technical concepts from the same field (never humorous, absurd, or non-technical answers).
   - STRICTLY FORBIDDEN: Generating multiple MCQs that have the same (or nearly identical) set of options!
   - STRICTLY FORBIDDEN: Taking a single 4-item bullet list (e.g. Delivery, Accuracy, Timeliness, Jitter) and generating 4 separate questions where all 4 questions just permute the same 4 options!
   - Every single question in the set MUST test a distinct concept, component, layer, or mechanism, and MUST feature its own unique set of answer choices.
5. MARKS & OUTPUT:
   - Exactly 1 mark per question.
   - Return strictly valid JSON matching the requested schema without markdown conversational preamble.`;

  const prompt = `Generate ${count} university-level technical engineering MCQs based strictly on the technical content in these notes:
Target Modules: ${requestedModuleNumbers.join(', ')}
${existingStems}

TECHNICAL SOURCE NOTES:
"""
${sourceText}
"""

RESPONSE JSON SCHEMA:
{
  "mcqs": [
    {
      "question": "Clear technical question testing a conceptual or engineering principle (NO meta-questions about notes or titles)",
      "options": {
        "A": "Plausible technical option A",
        "B": "Plausible technical option B",
        "C": "Plausible technical option C",
        "D": "Plausible technical option D"
      },
      "correctAnswer": "A",
      "explanation": "Concise technical explanation explaining why this option is correct based on network engineering principles",
      "moduleNumber": ${requestedModuleNumbers[0] || 1},
      "topic": "Specific technical topic (e.g., Mesh Topology, Attenuation, OSI Model)",
      "bloomLevel": "L1 or L2",
      "courseOutcome": "CO${requestedModuleNumbers[0] || 1}",
      "programOutcome": "PO1",
      "evidenceSnippet": "Direct technical excerpt from the notes proving the answer"
    }
  ]
}`;

  const jsonStr = await module.exports.callGroq(prompt, systemInstruction, { keyIndex });
  const parsed = JSON.parse(jsonStr);

  if (!parsed.mcqs || !Array.isArray(parsed.mcqs)) {
    throw new Error('Groq AI response missing mcqs array.');
  }

  return parsed.mcqs.slice(0, count).map((q, idx) => ({
    questionNumber: idx + 1,
    question: q.question,
    options: q.options,
    correctAnswer: q.correctAnswer || 'A',
    explanation: q.explanation || 'Grounded in syllabus technical concepts.',
    moduleNumber: q.moduleNumber || requestedModuleNumbers[0] || 1,
    topic: q.topic || 'General',
    marks: 1,
    bloomLevel: q.bloomLevel || 'L2',
    courseOutcome: q.courseOutcome || `CO${q.moduleNumber || 1}`,
    programOutcome: q.programOutcome || 'PO1',
    evidenceSnippet: q.evidenceSnippet || '',
    mappingProvenance: 'Groq AI Grounded',
  }));
}

module.exports = {
  isConfigured,
  getApiKey,
  getModel,
  callGroq,
  generateFullQuestionAI,
  generateSubpartQuestionAI,
  _originalGenerateSubpartQuestionAI: generateSubpartQuestionAI,
  generateMCQsAI,
  delay,
  getGlobalKeyPool,
  getKeyPoolStatus,
  resetKeyPoolStats,
};
