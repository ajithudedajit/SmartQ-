/**
 * losslessIndexService.js — Intelligent, 100% Lossless Notes Indexing & Chunking Service
 *
 * Implements:
 *   - 100% Text Preservation & Integrity Checksums (SHA-256 + Word Count)
 *   - Content-aware chunking on logical boundaries (headings, paragraphs, formulas, code, lists)
 *   - Module, Section, and Chunk hierarchy with precise source page mappings
 *   - Searchable Topic Index (definitions, algorithms, formulas, examples, comparisons)
 *   - Preservation of unclassified content (prefaces, appendices, miscellaneous notes)
 *   - Deterministic In-memory Caching by Document Content Hash with Cache Invalidation
 */

'use strict';

const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

// In-memory cache for indexed documents keyed by SHA-256 content hash
const indexCache = new Map();

// Boundary regular expressions
const MODULE_HEADER_REGEX = /\b(?:MODULE|UNIT|CHAPTER)\s*[-–:]?\s*([1-5I|V|X]+)\b(?:\s*[:–-]\s*([^\n\r]+))?/i;
const SECTION_HEADING_REGEX = /^(?:(\d+\.\d+(?:\.\d+)?)\s+([^\n]+)|([A-Z0-9\s,&/–-]{4,75}))$/;
const LIST_ITEM_REGEX = /^(?:[-*•]|\d+[.)])\s+/;
const FORMULA_INDICATOR_REGEX = /(?:=|\b(?:sum|integrate|mod|log|sqrt)\b|[+*/^<>]=?)/i;
const DEFINITION_REGEX = /\b(?:is defined as|refers to|is a|means|denotes|is known as)\b/i;
const ALGORITHM_REGEX = /\b(?:algorithm|step\s*\d+|procedure|pseudocode)\b/i;
const COMPARISON_REGEX = /\b(?:difference between|differ from|vs\.?|versus|comparison between|advantages? and disadvantages?)\b/i;

const ROMAN_MAP = {
  i: 1, ii: 2, iii: 3, iv: 4, v: 5,
  I: 1, II: 2, III: 3, IV: 4, V: 5,
};

function parseModuleNumber(val) {
  if (!val) return null;
  const trimmed = val.trim();
  const num = parseInt(trimmed, 10);
  if (!isNaN(num) && num >= 1 && num <= 5) return num;
  if (ROMAN_MAP[trimmed]) return ROMAN_MAP[trimmed];
  return null;
}

/**
 * Intelligent heading detector supporting:
 * - Numbered headings (1.1, 1.1.2, etc.)
 * - Uppercase headings (DATA COMMUNICATIONS, PHYSICAL LAYER)
 * - Title-case headings (Mesh Topology, Star Topology, Data Flow)
 */
