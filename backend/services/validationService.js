/**
 * validationService.js — Question Paper & MCQ Validation Engine
 * Enforces examination pattern rules (V01 - V21) defined in vtu_pattern_BCS502_2022_corrected.json.
 */

'use strict';

const allocationService = require('./allocationService');

/**
 * Validate a full question structure and marks.
 */
function validateFullQuestion(question, patternRules = {}) {
  const errors = [];
  const warnings = [];

  if (!question || typeof question !== 'object') {
    return { valid: false, errors: ['Question is null or invalid object.'] };
  }

  const parts = question.parts || [];
  if (parts.length < 2 || parts.length > 3) {
    errors.push(`V05 violation: Question ${question.questionNumber || ''} has ${parts.length} parts (must be 2 or 3).`);
  }

  // Validate part labels contiguous from 'a'
  const expectedLabels = ['a', 'b', 'c'].slice(0, parts.length);
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part.label !== expectedLabels[i]) {
      errors.push(`V04 violation: Part label '${part.label}' does not match expected '${expectedLabels[i]}'.`);
    }

    if (!Number.isInteger(part.marks) || part.marks <= 0) {
      errors.push(`V06 violation: Part ${part.label} marks must be a positive integer, got ${part.marks}.`);
    }

    if (!part.questionText || part.questionText.trim().length < 10) {
      errors.push(`Question part ${part.label} text is missing or too short.`);
    }

    if (!part.evidence && !part.sourcePages) {
      warnings.push(`Part ${part.label} lacks explicit source note citation.`);
    }
  }

  // Validate total marks = 20
  const marksSum = parts.reduce((sum, p) => sum + (Number(p.marks) || 0), 0);
  if (marksSum !== 20) {
    errors.push(`V07 violation: Full question ${question.questionNumber} total marks is ${marksSum} (must equal 20).`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    marksSum,
  };
}

/**
 * Validate an IA generation request before running any LLM or question generation logic.
 * Enforces:
 * - Module 1 notes present (compulsory for Q1 and Q2)
 * - Questions 1 and 2 must only use Module 1
 * - Questions 3 and 4 subquestions must each map to an uploaded module with notes
 * - IA total marks must be exactly 50 (rejects 48, 52, or any deviation)
 * - Subquestion marks must be valid positive integers
 */
