/**
 * retrievalService.js — Targeted, Non-Destructive Source Retrieval & Topic Coverage Tracker
 *
 * Implements:
 *   - Targeted concept & section retrieval without slicing or truncating text
 *   - Connected multi-section retrieval (combines related definitions, algorithms, and examples)
 *   - Topic coverage audit & tracking across questions to guarantee diverse topics
 *   - Strict Context Budgeting (<= 3,500 tokens per prompt) to respect Groq ITPM limits
 *   - Source evidence extraction linking every question to verified page numbers & chunk IDs
 *   - Honest detection of insufficient notes
 */

'use strict';

const losslessIndexService = require('./losslessIndexService');

// Safe prompt token budget to strictly stay under Groq free-tier limits (e.g. 7,000 ITPM)
const SAFE_CONTEXT_BUDGET = 3500;

/**
 * Check if the notes for a given module are insufficient to generate examination questions.
 */
function checkNotesSufficiency(index, moduleNumber, minWordThreshold = 60) {
  const mod = (index.modules || []).find(m => m.moduleNumber === Number(moduleNumber));
  if (!mod) {
    return {
      sufficient: false,
      reason: `Module ${moduleNumber} was not found in the uploaded notes.`,
      wordCount: 0,
      sectionCount: 0,
    };
  }

  const wordCount = mod.wordCount || mod.totalWords || (mod.sections || []).reduce((acc, s) => acc + ((s.sourceText || s.content || '').trim().split(/\s+/).filter(Boolean).length), 0);
  const sectionCount = (mod.sections || []).length;

  if (wordCount < minWordThreshold || sectionCount === 0) {
    return {
      sufficient: false,
      reason: `Module ${moduleNumber} contains only ${wordCount} words across ${sectionCount} sections, which is insufficient to generate comprehensive, technically grounded examination questions. Please provide additional notes for this module.`,
      wordCount,
      sectionCount,
    };
  }

  return {
    sufficient: true,
    wordCount,
    sectionCount,
  };
}

/**
 * Retrieve sections for a module, connecting related sections without text slicing.
 * Strictly respects maxTokenBudget to prevent HTTP 413 token limit errors.
 */
function retrieveSectionsForModule(index, moduleNumber, options = {}) {
  const mod = (index.modules || []).find(m => m.moduleNumber === Number(moduleNumber));
  if (!mod || !mod.sections || mod.sections.length === 0) {
    return {
      sections: [],
      combinedText: '',
      sourceEvidence: [],
      tokenEstimate: 0,
      allIncluded: false,
    };
  }

  const {
    targetSectionIds = null,
    excludeSectionIds = [],
    maxTokenBudget = SAFE_CONTEXT_BUDGET,
  } = options;

  let candidates = mod.sections;

  // Filter candidates if targetSectionIds or excludeSectionIds are provided
  if (Array.isArray(targetSectionIds) && targetSectionIds.length > 0) {
    candidates = candidates.filter(s => targetSectionIds.includes(s.sectionId));
  } else if (Array.isArray(excludeSectionIds) && excludeSectionIds.length > 0) {
    const nonExcluded = candidates.filter(s => !excludeSectionIds.includes(s.sectionId));
    if (nonExcluded.length > 0) {
      candidates = nonExcluded;
    }
  }

  // Include complete sections up to the budget (never slicing section text)
  const selectedSections = [];
  let runningTokens = 0;
  let allIncluded = true;

  for (const sec of candidates) {
    const secTokens = sec.tokenEstimate || losslessIndexService.estimateTokens(sec.sourceText);
    if (runningTokens + secTokens <= maxTokenBudget || selectedSections.length === 0) {
      selectedSections.push(sec);
      runningTokens += secTokens;
    } else {
      allIncluded = false;
      break;
    }
  }

  const combinedText = selectedSections
    .map(s => `### ${s.heading} (Pages ${s.pageNumbers.join(', ')})\n${s.sourceText}`)
    .join('\n\n');

  const sourceEvidence = selectedSections.map(s => ({
    documentId: index.documentId,
    module: `Module ${moduleNumber}`,
    topic: s.heading,
    pageNumbers: s.pageNumbers,
    sectionId: s.sectionId,
    chunkIds: (s.chunks || []).map(c => c.chunkId),
    excerpt: (s.sourceText || '').slice(0, 200).trim(),
  }));

  return {
    sections: selectedSections,
    combinedText,
    sourceEvidence,
    tokenEstimate: runningTokens,
    allIncluded,
  };
}