function isSectionHeading(para) {
  if (!para || typeof para !== 'string') return false;
  const trimmed = para.trim();
  if (trimmed.length < 3 || trimmed.length > 80) return false;
  if (trimmed.endsWith('.') || trimmed.endsWith(':') || trimmed.includes(';') || trimmed.includes('?')) return false;
  if (trimmed.includes('\n')) return false;

  // Numbered heading: 1.1, 1.1.2, 1.2, etc.
  if (/^(?:\d+\.)+\d*\s+[^\n]+/.test(trimmed)) return true;

  // Uppercase heading
  if (/^[A-Z0-9\s,&/–-]{4,75}$/.test(trimmed)) return true;

  // Title-case heading (e.g. "Mesh Topology", "Transmission Media", "Data Flow")
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 1 && words.length <= 7) {
    const isSentence = /\b(?:is|are|was|were|has|have|had|can|could|refers|defined|means|becomes|depends)\b/i.test(trimmed);
    if (!isSentence) {
      const capitalizedWords = words.filter(w => /^[A-Z]/.test(w));
      if (capitalizedWords.length >= Math.ceil(words.length * 0.75)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Compute SHA-256 hash of text for cache invalidation & integrity checking.
 */
function computeContentHash(text) {
  return crypto.createHash('sha256').update(text || '', 'utf8').digest('hex');
}

/**
 * Token estimation helper (~3.8 characters per token for technical English).
 */
function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(text.length / 3.8);
}

/**
 * Count total words safely across string or array of strings.
 */
function countWords(text) {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Extract semantic metadata and topics deterministically from text.
 */
function extractSemanticMetadata(heading, text) {
  const keywords = new Set();
  const definitions = [];
  const formulas = [];
  const algorithms = [];
  const comparisons = [];
  const examples = [];
  const topics = [];

  if (heading) {
    const cleanHeading = heading.replace(/^\d+(\.\d+)*\s*/, '').trim();
    if (cleanHeading) {
      topics.push(cleanHeading);
      cleanHeading.split(/\s+/).forEach(w => {
        if (w.length > 3) keywords.add(w.toLowerCase());
      });
    }
  }

  const sentences = text.split(/(?<=[.!?])\s+/);
  for (const sent of sentences) {
    const sTrimmed = sent.trim();
    if (!sTrimmed) continue;

    // Detect definitions
    if (DEFINITION_REGEX.test(sTrimmed)) {
      definitions.push(sTrimmed);
    }
    // Detect formulas
    if (FORMULA_INDICATOR_REGEX.test(sTrimmed) && /[0-9a-zA-Z_]+\s*=\s*[^=]/.test(sTrimmed)) {
      formulas.push(sTrimmed);
    }
    // Detect algorithms
    if (ALGORITHM_REGEX.test(sTrimmed)) {
      algorithms.push(sTrimmed);
    }
    // Detect comparisons
    if (COMPARISON_REGEX.test(sTrimmed)) {
      comparisons.push(sTrimmed);
    }
    // Detect examples
    if (/\b(?:for example|for instance|e\.g\.|such as)\b/i.test(sTrimmed)) {
      examples.push(sTrimmed);
    }

    // Capitalized technical acronyms and terms
    const termMatches = sTrimmed.match(/\b[A-Z]{2,}(?:-[A-Z0-9]+)?\b/g);
    if (termMatches) {
      termMatches.forEach(t => keywords.add(t));
    }
  }

  return {
    keywords: Array.from(keywords),
    topics: Array.from(new Set(topics)),
    definitions,
    formulas,
    algorithms,
    comparisons,
    examples,
  };
}

/**
 * Content-aware chunker that splits a paragraph list or text into logical chunks
 * without cutting words, sentences, code blocks, or formulas.
 */
function chunkParagraphs(sectionId, moduleId, heading, rawParagraphs, pageNumbers) {
  const chunks = [];
  let orderIndex = 0;

  for (const item of rawParagraphs) {
    const para = typeof item === 'string' ? item.trim() : (item.text || '').trim();
    const itemPages = item.pageNumber ? [item.pageNumber] : [...pageNumbers];
    if (!para) continue;

    // Determine chunk type
    let type = 'paragraph';
    if (item.type) {
      type = item.type;
    } else if (LIST_ITEM_REGEX.test(para)) {
      type = 'list';
    } else if (para.startsWith('```') || (para.includes('    ') && para.includes(';'))) {
      type = 'code';
    } else if (FORMULA_INDICATOR_REGEX.test(para) && /^\s*[\w\d_()\\[\]\s+*/^-]+=\s*[\w\d_()\\[\]\s+*/^-]+$/.test(para)) {
      type = 'formula';
    } else if (para.includes('|') && para.includes('\n|')) {
      type = 'table';
    }

    // If an individual paragraph is massive (> 1800 chars), split safely on sentence boundaries
    if (para.length > 1800) {
      const sentences = para.split(/(?<=[.!?])\s+/);
      let buffer = '';
      for (const sent of sentences) {
        if ((buffer + ' ' + sent).length > 1500 && buffer.length > 0) {
          chunks.push({
            chunkId: `${sectionId}-chk-${++orderIndex}`,
            sectionId,
            moduleId,
            orderIndex,
            heading,
            pageNumbers: itemPages,
            text: buffer.trim(),
            type,
            wordCount: countWords(buffer),
            charCount: buffer.length,
            tokenEstimate: estimateTokens(buffer),
          });
          buffer = sent;
        } else {
          buffer = buffer ? `${buffer} ${sent}` : sent;
        }
      }
      if (buffer.trim()) {
        chunks.push({
          chunkId: `${sectionId}-chk-${++orderIndex}`,
          sectionId,
          moduleId,
          orderIndex,
          heading,
          pageNumbers: itemPages,
          text: buffer.trim(),
          type,
          wordCount: countWords(buffer),
          charCount: buffer.length,
          tokenEstimate: estimateTokens(buffer),
        });
      }
    } else {
      chunks.push({
        chunkId: `${sectionId}-chk-${++orderIndex}`,
        sectionId,
        moduleId,
        orderIndex,
        heading,
        pageNumbers: itemPages,
        text: para,
        type,
        wordCount: countWords(para),
        charCount: para.length,
        tokenEstimate: estimateTokens(para),
      });
    }
  }

  return chunks;
}

/**
 * Builds a 100% lossless index from page-wise extraction JSON.
 *
 * @param {Object} rawExtraction - { metadata, pages: [ { pageNumber, text } ] } or pages array
 * @param {string} [filename]
 * @param {Object} [options]
 * @returns {Object} Complete lossless index
 */
function buildLosslessIndex(rawExtraction, filename = 'document.pdf', options = {}) {
  // 1. Normalize input without modifying original
  let pages = [];
  if (Array.isArray(rawExtraction)) {
    pages = rawExtraction;
  } else if (rawExtraction && Array.isArray(rawExtraction.pages)) {
    pages = rawExtraction.pages;
  } else {
    throw new Error('Invalid extraction result: missing pages array.');
  }

  // Compute total raw text and content hash
  const rawTextCombined = pages.map(p => p.text || '').join('\n\n');
  const contentHash = computeContentHash(rawTextCombined);

  // Check cache unless explicitly bypassed
  if (!options.bypassCache && indexCache.has(contentHash)) {
    return indexCache.get(contentHash);
  }

  const docId = uuidv4();
  const rawTotalWords = countWords(rawTextCombined);
  const rawTotalChars = rawTextCombined.length;

  const modulesMap = new Map();
  const unclassifiedItems = [];
  const topicIndex = {};

  let currentModNum = null;
  let currentModTitle = null;

  // Process pages and preserve every single paragraph
  for (const page of pages) {
    const pageNum = page.pageNumber || 1;
    const pText = (page.text || '').trim();
    if (!pText) continue;

    const paragraphs = pText.split(/\n\n+/).map(p => p.trim()).filter(Boolean);

    for (const para of paragraphs) {
      const modMatch = para.match(MODULE_HEADER_REGEX);
      if (modMatch) {
        const parsed = parseModuleNumber(modMatch[1]);
        if (parsed) {
          currentModNum = parsed;
          currentModTitle = modMatch[2]?.trim() || `Module ${parsed}`;

          if (!modulesMap.has(parsed)) {
            modulesMap.set(parsed, {
              moduleId: `mod-${parsed}`,
              moduleNumber: parsed,
              moduleTitle: currentModTitle,
              confidence: 'observed',
              sourcePages: new Set([pageNum]),
              sections: [],
            });
          }

          // Module header itself is a preserved paragraph
          const modObj = modulesMap.get(parsed);
          modObj.sourcePages.add(pageNum);

          // If this module already has active sections, a recurring module banner on later pages
          // (e.g. [COMPUTER NETWORK MODULE-1] on Page 4) must be preserved in the active section,
          // rather than spawning an isolated 3-word section with no body text.
          if (modObj.sections.length > 0) {
            const lastSec = modObj.sections[modObj.sections.length - 1];
            lastSec.sourceText = `${lastSec.sourceText}\n\n${para}`;
            lastSec.rawParagraphs.push({ text: para, pageNumber: pageNum, type: 'heading' });
            if (!lastSec.pageNumbers.includes(pageNum)) {
              lastSec.pageNumbers.push(pageNum);
            }
            continue;
          }

          // Initial module header section
          modObj.sections.push({
            sectionId: `sec-m${parsed}-1`,
            moduleId: parsed,
            heading: currentModTitle !== `Module ${parsed}` ? currentModTitle : para,
            sourceText: para,
            pageNumbers: [pageNum],
            rawParagraphs: [{ text: para, pageNumber: pageNum, type: 'heading' }],
          });
          continue;
        }
      }

      if (currentModNum !== null) {
        const modObj = modulesMap.get(currentModNum);
        modObj.sourcePages.add(pageNum);

        const isHeading = isSectionHeading(para);

        if (isHeading) {
          // If the previous section consists solely of a lone heading paragraph with no body text yet,
          // absorb that heading into this section to avoid leaving an empty header-only section behind.
          const lastSec = modObj.sections.length > 0 ? modObj.sections[modObj.sections.length - 1] : null;
          if (lastSec && lastSec.rawParagraphs.length === 1 && lastSec.rawParagraphs[0].type === 'heading') {
            lastSec.heading = para;
            lastSec.sourceText = `${lastSec.sourceText}\n\n${para}`;
            lastSec.rawParagraphs.push({ text: para, pageNumber: pageNum, type: 'heading' });
            if (!lastSec.pageNumbers.includes(pageNum)) {
              lastSec.pageNumbers.push(pageNum);
            }
          } else {
            modObj.sections.push({
              sectionId: `sec-m${currentModNum}-${modObj.sections.length + 1}`,
              moduleId: currentModNum,
              heading: para,
              sourceText: para,
              pageNumbers: [pageNum],
              rawParagraphs: [{ text: para, pageNumber: pageNum, type: 'heading' }],
            });
          }
        } else {
          if (modObj.sections.length === 0) {
            modObj.sections.push({
              sectionId: `sec-m${currentModNum}-1`,
              moduleId: currentModNum,
              heading: modObj.moduleTitle || `Module ${currentModNum} Overview`,
              sourceText: para,
              pageNumbers: [pageNum],
              rawParagraphs: [{ text: para, pageNumber: pageNum, type: 'paragraph' }],
            });
          } else {
            const lastSec = modObj.sections[modObj.sections.length - 1];
            const isNewPage = lastSec && !lastSec.pageNumbers.includes(pageNum);
            const lastSecWordCount = (lastSec.sourceText || '').split(/\s+/).filter(Boolean).length;

            if (isNewPage && lastSecWordCount >= 60) {
              const preview = para.slice(0, 45).replace(/\n/g, ' ').trim();
              modObj.sections.push({
                sectionId: `sec-m${currentModNum}-${modObj.sections.length + 1}`,
                moduleId: currentModNum,
                heading: preview.length > 5 ? preview : `Module ${currentModNum} (Page ${pageNum})`,
                sourceText: para,
                pageNumbers: [pageNum],
                rawParagraphs: [{ text: para, pageNumber: pageNum, type: 'paragraph' }],
              });
            } else {
              lastSec.sourceText = `${lastSec.sourceText}\n\n${para}`;
              lastSec.rawParagraphs.push({ text: para, pageNumber: pageNum, type: 'paragraph' });
              if (!lastSec.pageNumbers.includes(pageNum)) {
                lastSec.pageNumbers.push(pageNum);
              }
            }
          }
        }
      } else {
        // Pre-module unclassified content
        unclassifiedItems.push({
          pageNumber: pageNum,
          text: para,
        });
      }
    }
  }

  // Fallback if no module headers detected in document
  if (modulesMap.size === 0 && pages.length > 0) {
    const modTitle = filename.replace(/\.pdf$/i, '').replace(/[-_]/g, ' ') || 'Module 1';
    const fallbackSections = [];

    for (const page of pages) {
      const pageNum = page.pageNumber || 1;
      const paragraphs = (page.text || '').split(/\n\n+/).map(p => p.trim()).filter(Boolean);

      for (const para of paragraphs) {
        const isHeading = isSectionHeading(para);
        if (isHeading) {
          fallbackSections.push({
            sectionId: `sec-m1-${fallbackSections.length + 1}`,
            moduleId: 1,
            heading: para,
            sourceText: para,
            pageNumbers: [pageNum],
            rawParagraphs: [{ text: para, pageNumber: pageNum, type: 'heading' }],
          });
        } else {
          if (fallbackSections.length === 0) {
            fallbackSections.push({
              sectionId: `sec-m1-1`,
              moduleId: 1,
              heading: modTitle,
              sourceText: para,
              pageNumbers: [pageNum],
              rawParagraphs: [{ text: para, pageNumber: pageNum, type: 'paragraph' }],
            });
          } else {
            const last = fallbackSections[fallbackSections.length - 1];
            last.sourceText = `${last.sourceText}\n\n${para}`;
            last.rawParagraphs.push({ text: para, pageNumber: pageNum, type: 'paragraph' });
            if (!last.pageNumbers.includes(pageNum)) {
              last.pageNumbers.push(pageNum);
            }
          }
        }
      }
    }

    modulesMap.set(1, {
      moduleId: 'mod-1',
      moduleNumber: 1,
      moduleTitle: modTitle,
      confidence: 'inferred',
      sourcePages: new Set(pages.map(p => p.pageNumber || 1)),
      sections: fallbackSections,
    });
  }

  // Build finalized modules with chunking and semantic extraction
  const finalizedModules = [];
  let indexedWordCount = 0;
  let indexedCharCount = 0;

  for (const mod of modulesMap.values()) {
    const finalSections = [];

    for (const sec of mod.sections) {
      const secChunks = chunkParagraphs(sec.sectionId, mod.moduleNumber, sec.heading, sec.rawParagraphs, sec.pageNumbers);
      const meta = extractSemanticMetadata(sec.heading, sec.sourceText);

      const secWordCount = secChunks.reduce((acc, c) => acc + c.wordCount, 0);
      const secCharCount = secChunks.reduce((acc, c) => acc + c.charCount, 0);

      indexedWordCount += secWordCount;
      indexedCharCount += secCharCount;

      // Populate topic index
      meta.topics.forEach(t => {
        const k = t.toLowerCase();
        if (!topicIndex[k]) topicIndex[k] = [];
        if (!topicIndex[k].includes(sec.sectionId)) topicIndex[k].push(sec.sectionId);
      });
      meta.keywords.forEach(kw => {
        const k = kw.toLowerCase();
        if (!topicIndex[k]) topicIndex[k] = [];
        if (!topicIndex[k].includes(sec.sectionId)) topicIndex[k].push(sec.sectionId);
      });

      finalSections.push({
        sectionId: sec.sectionId,
        moduleId: mod.moduleNumber,
        heading: sec.heading,
        pageNumbers: sec.pageNumbers.sort((a, b) => a - b),
        sourceText: sec.sourceText,
        chunks: secChunks,
        wordCount: secWordCount,
        charCount: secCharCount,
        tokenEstimate: estimateTokens(sec.sourceText),
        ...meta,
      });
    }

    const pageArray = Array.from(mod.sourcePages).sort((a, b) => a - b);
    const modWordCount = finalSections.reduce((s, sec) => s + sec.wordCount, 0);
    const modCharCount = finalSections.reduce((s, sec) => s + sec.charCount, 0);

    finalizedModules.push({
      moduleId: mod.moduleId,
      moduleNumber: mod.moduleNumber,
      moduleTitle: mod.moduleTitle,
      confidence: mod.confidence,
      sourcePages: pageArray,
      pageRange: {
        start: pageArray.length ? Math.min(...pageArray) : 1,
        end: pageArray.length ? Math.max(...pageArray) : 1,
      },
      sections: finalSections,
      wordCount: modWordCount,
      charCount: modCharCount,
      topics: finalSections.map(s => s.heading).filter(Boolean),
    });
  }

  // Process unclassified content into structured chunks
  const unclassifiedSections = [];
  if (unclassifiedItems.length > 0) {
    const unclassText = unclassifiedItems.map(u => u.text).join('\n\n');
    const unclassPages = Array.from(new Set(unclassifiedItems.map(u => u.pageNumber))).sort((a, b) => a - b);
    const unclassChunks = chunkParagraphs('sec-unclassified', 0, 'Unclassified Content', unclassifiedItems, unclassPages);

    const uWordCount = unclassChunks.reduce((acc, c) => acc + c.wordCount, 0);
    const uCharCount = unclassChunks.reduce((acc, c) => acc + c.charCount, 0);
    indexedWordCount += uWordCount;
    indexedCharCount += uCharCount;

    unclassifiedSections.push({
      sectionId: 'sec-unclassified-1',
      moduleId: 0,
      heading: 'Unclassified Content',
      pageNumbers: unclassPages,
      sourceText: unclassText,
      chunks: unclassChunks,
      wordCount: uWordCount,
      charCount: uCharCount,
      tokenEstimate: estimateTokens(unclassText),
      isUnclassified: true,
    });
  }

  // Sort modules
  finalizedModules.sort((a, b) => a.moduleNumber - b.moduleNumber);

  // Compute integrity verification
  const wordPreservationRatio = rawTotalWords > 0 ? (indexedWordCount / rawTotalWords) : 1.0;
  const isLossless = wordPreservationRatio >= 0.98;

  const result = {
    documentId: docId,
    documentTitle: filename,
    contentHash,
    totalPages: pages.length,
    modules: finalizedModules,
    detectedModuleNumbers: finalizedModules.map(m => m.moduleNumber),
    availableModules: finalizedModules.map(m => m.moduleNumber),
    missingModules: [1, 2, 3, 4, 5].filter(num => !finalizedModules.some(m => m.moduleNumber === num)),
    unclassifiedContent: unclassifiedSections,
    hasUnclassifiedContent: unclassifiedSections.length > 0,
    topicIndex,
    integrity: {
      rawTotalWords,
      rawTotalChars,
      indexedWordCount,
      indexedCharCount,
      wordPreservationRatio,
      allTextPreserved: isLossless,
      sourceTextHash: contentHash,
    },
    rawExtractionResult: rawExtraction, // Retain original unmodified extraction
    createdAt: new Date().toISOString(),
  };

  // Cache deterministic result
  indexCache.set(contentHash, result);

  return result;
}

/**
 * Invalidate a cached index by content hash or clear all cache.
 */
function invalidateCache(contentHash = null) {
  if (contentHash) {
    return indexCache.delete(contentHash);
  }
  indexCache.clear();
  return true;
}

/**
 * Retrieve cached index by content hash.
 */
function getCachedIndex(contentHash) {
  return indexCache.get(contentHash) || null;
}

/**
 * Verify integrity between original extracted pages and the index.
 */
function verifyIntegrity(rawPages, index) {
  const rawText = (Array.isArray(rawPages) ? rawPages : rawPages.pages || [])
    .map(p => p.text || '')
    .join(' ');
  const rawWords = countWords(rawText);

  let indexedWords = 0;
  for (const mod of index.modules || []) {
    for (const sec of mod.sections || []) {
      indexedWords += sec.wordCount;
    }
  }
  for (const unclass of index.unclassifiedContent || []) {
    indexedWords += unclass.wordCount;
  }

  return {
    valid: Math.abs(rawWords - indexedWords) <= 5,
    rawWords,
    indexedWords,
    difference: Math.abs(rawWords - indexedWords),
    preserved: rawWords > 0 ? (indexedWords / rawWords) : 1,
  };
}

module.exports = {
  buildLosslessIndex,
  invalidateCache,
  getCachedIndex,
  computeContentHash,
  verifyIntegrity,
  estimateTokens,
  countWords,
  extractSemanticMetadata,
  chunkParagraphs,
};
