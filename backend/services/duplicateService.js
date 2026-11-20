/**
 * duplicateService.js — Duplicate & Repetition Detection Service
 *
 * Implements:
 *   - Text normalization and SHA-256 stable hashing
 *   - Exact duplicate detection
 *   - Semantic/token-overlap near-duplicate detection
 *   - Cross-checking against PYQs, current paper questions, and session history
 */

'use strict';

const crypto = require('crypto');

// Common academic question framing prefixes to strip for core concept comparison
const PREFIX_REGEX = /^(?:explain|describe|define|differentiate between|compare and contrast|what is|what are|write a note on|briefly explain|with neat sketch|with neat diagram|with a neat diagram|illustrate|discuss)\s+/i;

/**
 * Normalize question text to canonical form for comparison.
 */
function normalizeQuestionStem(text) {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(PREFIX_REGEX, '')
    .replace(/[^\w\s]/g, ' ') // replace punctuation with space
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Generate SHA-256 hash of normalized text.
 */
function hashQuestion(text) {
  const norm = normalizeQuestionStem(text);
  return crypto.createHash('sha256').update(norm).digest('hex');
}

/**
 * Tokenize string into unique set of significant words (length > 2).
 */
function getWordTokens(text) {
  const norm = normalizeQuestionStem(text);
  const words = norm.split(' ').filter(w => w.length > 2);
  return new Set(words);
}

/**
 * Compute Jaccard token similarity (0.0 to 1.0).
 */
function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0.0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0.0 : intersection / union;
}

/**
 * Check a question against candidate questions.
 * Returns { isDuplicate: bool, isNearDuplicate: bool, similarity: number, matchedQuestion: string|null, reason: string|null }
 */
function checkDuplicate(newQuestionText, candidateQuestions = []) {
  if (!newQuestionText || !candidateQuestions.length) {
    return { isDuplicate: false, isNearDuplicate: false, similarity: 0.0, matchedQuestion: null };
  }

  const newNorm = normalizeQuestionStem(newQuestionText);
  const newHash = hashQuestion(newQuestionText);
  const newTokens = getWordTokens(newQuestionText);

  let highestSim = 0.0;
  let matchedItem = null;

  for (const cand of candidateQuestions) {
    const candText = typeof cand === 'string' ? cand : (cand.questionText || cand.text || cand.stem || '');
    if (!candText) continue;

    const candHash = hashQuestion(candText);
    if (newHash === candHash) {
      return {
        isDuplicate: true,
        isNearDuplicate: true,
        similarity: 1.0,
        matchedQuestion: candText,
        reason: 'Exact match with previous question.',
      };
    }

    const candTokens = getWordTokens(candText);
    const sim = jaccardSimilarity(newTokens, candTokens);

    if (sim > highestSim) {
      highestSim = sim;
      matchedItem = candText;
    }
  }

  if (highestSim >= 0.75) {
    return {
      isDuplicate: false,
      isNearDuplicate: true,
      similarity: Number(highestSim.toFixed(3)),
      matchedQuestion: matchedItem,
      reason: `Near-duplicate concept overlap (${Math.round(highestSim * 100)}%).`,
    };
  }

  return {
    isDuplicate: false,
    isNearDuplicate: false,
    similarity: Number(highestSim.toFixed(3)),
    matchedQuestion: null,
    reason: null,
  };
}

module.exports = {
  normalizeQuestionStem,
  hashQuestion,
  jaccardSimilarity,
  checkDuplicate,
};