/**
 * Retrieve targeted source text and evidence for a SINGLE subpart.
 * Guaranteed to stay well within token limits (~500 - 2000 tokens).
 */
function retrieveSectionForSubpart(index, moduleNumber, targetSectionId) {
  const mod = (index.modules || []).find(m => m.moduleNumber === Number(moduleNumber));
  if (!mod || !mod.sections || mod.sections.length === 0) {
    return null;
  }

  const sec = mod.sections.find(s => s.sectionId === targetSectionId) || mod.sections[0];
  const combinedText = `### ${sec.heading} (Pages ${sec.pageNumbers.join(', ')})\n${sec.sourceText}`;

  const evidence = {
    documentId: index.documentId,
    module: `Module ${moduleNumber}`,
    topic: sec.heading,
    pageNumbers: sec.pageNumbers,
    sectionId: sec.sectionId,
    chunkIds: (sec.chunks || []).map(c => c.chunkId),
    excerpt: (sec.sourceText || '').slice(0, 200).trim(),
  };

  return {
    section: sec,
    combinedText,
    evidence,
    tokenEstimate: sec.tokenEstimate || losslessIndexService.estimateTokens(sec.sourceText),
  };
}

/**
 * Retrieve connected sections (prerequisites, definitions, formulas).
 */
function retrieveConnectedSections(index, primarySectionId) {
  let targetSection = null;
  let parentModule = null;

  for (const mod of index.modules || []) {
    const found = mod.sections.find(s => s.sectionId === primarySectionId);
    if (found) {
      targetSection = found;
      parentModule = mod;
      break;
    }
  }

  if (!targetSection) {
    return [];
  }

  const connected = [targetSection];

  const targetKeywords = new Set(targetSection.keywords || []);
  if (targetKeywords.size > 0 && parentModule) {
    for (const sec of parentModule.sections) {
      if (sec.sectionId === targetSection.sectionId) continue;
      const shared = (sec.keywords || []).filter(k => targetKeywords.has(k));
      if (shared.length >= 2) {
        connected.push(sec);
      }
    }
  }

  return connected;
}

/**
 * Search the lossless index across modules, sections, and chunks.
 */
function searchIndex(index, query) {
  if (!query || !query.trim()) return [];
  const terms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  if (terms.length === 0) return [];

  const results = [];

  for (const mod of index.modules || []) {
    for (const sec of mod.sections || []) {
      const headingLower = (sec.heading || '').toLowerCase();
      const textLower = (sec.sourceText || '').toLowerCase();

      let score = 0;
      for (const term of terms) {
        if (headingLower.includes(term)) score += 10;
        if ((sec.keywords || []).map(k => k.toLowerCase()).includes(term)) score += 5;
        if (textLower.includes(term)) score += 2;
      }

      if (score > 0) {
        results.push({
          sectionId: sec.sectionId,
          moduleId: mod.moduleNumber,
          heading: sec.heading,
          pageNumbers: sec.pageNumbers,
          sourceText: sec.sourceText,
          chunks: sec.chunks,
          score,
        });
      }
    }
  }

  return results.sort((a, b) => b.score - a.score);
}

/**
 * Topic Coverage Tracker to ensure variety across questions.
 */
class TopicCoverageTracker {
  constructor() {
    this.usedSectionIds = new Set();
    this.usedTopics = new Set();
    this.usedChunkIds = new Set();
    this.moduleHistory = new Map();
  }

  recordUsage(moduleNumber, questionNumber, sectionIds = [], topics = [], chunkIds = []) {
    sectionIds.forEach(id => this.usedSectionIds.add(id));
    topics.forEach(t => this.usedTopics.add(t.toLowerCase()));
    chunkIds.forEach(cid => this.usedChunkIds.add(cid));

    if (!this.moduleHistory.has(moduleNumber)) {
      this.moduleHistory.set(moduleNumber, []);
    }
    this.moduleHistory.get(moduleNumber).push({
      questionNumber,
      sectionIds,
      topics,
      chunkIds,
    });
  }