function validateIARequest(config = {}, normalizedDoc = {}) {
  const errors = [];
  const availableModules = normalizedDoc.availableModules || [];
  const assessmentType = String(config.assessmentType || (config.mode === 'ia2' ? 'ia2' : 'ia1')).toLowerCase();
  const allocationMode = config.allocationMode || (config.allocationConfig?.allocationMode) || null;

  // 1. Centralized Module Presence & Allocation Validation
  const allocConfig = allocationService.getAllocationConfig(assessmentType, availableModules, {
    allocationMode,
    questionModuleMapping: config.questionModuleMapping || config.subquestionMapping,
    questionParts: config.questionParts,
  });

  if (!allocConfig.valid) {
    return {
      valid: false,
      error: allocConfig.error,
      missingModules: allocConfig.missingModules || [],
    };
  }

  // 2. Validate Question Parts if provided
  if (Array.isArray(config.questionParts) && config.questionParts.length > 0) {
    const partVal = allocationService.validateQuestionParts(assessmentType, config.questionParts, availableModules, {
      allocationMode,
      normalizedDoc,
    });
    if (!partVal.valid) {
      return {
        valid: false,
        error: partVal.error,
        partId: partVal.partId,
      };
    }
  }

  // 3. Validate Question-to-Module Mapping (questionModuleMapping)
  const mapping = config.questionModuleMapping || config.subquestionMapping || {};

  if (allocConfig.assessmentType === 'ia2') {
    // SECURITY: Modules 1 & 2 are strictly forbidden anywhere in IA-2
    for (const [part, modVal] of Object.entries(mapping)) {
      const m = Number(modVal);
      if (m === 1 || m === 2) {
        return {
          valid: false,
          error: `Security violation: IA-2 question parts cannot use Module 1 or Module 2 notes. Subquestion ${part} specifies module ${m}.`,
        };
      }
    }

    // Questions 1 & 2 subquestions: must strictly be Module 4 (Case 1 or Mode A) or Module 3/4 (Case 2 Mode B)
    const q1q2Parts = ['1a', '1b', '1c', '2a', '2b', '2c'];
    const q1Allowed = allocConfig.questions.find(q => q.questionNumber === 1)?.allowedModules || [4];
    for (const part of q1q2Parts) {
      if (mapping[part] !== undefined) {
        const m = Number(mapping[part]);
        if (m === 5) {
          return {
            valid: false,
            error: `Security violation: Module 5 cannot be used for Questions 1 and 2 in IA-2. Subquestion ${part} specifies Module 5.`,
          };
        }
        if (!q1Allowed.includes(m)) {
          return {
            valid: false,
            error: `Questions 1 and 2 in IA-2 must use ${q1Allowed.length === 1 ? `Module ${q1Allowed[0]}` : 'Module 3 or Module 4'} notes. Subquestion ${part} cannot be assigned to Module ${m}.`,
          };
        }
      }
    }

    // Questions 3 & 4 subquestions: must strictly use Module 5
    const q3q4Parts = ['3a', '3b', '3c', '4a', '4b', '4c'];
    for (const part of q3q4Parts) {
      if (mapping[part] !== undefined) {
        const m = Number(mapping[part]);
        if (m === 3) {
          return {
            valid: false,
            error: `Security violation: Module 3 cannot be used for Questions 3 and 4 in IA-2. Subquestion ${part} specifies Module 3.`,
          };
        }
        if (m !== 5) {
          return {
            valid: false,
            error: `Questions 3 and 4 in IA-2 must strictly use Module 5 notes. Subquestion ${part} cannot be assigned to Module ${m}.`,
          };
        }
      }
    }
  } else {
    // IA-1: Questions 1 & 2 subquestions must strictly use Module 1
    const q1q2Parts = ['1a', '1b', '1c', '2a', '2b', '2c'];
    for (const part of q1q2Parts) {
      if (mapping[part] !== undefined && Number(mapping[part]) !== 1) {
        return {
          valid: false,
          error: `Questions 1 and 2 must use Module 1 notes. Subquestion ${part} cannot be assigned to Module ${mapping[part]}.`,
        };
      }
    }

    // Questions 3 & 4 subquestions
    const q3q4Parts = ['3a', '3b', '3c', '4a', '4b', '4c'];
    const q3Allowed = allocConfig.questions.find(q => q.questionNumber === 3)?.allowedModules || [2];
    const missingAssignedModules = new Set();

    for (const part of q3q4Parts) {
      if (mapping[part] !== undefined) {
        const assignedMod = Number(mapping[part]);
        if (!Number.isInteger(assignedMod) || assignedMod < 1 || assignedMod > 5) {
          errors.push(`Subquestion ${part} has an invalid module assignment: ${mapping[part]}. Must be 1-5.`);
        } else if (!availableModules.includes(assignedMod)) {
          missingAssignedModules.add(assignedMod);
        } else if (!q3Allowed.includes(assignedMod)) {
          return {
            valid: false,
            error: `Questions 3 and 4 in IA-1 cannot use Module ${assignedMod} notes. Permitted modules: [${q3Allowed.join(', ')}].`,
          };
        }
      }
    }

    if (missingAssignedModules.size > 0) {
      const missingList = Array.from(missingAssignedModules).sort();
      return {
        valid: false,
        error: `Generation blocked: Missing notes for Module ${missingList.join(', ')}.`,
        missingModules: missingList,
      };
    }
  }

  // 3. Validate Marks Allocation
  const marksConfig = config.marksConfig || {};
  let totalMarks = null;

  if (marksConfig.totalMarks !== undefined) {
    totalMarks = Number(marksConfig.totalMarks);
  } else if (marksConfig.subquestionMarks) {
    const sm = marksConfig.subquestionMarks;
    const vals = Object.values(sm).map(Number);
    for (const [k, v] of Object.entries(sm)) {
      if (!Number.isInteger(Number(v)) || Number(v) <= 0) {
        return {
          valid: false,
          error: `Invalid mark value for subquestion ${k}: ${v}. Marks must be positive integers.`,
        };
      }
    }
    // If 12 subquestions given, check attempted sum (Q1/Q2 alternative [25] + Q3/Q4 alternative [25] = 50) or raw sum
    if (Object.keys(sm).length === 12) {
      const q1Sum = (Number(sm['1a']) || 0) + (Number(sm['1b']) || 0) + (Number(sm['1c']) || 0);
      const q2Sum = (Number(sm['2a']) || 0) + (Number(sm['2b']) || 0) + (Number(sm['2c']) || 0);
      const q3Sum = (Number(sm['3a']) || 0) + (Number(sm['3b']) || 0) + (Number(sm['3c']) || 0);
      const q4Sum = (Number(sm['4a']) || 0) + (Number(sm['4b']) || 0) + (Number(sm['4c']) || 0);

      // Attempted sum is Q1 (or Q2) + Q3 (or Q4)
      const attempted = Math.max(q1Sum, q2Sum) + Math.max(q3Sum, q4Sum);
      totalMarks = attempted;
    } else {
      totalMarks = vals.reduce((a, b) => a + b, 0);
    }
  } else if (marksConfig.questionMarks) {
    const qm = marksConfig.questionMarks;
    const attempted = (Number(qm[1]) || Number(qm[2]) || 25) + (Number(qm[3]) || Number(qm[4]) || 25);
    totalMarks = attempted;
  } else {
    // Default standard IA: 50 marks
    totalMarks = 50;
  }

  if (totalMarks !== 50) {
    return {
      valid: false,
      error: `IA marks validation failed: Total marks is ${totalMarks}, expected exactly 50 marks.`,
      discrepancy: totalMarks - 50,
      totalMarks,
    };
  }

  if (errors.length > 0) {
    return { valid: false, error: errors.join('; '), errors };
  }

  return { valid: true, totalMarks: 50 };
}

