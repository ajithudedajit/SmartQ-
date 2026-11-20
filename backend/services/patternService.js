/**
 * patternService.js — Pattern Registry & Rules Provider
 * Loads and manages examination-pattern configurations such as vtu_pattern_BCS502_2022_corrected.json.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const PATTERNS_DIR = path.join(__dirname, '..', 'patterns');
const DOWNLOADS_PATTERN = path.join('C:', 'Users', 'Dell', 'Downloads', 'vtu_pattern_BCS502_2022_corrected.json');

const patternCache = new Map();

/**
 * Load and cache a pattern configuration by ID or path.
 */
function loadPattern(patternId = 'vtu_pattern_BCS502_2022_corrected') {
  if (patternCache.has(patternId)) {
    return patternCache.get(patternId);
  }

  // 1. Try backend/patterns directory
  let filePath = path.join(PATTERNS_DIR, `${patternId}.json`);
  if (!fs.existsSync(filePath)) {
    filePath = path.join(PATTERNS_DIR, patternId);
  }
  // 2. Fallback to downloads path if on this host
  if (!fs.existsSync(filePath) && fs.existsSync(DOWNLOADS_PATTERN)) {
    filePath = DOWNLOADS_PATTERN;
  }

  if (!fs.existsSync(filePath)) {
    throw new Error(`Pattern configuration not found: ${patternId}`);
  }

  const raw = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(raw);

  patternCache.set(patternId, data);
  if (data.config_id && data.config_id !== patternId) {
    patternCache.set(data.config_id, data);
  }

  return data;
}

/**
 * List all available patterns with summary metadata.
 */
function listPatterns() {
  const patterns = [];

  if (fs.existsSync(PATTERNS_DIR)) {
    const files = fs.readdirSync(PATTERNS_DIR).filter(f => f.endsWith('.json'));
    for (const f of files) {
      try {
        const p = loadPattern(f.replace(/\.json$/, ''));
        patterns.push({
          id: p.config_id || f.replace(/\.json$/, ''),
          subjectTitle: p.metadata?.subject_title?.value || 'Unknown Subject',
          subjectCode: p.metadata?.subject_code?.value || 'N/A',
          university: p.metadata?.university?.value || 'VTU',
          scheme: p.metadata?.scheme?.value || '2022 CBCS',
          semester: p.metadata?.semester?.value || 'Fifth',
          maxMarks: p.metadata?.max_marks?.value || 100,
          moduleCount: p.modules?.length || 5,
          durationHours: p.metadata?.duration_hours?.value || 3,
        });
      } catch (err) {
        console.error(`Error loading pattern file ${f}:`, err.message);
      }
    }
  }

  return patterns;
}

/**
 * Extract flat list of past paper questions from all recorded papers in the pattern.
 * Used for duplicate checking against historical university questions.
 */
function getPastQuestions(patternId = 'vtu_pattern_BCS502_2022_corrected') {
  const pattern = loadPattern(patternId);
  const questions = [];

  if (!pattern.papers || !Array.isArray(pattern.papers)) return questions;

  for (const paper of pattern.papers) {
    const paperId = paper.paper_id;
    const session = paper.session;

    if (!paper.questions || !Array.isArray(paper.questions)) continue;

    for (const q of paper.questions) {
      const qNum = q.question_no;
      const mod = q.module;
      const parts = q.parts || [];

      for (const part of parts) {
        const textStem = part.text || `${part.question_style || 'Explain'} ${part.topic_tag || 'the concept'}`.trim();
        questions.push({
          source: 'pyq',
          paperId,
          session,
          moduleNumber: mod,
          questionNumber: qNum,
          partLabel: part.label,
          marks: part.marks,
          topicTag: part.topic_tag || null,
          questionStyle: part.question_style || null,
          text: textStem,
          questionText: textStem,
          bloomLevels: part.bloom_levels || [],
          courseOutcomes: part.course_outcomes || [],
        });
      }
    }
  }

  return questions;
}

/**
 * Get module configuration from pattern.
 */
function getModuleConfig(patternId, moduleNumber) {
  const pattern = loadPattern(patternId);
  const mod = pattern.modules?.find(m => m.module === Number(moduleNumber));
  if (!mod) {
    return {
      module: Number(moduleNumber),
      title: null,
      questionNumbers: [Number(moduleNumber) * 2 - 1, Number(moduleNumber) * 2],
      marksPerFullQuestion: 20,
      recurringTopics: [],
    };
  }

  return {
    module: mod.module,
    title: mod.title,
    questionNumbers: mod.question_numbers,
    marksPerFullQuestion: mod.marks_per_full_question || 20,
    recurringTopics: mod.recurring_topic_categories?.topics || [],
  };
}

module.exports = {
  loadPattern,
  listPatterns,
  getPastQuestions,
  getModuleConfig,
};