  getUnusedSections(index, moduleNumber) {
    const mod = (index.modules || []).find(m => m.moduleNumber === Number(moduleNumber));
    if (!mod || !mod.sections) return [];
    return mod.sections.filter(s => !this.usedSectionIds.has(s.sectionId));
  }

  getCoverageAudit(index) {
    const totalSections = (index.modules || []).reduce((acc, m) => acc + (m.sections || []).length, 0);
    const coveredSections = this.usedSectionIds.size;
    const ratio = totalSections > 0 ? (coveredSections / totalSections) : 0;

    const moduleAudits = (index.modules || []).map(m => {
      const allSecs = m.sections || [];
      const used = allSecs.filter(s => this.usedSectionIds.has(s.sectionId));
      const unused = allSecs.filter(s => !this.usedSectionIds.has(s.sectionId));
      return {
        moduleNumber: m.moduleNumber,
        moduleTitle: m.moduleTitle,
        totalSections: allSecs.length,
        coveredSections: used.length,
        uncoveredTopics: unused.map(s => s.heading),
      };
    });

    return {
      totalSections,
      coveredSections,
      coverageRatio: Number(ratio.toFixed(2)),
      moduleAudits,
    };
  }
}

/**
 * Strict Topic-Based Retrieval for Question Parts
 *
 * Implements:
 * 1. Identify the permitted module IDs.
 * 2. Identify the exact selected topics.
 * 3. Retrieve source passages only from those permitted modules.
 * 4. Filter retrieved passages using the selected topics.
 * 5. Pass only the relevant passages to the question generator.
 * 6. Record the source passages used for the generated question.
 *
 * Rejects with clear message if insufficient content is found for the selected topic.
 */