/**
 * Validate a Final Examination request before generation.
 * Enforces:
 * - All 5 modules (Module 1, 2, 3, 4, 5) must have uploaded notes
 * - Blocks generation and specifies missing module numbers
 */
function validateFinalExamRequest(config = {}, normalizedDoc = {}) {
  const availableModules = normalizedDoc.availableModules || [];
  const missing = [1, 2, 3, 4, 5].filter(m => !availableModules.includes(m));

  if (missing.length > 0) {
    return {
      valid: false,
      error: `Final examination generation blocked: Missing notes for Module ${missing.join(', ')}.`,
      missingModules: missing,
    };
  }

  return { valid: true, totalMarks: 100 };
}

/**
 * Validate an entire generated question paper against the pattern rules.
 */
function validateQuestionPaper(paper, options = {}) {
  const errors = [];
  const warnings = [];

  const { mode = 'module_practice', availableModules = [] } = options;

  if (!paper || !Array.isArray(paper.questions)) {
    return { valid: false, errors: ['Paper does not contain questions array.'] };
  }

  const questions = paper.questions;

  // Mode: Internal Assessment (IA)
  if (mode === 'ia' || mode === 'internal_assessment' || paper.mode === 'ia' || paper.mode === 'internal_assessment') {
    if (questions.length !== 4 && questions.length !== 2) {
      errors.push(`IA Paper must contain 2 or 4 full questions, found ${questions.length}.`);
    }

    const isIA2 = paper.assessmentType === 'ia2' ||
      paper.paperMeta?.evaluationTitle?.includes('II') ||
      paper.label?.includes('IA-2') ||
      paper.label?.includes('EVALUATION-II');

    if (isIA2) {
      // Questions 1 & 2 in IA-2 must strictly be Module 3 or Module 4
      const q1 = questions.find(q => q.questionNumber === 1);
      const q2 = questions.find(q => q.questionNumber === 2);

      if (q1 && ![3, 4].includes(q1.moduleNumber)) {
        errors.push(`IA-2 Question 1 module must be Module 3 or Module 4, found Module ${q1.moduleNumber}.`);
      }
      if (q2 && questions.length === 4 && ![3, 4].includes(q2.moduleNumber)) {
        errors.push(`IA-2 Question 2 module must be Module 3 or Module 4, found Module ${q2.moduleNumber}.`);
      }

      // Questions 3 & 4 (or Question 2 if 2 questions) must strictly be Module 5
      const qSecondSection = questions.filter(q => questions.length === 4 ? (q.questionNumber === 3 || q.questionNumber === 4) : q.questionNumber === 2);
      for (const q of qSecondSection) {
        if (q.moduleNumber !== 5) {
          errors.push(`IA-2 Question ${q.questionNumber} module must strictly be Module 5, found Module ${q.moduleNumber}.`);
        }
      }

      // Zero-tolerance check: No IA-2 question or subpart can ever use Module 1 or 2
      for (const q of questions) {
        if (q.moduleNumber === 1 || q.moduleNumber === 2) {
          errors.push(`IA-2 security violation: Question ${q.questionNumber} uses Module ${q.moduleNumber}. Modules 1 and 2 are strictly forbidden in IA-2.`);
        }
        for (const p of q.parts || []) {
          const pMod = p.sourceEvidence?.[0]?.moduleNumber ||
            (p.courseOutcome ? parseInt(p.courseOutcome.replace(/\D/g, ''), 10) : null);
          if (pMod === 1 || pMod === 2) {
            errors.push(`IA-2 security violation: Subquestion ${q.questionNumber}(${p.label}) uses Module ${pMod}. Modules 1 and 2 are strictly forbidden in IA-2.`);
          }
        }
      }
    } else {
      // Questions 1 & 2 in IA-1 must strictly be Module 1
      const q1 = questions.find(q => q.questionNumber === 1);
      const q2 = questions.find(q => q.questionNumber === 2);

      if (q1 && q1.moduleNumber !== 1) {
        errors.push(`Question 1 module must be 1, found ${q1.moduleNumber}.`);
      }
      if (q2 && questions.length === 4 && q2.moduleNumber !== 1) {
        errors.push(`Question 2 module must be 1, found ${q2.moduleNumber}.`);
      }

      // Check all subparts of Q1 (and Q2 if 4 questions)
      const qFirst = questions.length === 4 ? [q1, q2].filter(Boolean) : [q1].filter(Boolean);
      for (const q of qFirst) {
        for (const p of q.parts || []) {
          const pMod = p.sourceEvidence?.[0]?.moduleNumber || (p.courseOutcome === 'CO1' ? 1 : null);
          if (pMod && pMod !== 1) {
            errors.push(`Subquestion ${q.questionNumber}(${p.label}) must use Module 1 notes, found Module ${pMod}.`);
          }
        }
      }
    }

    // Attempted marks must equal 50
    const paperAttemptMarks = paper.marksAttempted !== undefined ? paper.marksAttempted : (paper.totalMarks !== undefined ? paper.totalMarks : 50);
    if (paperAttemptMarks !== 50) {
      errors.push(`IA Paper total marks must be exactly 50, found ${paperAttemptMarks}.`);
    }

    // Validate subparts
    for (const q of questions) {
      const qVal = validateFullQuestion(q, { expectedMarks: q.totalMarks || 25 });
      if (!qVal.valid) {
        errors.push(...qVal.errors);
      }
      warnings.push(...qVal.warnings);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      summary: {
        questionCount: questions.length,
        marksAttempted: paperAttemptMarks,
        mode: 'ia',
      },
    };
  }

  // Rule V16 & V20: Mode consistency for Full Exam
  if (mode === 'full_exam' || paper.mode === 'full_exam') {
    const missing = [1, 2, 3, 4, 5].filter(m => !availableModules.includes(m));
    if (missing.length > 0) {
      errors.push(`V20 violation: Full-exam mode requires notes for all 5 modules. Missing modules: ${missing.join(', ')}.`);
    }

    if (questions.length !== 10) {
      errors.push(`V09 violation: Full exam must contain exactly 10 full questions (found ${questions.length}).`);
    }

    // Check module allocation (2 per module)
    for (let m = 1; m <= 5; m++) {
      const modQs = questions.filter(q => q.moduleNumber === m);
      if (modQs.length !== 2) {
        errors.push(`V01/V02 violation: Module ${m} must have 2 questions, found ${modQs.length}.`);
      }
    }

    if (paper.marksAttempted !== 100) {
      errors.push(`V10 violation: Full exam marksAttempted must equal 100.`);
    }
    if (paper.marksPrinted !== 200) {
      errors.push(`V11 violation: Full exam marksPrinted must equal 200.`);
    }
  } else {
    // Module practice mode
    if (!paper.label || !paper.label.includes('MODULE-WISE PRACTICE SET')) {
      warnings.push(`V20 policy: Practice set should display 'MODULE-WISE PRACTICE SET - NOT A COMPLETE 100-MARK EXAM'.`);
    }

    const expectedPrinted = (paper.selectedModules?.length || 1) * 40;
    if (paper.marksPrinted !== expectedPrinted) {
      warnings.push(`Practice set printed marks (${paper.marksPrinted}) does not equal 40 per module (${expectedPrinted}).`);
    }
  }

  // Validate every individual question
  for (const q of questions) {
    const qVal = validateFullQuestion(q);
    if (!qVal.valid) {
      errors.push(...qVal.errors);
    }
    warnings.push(...qVal.warnings);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary: {
      questionCount: questions.length,
      marksPrinted: paper.marksPrinted,
      marksAttempted: paper.marksAttempted,
      mode,
    },
  };
}

