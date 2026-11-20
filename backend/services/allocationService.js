/**
 * allocationService.js — Centralized VTU Module & Question Allocation Rules Engine
 *
 * Implements centralized rules for:
 * - Module-wise Practice (1 module, Q1 a,b,c)
 * - IA-1:
 *     CASE 1: Modules 1 & 2 -> Q1/Q2 Module 1, Q3/Q4 Module 2 (Fixed, no mixed mode)
 *     CASE 2: Modules 1, 2 & 3 -> Q1/Q2 Module 1; Q3/Q4 Mode A (Module 2 Only) OR Mode B (Independent subpart choice of Module 2 or 3)
 * - IA-2:
 *     CASE 1: Modules 4 & 5 -> Q1/Q2 Module 4, Q3/Q4 Module 5 (Fixed)
 *     CASE 2: Modules 3, 4 & 5 -> Q1/Q2 Mode A (Module 4 Only) OR Mode B (Independent subpart choice of Module 3 or 4); Q3/Q4 Module 5 ONLY
 *     SECURITY: Modules 1 & 2 are strictly forbidden anywhere in IA-2. Module 3 forbidden for Q3/Q4. Module 5 forbidden for Q1/Q2.
 * - Full VTU Semester Exam (Modules 1 to 5)
 */

'use strict';

function cleanTopicName(topic) {
  if (!topic || typeof topic !== 'string') return '';
  return topic
    .replace(/^[([{}].*[)\]}]$/, '')
    .replace(/\b(?:module|unit|chapter)\s*[-–:]?\s*[1-5IVX]+\b/gi, '')
    .replace(/^(?:vtu|syllabus|notes|lecture notes|department)\b/gi, '')
    .trim();
}

/**
 * Determine allocation configuration for the given assessment type and available modules.
 */