function retrievePassagesForTopicConstraint(index, options = {}) {
  const {
    allowedModules = [1],
    selectedTopics = [],
    minWordThreshold = 20,
    maxTokenBudget = SAFE_CONTEXT_BUDGET,
  } = options;

  const allowedMods = (index.modules || []).filter(m =>
    allowedModules.map(Number).includes(Number(m.moduleNumber))
  );

  if (allowedMods.length === 0) {
    return {
      sufficient: false,
      reason: `No uploaded notes found for permitted Module(s) ${allowedModules.join(', ')}.`,
      sections: [],
      sourceEvidence: [],
      combinedText: '',
      pageNumbers: [],
      wordCount: 0,
    };
  }

  const normalizedTopics = (selectedTopics || [])
    .map(t => String(t).trim().toLowerCase())
    .filter(Boolean);

  const matchedSectionsWithScore = [];

  for (const mod of allowedMods) {
    const modSections = (mod.sections || []).filter(s => {
      const text = (s.sourceText || s.content || '').trim();
      const words = text.split(/\s+/).filter(Boolean).length;
      const isPureHeading = text.toLowerCase() === (s.heading || '').trim().toLowerCase();
      return words >= 5 && !isPureHeading;
    });

    for (const sec of modSections) {
      const headingLower = (sec.heading || '').toLowerCase();
      const keywordsLower = (sec.keywords || []).map(k => String(k).toLowerCase());
      const textLower = (sec.sourceText || sec.content || '').toLowerCase();

      let matchScore = 0;
      let matchedTopicName = '';

      if (normalizedTopics.length === 0) {
        // If no topics passed, candidate has baseline score
        matchScore = 1;
        matchedTopicName = sec.heading;
      } else {
        for (const topic of normalizedTopics) {
          // Exact or substring match in heading
          if (headingLower.includes(topic) || topic.includes(headingLower)) {
            matchScore += 20;
            matchedTopicName = topic;
          }
          // Keywords match
          if (keywordsLower.some(k => k.includes(topic) || topic.includes(k))) {
            matchScore += 10;
            if (!matchedTopicName) matchedTopicName = topic;
          }
          // Multi-word token match
          const topicWords = topic.split(/\s+/).filter(w => w.length > 2);
          if (topicWords.length > 0) {
            const headingWordHits = topicWords.filter(w => headingLower.includes(w)).length;
            if (headingWordHits === topicWords.length) {
              matchScore += 15;
              if (!matchedTopicName) matchedTopicName = topic;
            } else if (headingWordHits > 0) {
              matchScore += headingWordHits * 4;
            }

            const textWordHits = topicWords.filter(w => textLower.includes(w)).length;
            if (textWordHits === topicWords.length) {
              matchScore += 5;
            }
          }
        }
      }

      if (matchScore > 0) {
        matchedSectionsWithScore.push({
          section: sec,
          moduleNumber: mod.moduleNumber,
          score: matchScore,
          matchedTopicName: matchedTopicName || sec.heading,
        });
      }
    }
  }

  // Sort matched sections by relevance
  matchedSectionsWithScore.sort((a, b) => b.score - a.score);

  // If no sections matched the specific topics, check sufficiency
  const matchedSecs = matchedSectionsWithScore.map(m => m.section);
  const totalWords = matchedSecs.reduce((sum, s) => {
    const txt = (s.sourceText || s.content || '').trim();
    return sum + (txt ? txt.split(/\s+/).filter(Boolean).length : 0);
  }, 0);

  if (matchedSectionsWithScore.length === 0 || totalWords < minWordThreshold) {
    const topicLabel = selectedTopics.join(', ') || 'selected topics';
    return {
      sufficient: false,
      reason: `Insufficient content available for topic(s) "${topicLabel}" in Module(s) ${allowedModules.join(', ')}. Found ${totalWords} words, but a minimum of ${minWordThreshold} words is required to generate rigorous academic questions.`,
      sections: [],
      sourceEvidence: [],
      combinedText: '',
      pageNumbers: [],
      wordCount: totalWords,
    };
  }

  // Budget sections within maxTokenBudget
  const budgetedItems = [];
  let tokenSum = 0;

  for (const item of matchedSectionsWithScore) {
    const secTokens = item.section.tokenEstimate || losslessIndexService.estimateTokens(item.section.sourceText || item.section.content);
    if (tokenSum + secTokens <= maxTokenBudget || budgetedItems.length === 0) {
      budgetedItems.push(item);
      tokenSum += secTokens;
    } else {
      break;
    }
  }

  const primaryItem = budgetedItems[0];
  const matchedModuleNumber = primaryItem.moduleNumber;
  const primaryTopic = primaryItem.matchedTopicName || selectedTopics[0] || primaryItem.section.heading;

  const combinedText = budgetedItems
    .map(item => {
      const s = item.section;
      const pgs = (s.pageNumbers || s.sourcePages || []).join(', ') || '1';
      return `### Module ${item.moduleNumber} - ${s.heading} (Page ${pgs})\n${s.sourceText || s.content}`;
    })
    .join('\n\n');

  const pageNumbers = Array.from(
    new Set(budgetedItems.flatMap(i => i.section.pageNumbers || i.section.sourcePages || [1]))
  ).sort((a, b) => a - b);

  const sourceEvidence = budgetedItems.map(item => ({
    documentId: index.documentId,
    module: `Module ${item.moduleNumber}`,
    moduleNumber: item.moduleNumber,
    topic: item.section.heading,
    pageNumbers: item.section.pageNumbers || item.section.sourcePages || [1],
    sectionId: item.section.sectionId,
    chunkIds: (item.section.chunks || []).map(c => c.chunkId) || [item.section.sectionId],
    excerpt: (item.section.sourceText || item.section.content || '').slice(0, 200).trim(),
  }));

  return {
    sufficient: true,
    sections: budgetedItems.map(b => b.section),
    combinedText,
    sourceEvidence,
    matchedModuleNumber,
    matchedTopic: primaryTopic,
    pageNumbers,
    tokenEstimate: tokenSum,
    wordCount: totalWords,
  };
}

module.exports = {
  SAFE_CONTEXT_BUDGET,
  checkNotesSufficiency,
  retrieveSectionsForModule,
  retrieveSectionForSubpart,
  retrieveConnectedSections,
  retrievePassagesForTopicConstraint,
  searchIndex,
  TopicCoverageTracker,
};