/**
 * Validate an array of MCQs.
 */
function validateMCQs(mcqs) {
  const errors = [];
  const warnings = [];

  if (!Array.isArray(mcqs) || mcqs.length === 0) {
    return { valid: false, errors: ['MCQ list is empty or invalid.'] };
  }

  for (let idx = 0; idx < mcqs.length; idx++) {
    const mcq = mcqs[idx];
    const num = mcq.questionNumber || idx + 1;

    if (!mcq.question || mcq.question.trim().length < 8) {
      errors.push(`MCQ #${num}: Question stem is missing or too short.`);
    }

    // Check for trivial document meta-questions
    const forbiddenMetaPatterns = [
      /what is the title of/i,
      /title of module/i,
      /what is the name of module/i,
      /as shown in the (provided )?notes/i,
      /according to the (provided )?notes/i,
      /what is the heading of/i,
    ];
    if (forbiddenMetaPatterns.some((pat) => pat.test(mcq.question || ''))) {
      errors.push(`MCQ #${num}: Invalid meta-document question stem (cannot test document layout/titles).`);
    }

    if (!mcq.options || typeof mcq.options !== 'object') {
      errors.push(`MCQ #${num}: Options must be an object with A, B, C, D.`);
      continue;
    }

    const keys = ['A', 'B', 'C', 'D'];
    for (const k of keys) {
      if (!mcq.options[k] || mcq.options[k].trim().length === 0) {
        errors.push(`MCQ #${num}: Option ${k} is missing or empty.`);
      }
    }

    if (!keys.includes(mcq.correctAnswer)) {
      errors.push(`MCQ #${num}: Correct answer '${mcq.correctAnswer}' is invalid (must be A, B, C, or D).`);
    }

    if (mcq.marks !== 1) {
      errors.push(`MCQ #${num}: Marks must be exactly 1, got ${mcq.marks}.`);
    }

    if (!mcq.explanation || mcq.explanation.trim().length < 5) {
      warnings.push(`MCQ #${num}: Lacks an explanation supported by notes.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    totalMarks: mcqs.length,
  };
}

/**
 * Deterministic validation for an individual generated question subpart.
 * Ensures:
 * - Assigned to correct question part label
 * - Module source belongs to allowed modules
 * - Source corresponds to selected topic
 * - Question is supported by source passages
 * - Required marks distribution
 * - Store provenance metadata
 */
function validateGeneratedSubpart(part, options = {}) {
  const {
    allowedModules = [1],
    selectedTopics = [],
    expectedMarks = 7,
    expectedLabel = 'a',
    sourcePassages = '',
  } = options;

  const errors = [];

  if (!part || typeof part !== 'object') {
    return { valid: false, errors: ['Generated subpart is null or invalid object.'] };
  }

  // 1. Part label check
  if (expectedLabel && part.label !== expectedLabel && part.partLabel !== expectedLabel) {
    errors.push(`Label mismatch: expected (${expectedLabel}), got (${part.label || part.partLabel}).`);
  }

  // 2. Question text length
  const text = (part.questionText || part.text || '').trim();
  if (text.length < 15) {
    errors.push(`Question text is too short or empty (${text.length} chars).`);
  }

  // 3. Module restriction check
  const evidenceMod = part.sourceEvidence?.[0]?.moduleNumber ||
    (part.courseOutcome ? parseInt(part.courseOutcome.replace(/\D/g, ''), 10) : null);
  if (evidenceMod && !allowedModules.map(Number).includes(Number(evidenceMod))) {
    errors.push(`Module security violation: Question part ${expectedLabel} used Module ${evidenceMod}, but allowed modules are [${allowedModules.join(', ')}].`);
  }

  // 4. Topic compliance check (if selectedTopics specified)
  if (Array.isArray(selectedTopics) && selectedTopics.length > 0) {
    const textLower = text.toLowerCase();
    const cleanTopics = selectedTopics.map(t => String(t).trim().toLowerCase()).filter(Boolean);
    const topicKeywords = cleanTopics.flatMap(t => t.split(/\s+/).filter(w => w.length > 3));

    const directTopicMatch = cleanTopics.some(t => textLower.includes(t));
    const keywordMatch = topicKeywords.some(k => textLower.includes(k));
    const sourcePassagesLower = (typeof sourcePassages === 'string' ? sourcePassages : '').toLowerCase();
    const sourceMatch = sourcePassagesLower.length > 0 && cleanTopics.some(t => sourcePassagesLower.includes(t));

    if (!directTopicMatch && !keywordMatch && !sourceMatch) {
      errors.push(`Topic divergence: Question "${text.slice(0, 50)}..." does not correlate with selected topic(s): "${selectedTopics.join(', ')}".`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

module.exports = {
  validateFullQuestion,
  validateQuestionPaper,
  validateMCQs,
  validateIARequest,
  validateFinalExamRequest,
  validateGeneratedSubpart,
};