function getAllocationConfig(assessmentType = 'practice', availableModules = [1], options = {}) {
  const normType = String(assessmentType).toLowerCase().trim();
  const sortedAvail = Array.from(new Set(availableModules.map(Number))).sort((a, b) => a - b);
  const rawMode = String(options.allocationMode || options.mode || '').toLowerCase().trim();

  // 1. MODULE-WISE PRACTICE
  if (normType === 'practice' || normType === 'module_practice') {
    const targetModule = Number(options.selectedModule || sortedAvail[0] || 1);
    const hasMod = sortedAvail.includes(targetModule);

    return {
      valid: hasMod,
      error: hasMod ? null : `Module ${targetModule} notes are missing from uploaded materials.`,
      missingModules: hasMod ? [] : [targetModule],
      assessmentType: 'practice',
      mode: 'module_practice',
      targetModule,
      totalMarks: 25,
      marksAttempted: 25,
      duration: '1 Hour',
      evaluationTitle: 'MODULE PRACTICE EVALUATION',
      questionCount: 1,
      hasModeSelection: false,
      questions: [
        {
          questionNumber: 1,
          label: 'Question 1',
          allowedModules: [targetModule],
          fixedModule: targetModule,
          selectableModules: [targetModule],
          parts: [
            { label: 'a', partKey: '1a', defaultMarks: 8, allowedModules: [targetModule], fixedModule: targetModule, bloomLevel: 'L1' },
            { label: 'b', partKey: '1b', defaultMarks: 8, allowedModules: [targetModule], fixedModule: targetModule, bloomLevel: 'L2' },
            { label: 'c', partKey: '1c', defaultMarks: 9, allowedModules: [targetModule], fixedModule: targetModule, bloomLevel: 'L3' },
          ],
        },
      ],
    };
  }

  // 2. IA-1 (INTERNAL ASSESSMENT 1)
  if (
    normType === 'ia' ||
    normType === 'ia1' ||
    normType === 'ia_1' ||
    normType === 'internal_assessment' ||
    normType === 'internal_assessment_1'
  ) {
    if (!sortedAvail.includes(1)) {
      return {
        valid: false,
        error: 'Generation blocked: IA-1 requires notes for Module 1.',
        missingModules: [1],
        assessmentType: 'ia1',
        mode: 'ia',
      };
    }

    const hasM2 = sortedAvail.includes(2);
    const hasM3 = sortedAvail.includes(3);

    if (!hasM2) {
      return {
        valid: false,
        error: 'Generation blocked: Unsupported module combination for IA-1. IA-1 requires notes for Module 1 and Module 2 (or Modules 1, 2, and 3).',
        missingModules: [2],
        assessmentType: 'ia1',
        mode: 'ia',
      };
    }

    // CASE 1: MODULE 1 AND MODULE 2 UPLOADED
    if (hasM2 && !hasM3) {
      return {
        valid: true,
        error: null,
        missingModules: [],
        assessmentType: 'ia1',
        allocationCase: 'CASE_1_MODULES_1_2',
        subCase: 'case_1_modules_1_2',
        hasModeSelection: false,
        mode: 'ia',
        totalMarks: 50,
        marksAttempted: 50,
        duration: '1 Hour 30 Min',
        evaluationTitle: 'CONTINUOUS INTERNAL EVALUATION-I',
        questionCount: 4,
        questions: [
          {
            questionNumber: 1,
            label: 'QUESTION 1 – MODULE 1 (25 MARKS)',
            allowedModules: [1],
            fixedModule: 1,
            selectableModules: [1],
            parts: [
              { label: 'a', partKey: '1a', defaultMarks: 10, allowedModules: [1], fixedModule: 1, bloomLevel: 'L1' },
              { label: 'b', partKey: '1b', defaultMarks: 10, allowedModules: [1], fixedModule: 1, bloomLevel: 'L2' },
              { label: 'c', partKey: '1c', defaultMarks: 5, allowedModules: [1], fixedModule: 1, bloomLevel: 'L3' },
            ],
          },
          {
            questionNumber: 2,
            label: 'QUESTION 2 [OR] – MODULE 1 (25 MARKS)',
            allowedModules: [1],
            fixedModule: 1,
            selectableModules: [1],
            parts: [
              { label: 'a', partKey: '2a', defaultMarks: 10, allowedModules: [1], fixedModule: 1, bloomLevel: 'L1' },
              { label: 'b', partKey: '2b', defaultMarks: 10, allowedModules: [1], fixedModule: 1, bloomLevel: 'L2' },
              { label: 'c', partKey: '2c', defaultMarks: 5, allowedModules: [1], fixedModule: 1, bloomLevel: 'L3' },
            ],
          },
          {
            questionNumber: 3,
            label: 'QUESTION 3 – MODULE 2 (25 MARKS)',
            allowedModules: [2],
            fixedModule: 2,
            selectableModules: [2],
            parts: [
              { label: 'a', partKey: '3a', defaultMarks: 10, allowedModules: [2], fixedModule: 2, bloomLevel: 'L1' },
              { label: 'b', partKey: '3b', defaultMarks: 10, allowedModules: [2], fixedModule: 2, bloomLevel: 'L2' },
              { label: 'c', partKey: '3c', defaultMarks: 5, allowedModules: [2], fixedModule: 2, bloomLevel: 'L3' },
            ],
          },
          {
            questionNumber: 4,
            label: 'QUESTION 4 [OR] – MODULE 2 (25 MARKS)',
            allowedModules: [2],
            fixedModule: 2,
            selectableModules: [2],
            parts: [
              { label: 'a', partKey: '4a', defaultMarks: 10, allowedModules: [2], fixedModule: 2, bloomLevel: 'L1' },
              { label: 'b', partKey: '4b', defaultMarks: 10, allowedModules: [2], fixedModule: 2, bloomLevel: 'L2' },
              { label: 'c', partKey: '4c', defaultMarks: 5, allowedModules: [2], fixedModule: 2, bloomLevel: 'L3' },
            ],
          },
        ],
      };
    }

    // CASE 2: MODULES 1, 2 AND 3 UPLOADED
    const mappingHasM3 = options.questionModuleMapping && Object.values(options.questionModuleMapping).some(m => Number(m) === 3);
    const partsHasM3 = Array.isArray(options.questionParts) && options.questionParts.some(p => Number(p.moduleNumber || p.module) === 3);

    const isCombination =
      rawMode === 'combination_2_3' ||
      rawMode === 'combination_of_module_2_and_module_3' ||
      rawMode === 'combined_2_3' ||
      rawMode === 'combined_module_2_3' ||
      rawMode === 'mode_b' ||
      (rawMode !== 'module_2_only' && rawMode !== 'mode_a' && (mappingHasM3 || partsHasM3));

    const selectedMode = isCombination ? 'combination_2_3' : 'module_2_only';
    const q3q4Allowed = isCombination ? [2, 3] : [2];
    const q3q4Fixed = isCombination ? null : 2;
    const q3q4TitleSuffix = isCombination ? 'MODULE 2 OR MODULE 3' : 'MODULE 2 ONLY';

    return {
      valid: true,
      error: null,
      missingModules: [],
      assessmentType: 'ia1',
      allocationCase: 'CASE_2_MODULES_1_2_3',
      subCase: isCombination ? 'mode_b_combination' : 'mode_a_module_2_only',
      hasModeSelection: true,
      availableModes: [
        { id: 'module_2_only', label: 'Module 2 Only' },
        { id: 'combination_2_3', label: 'Combination of Module 2 and Module 3' },
      ],
      selectedMode,
      modePrompt: 'Questions 3 & 4 Allocation Mode',
      mode: 'ia',
      totalMarks: 50,
      marksAttempted: 50,
      duration: '1 Hour 30 Min',
      evaluationTitle: 'CONTINUOUS INTERNAL EVALUATION-I',
      questionCount: 4,
      questions: [
        {
          questionNumber: 1,
          label: 'QUESTION 1 – MODULE 1 (25 MARKS)',
          allowedModules: [1],
          fixedModule: 1,
          selectableModules: [1],
          parts: [
            { label: 'a', partKey: '1a', defaultMarks: 10, allowedModules: [1], fixedModule: 1, bloomLevel: 'L1' },
            { label: 'b', partKey: '1b', defaultMarks: 10, allowedModules: [1], fixedModule: 1, bloomLevel: 'L2' },
            { label: 'c', partKey: '1c', defaultMarks: 5, allowedModules: [1], fixedModule: 1, bloomLevel: 'L3' },
          ],
        },
        {
          questionNumber: 2,
          label: 'QUESTION 2 [OR] – MODULE 1 (25 MARKS)',
          allowedModules: [1],
          fixedModule: 1,
          selectableModules: [1],
          parts: [
            { label: 'a', partKey: '2a', defaultMarks: 10, allowedModules: [1], fixedModule: 1, bloomLevel: 'L1' },
            { label: 'b', partKey: '2b', defaultMarks: 10, allowedModules: [1], fixedModule: 1, bloomLevel: 'L2' },
            { label: 'c', partKey: '2c', defaultMarks: 5, allowedModules: [1], fixedModule: 1, bloomLevel: 'L3' },
          ],
        },
        {
          questionNumber: 3,
          label: `QUESTION 3 – ${q3q4TitleSuffix} (25 MARKS)`,
          allowedModules: q3q4Allowed,
          fixedModule: q3q4Fixed,
          selectableModules: q3q4Allowed,
          parts: [
            { label: 'a', partKey: '3a', defaultMarks: 10, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L1' },
            { label: 'b', partKey: '3b', defaultMarks: 10, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L2' },
            { label: 'c', partKey: '3c', defaultMarks: 5, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L3' },
          ],
        },
        {
          questionNumber: 4,
          label: `QUESTION 4 [OR] – ${q3q4TitleSuffix} (25 MARKS)`,
          allowedModules: q3q4Allowed,
          fixedModule: q3q4Fixed,
          selectableModules: q3q4Allowed,
          parts: [
            { label: 'a', partKey: '4a', defaultMarks: 10, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L1' },
            { label: 'b', partKey: '4b', defaultMarks: 10, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L2' },
            { label: 'c', partKey: '4c', defaultMarks: 5, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L3' },
          ],
        },
      ],
    };
  }

  // 3. IA-2 (INTERNAL ASSESSMENT 2)
  if (normType === 'ia2' || normType === 'ia_2' || normType === 'internal_assessment_2') {
    // Module 5 is mandatory
    if (!sortedAvail.includes(5)) {
      return {
        valid: false,
        error: 'Generation blocked: IA-2 requires notes for Module 5.',
        missingModules: [5],
        assessmentType: 'ia2',
        mode: 'ia',
      };
    }

    const hasM4 = sortedAvail.includes(4);
    const hasM3 = sortedAvail.includes(3);

    if (!hasM4) {
      return {
        valid: false,
        error: 'Generation blocked: Unsupported module combination for IA-2. IA-2 requires notes for Module 4 and Module 5 (or Modules 3, 4, and 5).',
        missingModules: [4],
        assessmentType: 'ia2',
        mode: 'ia',
      };
    }

    // CASE 1: MODULE 4 AND MODULE 5 UPLOADED
    if (hasM4 && !hasM3) {
      return {
        valid: true,
        error: null,
        missingModules: [],
        assessmentType: 'ia2',
        allocationCase: 'CASE_1_MODULES_4_5',
        subCase: 'case_1_modules_4_5',
        hasModeSelection: false,
        mode: 'ia',
        totalMarks: 50,
        marksAttempted: 50,
        duration: '1 Hour 30 Min',
        evaluationTitle: 'CONTINUOUS INTERNAL EVALUATION-II',
        questionCount: 4,
        questions: [
          {
            questionNumber: 1,
            label: 'QUESTION 1 – MODULE 4 (25 MARKS)',
            allowedModules: [4],
            fixedModule: 4,
            selectableModules: [4],
            parts: [
              { label: 'a', partKey: '1a', defaultMarks: 10, allowedModules: [4], fixedModule: 4, bloomLevel: 'L1' },
              { label: 'b', partKey: '1b', defaultMarks: 10, allowedModules: [4], fixedModule: 4, bloomLevel: 'L2' },
              { label: 'c', partKey: '1c', defaultMarks: 5, allowedModules: [4], fixedModule: 4, bloomLevel: 'L3' },
            ],
          },
          {
            questionNumber: 2,
            label: 'QUESTION 2 [OR] – MODULE 4 (25 MARKS)',
            allowedModules: [4],
            fixedModule: 4,
            selectableModules: [4],
            parts: [
              { label: 'a', partKey: '2a', defaultMarks: 10, allowedModules: [4], fixedModule: 4, bloomLevel: 'L1' },
              { label: 'b', partKey: '2b', defaultMarks: 10, allowedModules: [4], fixedModule: 4, bloomLevel: 'L2' },
              { label: 'c', partKey: '2c', defaultMarks: 5, allowedModules: [4], fixedModule: 4, bloomLevel: 'L3' },
            ],
          },
          {
            questionNumber: 3,
            label: 'QUESTION 3 – MODULE 5 (25 MARKS)',
            allowedModules: [5],
            fixedModule: 5,
            selectableModules: [5],
            parts: [
              { label: 'a', partKey: '3a', defaultMarks: 10, allowedModules: [5], fixedModule: 5, bloomLevel: 'L1' },
              { label: 'b', partKey: '3b', defaultMarks: 10, allowedModules: [5], fixedModule: 5, bloomLevel: 'L2' },
              { label: 'c', partKey: '3c', defaultMarks: 5, allowedModules: [5], fixedModule: 5, bloomLevel: 'L3' },
            ],
          },
          {
            questionNumber: 4,
            label: 'QUESTION 4 [OR] – MODULE 5 (25 MARKS)',
            allowedModules: [5],
            fixedModule: 5,
            selectableModules: [5],
            parts: [
              { label: 'a', partKey: '4a', defaultMarks: 10, allowedModules: [5], fixedModule: 5, bloomLevel: 'L1' },
              { label: 'b', partKey: '4b', defaultMarks: 10, allowedModules: [5], fixedModule: 5, bloomLevel: 'L2' },
              { label: 'c', partKey: '4c', defaultMarks: 5, allowedModules: [5], fixedModule: 5, bloomLevel: 'L3' },
            ],
          },
        ],
      };
    }

    // CASE 2: MODULES 3, 4 AND 5 UPLOADED
    const mappingHasM3 = options.questionModuleMapping && Object.values(options.questionModuleMapping).some(m => Number(m) === 3);
    const partsHasM3 = Array.isArray(options.questionParts) && options.questionParts.some(p => Number(p.moduleNumber || p.module) === 3);

    const isCombination =
      rawMode === 'combination_3_4' ||
      rawMode === 'combination_of_module_3_and_module_4' ||
      rawMode === 'combined_3_4' ||
      rawMode === 'combined_module_3_4' ||
      rawMode === 'mode_b' ||
      (rawMode !== 'module_4_only' && rawMode !== 'mode_a' && (mappingHasM3 || partsHasM3));

    const selectedMode = isCombination ? 'combination_3_4' : 'module_4_only';
    const q1q2Allowed = isCombination ? [3, 4] : [4];
    const q1q2Fixed = isCombination ? null : 4;
    const q1q2TitleSuffix = isCombination ? 'MODULE 3 OR MODULE 4' : 'MODULE 4 ONLY';

    return {
      valid: true,
      error: null,
      missingModules: [],
      assessmentType: 'ia2',
      allocationCase: 'CASE_2_MODULES_3_4_5',
      subCase: isCombination ? 'mode_b_combination' : 'mode_a_module_4_only',
      hasModeSelection: true,
      availableModes: [
        { id: 'module_4_only', label: 'Module 4 Only' },
        { id: 'combination_3_4', label: 'Combination of Module 3 and Module 4' },
      ],
      selectedMode,
      modePrompt: 'Questions 1 & 2 Allocation Mode',
      mode: 'ia',
      totalMarks: 50,
      marksAttempted: 50,
      duration: '1 Hour 30 Min',
      evaluationTitle: 'CONTINUOUS INTERNAL EVALUATION-II',
      questionCount: 4,
      questions: [
        {
          questionNumber: 1,
          label: `QUESTION 1 – ${q1q2TitleSuffix} (25 MARKS)`,
          allowedModules: q1q2Allowed,
          fixedModule: q1q2Fixed,
          selectableModules: q1q2Allowed,
          parts: [
            { label: 'a', partKey: '1a', defaultMarks: 10, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L1' },
            { label: 'b', partKey: '1b', defaultMarks: 10, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L2' },
            { label: 'c', partKey: '1c', defaultMarks: 5, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L3' },
          ],
        },
        {
          questionNumber: 2,
          label: `QUESTION 2 [OR] – ${q1q2TitleSuffix} (25 MARKS)`,
          allowedModules: q1q2Allowed,
          fixedModule: q1q2Fixed,
          selectableModules: q1q2Allowed,
          parts: [
            { label: 'a', partKey: '2a', defaultMarks: 10, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L1' },
            { label: 'b', partKey: '2b', defaultMarks: 10, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L2' },
            { label: 'c', partKey: '2c', defaultMarks: 5, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L3' },
          ],
        },
        {
          questionNumber: 3,
          label: 'QUESTION 3 – MODULE 5 ONLY (25 MARKS)',
          allowedModules: [5],
          fixedModule: 5,
          selectableModules: [5],
          parts: [
            { label: 'a', partKey: '3a', defaultMarks: 10, allowedModules: [5], fixedModule: 5, bloomLevel: 'L1' },
            { label: 'b', partKey: '3b', defaultMarks: 10, allowedModules: [5], fixedModule: 5, bloomLevel: 'L2' },
            { label: 'c', partKey: '3c', defaultMarks: 5, allowedModules: [5], fixedModule: 5, bloomLevel: 'L3' },
          ],
        },
        {
          questionNumber: 4,
          label: 'QUESTION 4 [OR] – MODULE 5 ONLY (25 MARKS)',
          allowedModules: [5],
          fixedModule: 5,
          selectableModules: [5],
          parts: [
            { label: 'a', partKey: '4a', defaultMarks: 10, allowedModules: [5], fixedModule: 5, bloomLevel: 'L1' },
            { label: 'b', partKey: '4b', defaultMarks: 10, allowedModules: [5], fixedModule: 5, bloomLevel: 'L2' },
            { label: 'c', partKey: '4c', defaultMarks: 5, allowedModules: [5], fixedModule: 5, bloomLevel: 'L3' },
          ],
        },
      ],
    };
  }

  // 4. FULL VTU SEMESTER EXAM (100 Marks, Modules 1 to 5)
  if (normType === 'full_exam') {
    const requiredModules = [1, 2, 3, 4, 5];
    const missing = requiredModules.filter(m => !sortedAvail.includes(m));

    return {
      valid: missing.length === 0,
      error: missing.length === 0 ? null : `Full exam requires all 5 modules. Missing: ${missing.join(', ')}.`,
      missingModules: missing,
      assessmentType: 'full_exam',
      mode: 'full_exam',
      totalMarks: 100,
      marksAttempted: 100,
      duration: '3 Hours',
      evaluationTitle: 'VTU SEMESTER EXAMINATION',
      questionCount: 5,
      hasModeSelection: false,
      questions: [1, 2, 3, 4, 5].map(m => ({
        questionNumber: m,
        label: `MODULE ${m}`,
        allowedModules: [m],
        fixedModule: m,
        selectableModules: [m],
        parts: [
          { label: 'a', partKey: `${m}a`, defaultMarks: 8, allowedModules: [m], fixedModule: m, bloomLevel: 'L1' },
          { label: 'b', partKey: `${m}b`, defaultMarks: 8, allowedModules: [m], fixedModule: m, bloomLevel: 'L2' },
          { label: 'c', partKey: `${m}c`, defaultMarks: 4, allowedModules: [m], fixedModule: m, bloomLevel: 'L3' },
        ],
      })),
    };
  }

  // Fallback to Practice
  return getAllocationConfig('practice', availableModules, options);
}

/**
 * Extract distinct, cleaned topics for a set of allowed modules from normalizedDoc.
 */
function getTopicsForAllowedModules(normalizedDoc, allowedModules = []) {
  if (!normalizedDoc || !Array.isArray(normalizedDoc.modules)) return [];
  const targetMods = allowedModules.map(Number);
  const topics = [];
  const seen = new Set();

  for (const mod of normalizedDoc.modules) {
    if (!targetMods.includes(Number(mod.moduleNumber))) continue;
    const modNum = Number(mod.moduleNumber);

    const rawList = [
      ...(mod.topics || []),
      ...(mod.sections || []).map(s => s.heading),
    ];

    for (const raw of rawList) {
      const clean = cleanTopicName(raw);
      if (clean && clean.length >= 3) {
        const key = `${modNum}::${clean.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          topics.push({
            topic: clean,
            moduleNumber: modNum,
            badge: `[M${modNum}]`,
          });
        }
      }
    }
  }

  return topics;
}

/**
 * Validate incoming question parts against the allocation rules of the assessment type.
 */
function validateQuestionParts(assessmentType, questionParts = [], availableModules = [], options = {}) {
  const config = getAllocationConfig(assessmentType, availableModules, options);
  if (!config.valid) {
    return { valid: false, error: config.error };
  }

  if (!Array.isArray(questionParts) || questionParts.length === 0) {
    return { valid: false, error: 'Missing questionParts array in generation request.' };
  }

  const isIA2 = config.assessmentType === 'ia2';
  const isIA1 = config.assessmentType === 'ia1';

  // Check each part
  for (const part of questionParts) {
    const qId = String(part.questionId || `${part.questionNumber}${part.partLabel || ''}`).toLowerCase();
    const qNum = Number(part.questionNumber || parseInt(qId, 10));
    const assignedMod = Number(part.moduleNumber || part.module);
    const selected = part.selectedTopics || [];

    // Missing module assignment check
    if (!Number.isInteger(assignedMod) || assignedMod < 1 || assignedMod > 5) {
      return {
        valid: false,
        error: `Subquestion ${qId.toUpperCase()} is missing a valid module assignment.`,
        partId: qId,
      };
    }

    // Missing topic check
    if (!Array.isArray(selected) || selected.length === 0) {
      return {
        valid: false,
        error: `Question part ${qId.toUpperCase()} has no selected topics. Please select at least one topic.`,
        partId: qId,
      };
    }

    // Find expected question in allocation configuration
    const expectedQ = config.questions.find(q => q.questionNumber === qNum);
    if (!expectedQ) {
      return {
        valid: false,
        error: `Unexpected question number ${qNum} for assessment ${assessmentType.toUpperCase()}.`,
        partId: qId,
      };
    }

    // Strict Security & Boundary Checks for IA-2
    if (isIA2) {
      if (assignedMod === 1 || assignedMod === 2) {
        return {
          valid: false,
          error: `Security violation: IA-2 question parts cannot use Module 1 or Module 2 notes. Subquestion ${qId.toUpperCase()} specifies Module ${assignedMod}.`,
          partId: qId,
        };
      }
      if ((qNum === 1 || qNum === 2) && assignedMod === 5) {
        return {
          valid: false,
          error: `Security violation: Module 5 cannot be used for Questions 1 and 2 in IA-2. Subquestion ${qId.toUpperCase()} specifies Module 5.`,
          partId: qId,
        };
      }
      if ((qNum === 3 || qNum === 4) && assignedMod === 3) {
        return {
          valid: false,
          error: `Security violation: Module 3 cannot be used for Questions 3 and 4 in IA-2. Subquestion ${qId.toUpperCase()} specifies Module 3.`,
          partId: qId,
        };
      }
    }

    // Strict Boundary Checks for IA-1
    if (isIA1) {
      if ((qNum === 1 || qNum === 2) && assignedMod !== 1) {
        return {
          valid: false,
          error: `Questions 1 and 2 in IA-1 must strictly use Module 1 notes. Found Module ${assignedMod} for subquestion ${qId.toUpperCase()}.`,
          partId: qId,
        };
      }
      if ((qNum === 3 || qNum === 4) && (assignedMod === 1 || assignedMod === 4 || assignedMod === 5)) {
        return {
          valid: false,
          error: `Questions 3 and 4 in IA-1 cannot use Module ${assignedMod} notes. Permitted modules are 2 or 3.`,
          partId: qId,
        };
      }
    }

    // Check module permission
    if (!expectedQ.allowedModules.includes(assignedMod)) {
      return {
        valid: false,
        error: `Subquestion ${qId.toUpperCase()} cannot be assigned to Module ${assignedMod}. Permitted module(s): [${expectedQ.allowedModules.join(', ')}].`,
        partId: qId,
      };
    }

    // If options.normalizedDoc is passed, verify topic exists in assigned module
    if (options.normalizedDoc && Array.isArray(options.normalizedDoc.modules)) {
      const modDoc = options.normalizedDoc.modules.find(m => Number(m.moduleNumber) === assignedMod);
      if (!modDoc) {
        return {
          valid: false,
          error: `Notes for Module ${assignedMod} not found in uploaded materials for subquestion ${qId.toUpperCase()}.`,
          partId: qId,
        };
      }
      const validModTopics = [
        ...(modDoc.topics || []),
        ...(modDoc.sections || []).map(s => s.heading),
      ].map(t => cleanTopicName(t).toLowerCase());

      for (const selTop of selected) {
        const topStr = typeof selTop === 'string' ? selTop : selTop.topic;
        const cleanSel = cleanTopicName(topStr).toLowerCase();
        // Check if this topic actually belongs to another module instead
        const isFromAssigned = validModTopics.some(v => v === cleanSel || v.includes(cleanSel) || cleanSel.includes(v));
        if (!isFromAssigned) {
          // Check if it belongs to an unauthorized module
          const otherMod = options.normalizedDoc.modules.find(m => {
            if (Number(m.moduleNumber) === assignedMod) return false;
            const otherTops = [...(m.topics || []), ...(m.sections || []).map(s => s.heading)].map(t => cleanTopicName(t).toLowerCase());
            return otherTops.some(v => v === cleanSel || v.includes(cleanSel) || cleanSel.includes(v));
          });
          if (otherMod) {
            return {
              valid: false,
              error: `Topic "${topStr}" belongs to Module ${otherMod.moduleNumber}, not Module ${assignedMod}. Unauthorized module topic assignment for ${qId.toUpperCase()}.`,
              partId: qId,
            };
          }
        }
      }
    }
  }

  return { valid: true, error: null };
}

module.exports = {
  getAllocationConfig,
  getTopicsForAllowedModules,
  validateQuestionParts,
  cleanTopicName,
};
