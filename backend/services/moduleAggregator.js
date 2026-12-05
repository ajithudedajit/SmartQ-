/**
 * moduleAggregator.js — Page-wise JSON to Module-wise Notes Aggregation Service
 *
 * Converts page-by-page extracted PDF JSON into logical, module-grouped notes.
 * Preserves paragraphs, section headings, subheadings, lists, and source page tracking.
 * Prevents splitting single modules across page boundaries.
 */

'use strict';

const { randomUUID: uuidv4 } = require('crypto');

// Roman numerals mapping
const ROMAN_MAP = {
  i: 1, ii: 2, iii: 3, iv: 4, v: 5,
  I: 1, II: 2, III: 3, IV: 4, V: 5,
};

// Regex to detect module boundaries
const MODULE_HEADER_REGEX = /\b(?:MODULE|UNIT|CHAPTER)\s*[-–:]?\s*([1-5I|V|X]+)\b(?:\s*[:–-]\s*([^\n\r]+))?/i;

// Regex to detect section headings (e.g., "1.1 DATA COMMUNICATIONS", "Syllabus", "MEANING OF RESEARCH")
const SECTION_HEADING_REGEX = /^(?:(\d+\.\d+(?:\.\d+)?)\s+([^\n]+)|([A-Z0-9\s,&/–-]{4,60}))$/;

/**
 * Parse roman or arabic module identifier to number (1..5).
 */
function parseModuleNumber(val) {
  if (!val) return null;
  const trimmed = val.trim();
  const num = parseInt(trimmed, 10);
  if (!isNaN(num) && num >= 1 && num <= 5) return num;
  if (ROMAN_MAP[trimmed]) return ROMAN_MAP[trimmed];
  return null;
}

/**
 * Detect repeated running headers and footers across pages.
 * Any line appearing at the top or bottom of >= 2 pages is marked as repeated noise.
 */
function detectRepeatedPageHeadersAndFooters(pages = []) {
  const lineCounts = new Map();
  const totalPages = pages.length;

  for (const page of pages) {
    const rawLines = (page.text || '')
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.length >= 3 && l.length <= 120);

    if (rawLines.length === 0) continue;

    const candidates = [
      ...rawLines.slice(0, 3),
      ...rawLines.slice(-2),
    ];
    const seenOnPage = new Set();
    for (const line of candidates) {
      const norm = line.toLowerCase().replace(/[\(\)\[\]\{\}\s_-]+/g, ' ').trim();
      if (norm && !seenOnPage.has(norm)) {
        seenOnPage.add(norm);
        lineCounts.set(norm, (lineCounts.get(norm) || 0) + 1);
      }
    }
  }

  const repeated = new Set();
  const threshold = totalPages <= 3 ? 2 : Math.max(2, Math.floor(totalPages * 0.25));

  for (const [norm, count] of lineCounts.entries()) {
    if (count >= threshold) {
      repeated.add(norm);
    }
  }
  return repeated;
}

function isSectionHeading(para, repeatedHeaders = new Set(), subjectName = '') {
  if (!para || typeof para !== 'string') return false;
  const trimmed = para.trim();
  if (trimmed.length < 3 || trimmed.length > 80) return false;
  if (trimmed.endsWith('.') || trimmed.endsWith(':') || trimmed.includes(';') || trimmed.includes('?')) return false;
  if (trimmed.includes('\n')) return false;

  const norm = trimmed.toLowerCase().replace(/[\(\)\[\]\{\}\s_-]+/g, ' ').trim();
  if (repeatedHeaders && repeatedHeaders.has(norm)) return false;

  // Reject parenthetical or bracketed strings like "(computer network module 1)" or "[notes]"
  if (/^[\(\[\{].*[\)\]\}]$/.test(trimmed)) return false;

  // Reject document/syllabus header/footer lines and module mentions
  if (/\b(?:module|unit|chapter)\s*[-–:]?\s*[1-5IVX]+\b/i.test(trimmed)) return false;
  if (/^(?:vtu|syllabus|lecture\s*notes|notes|department|dept\.?)\b/i.test(trimmed)) return false;
  if (/^page\s*\d+\s*(?:of\s*\d+)?$/i.test(trimmed)) return false;

  // Reject subject name if it matches or is contained in heading
  if (subjectName) {
    const normSub = subjectName.toLowerCase().replace(/[\(\)\[\]\{\}\s_-]+/g, ' ').trim();
    if (norm === normSub || (norm.includes(normSub) && trimmed.length < 40)) return false;
  }

  // Numbered heading: 1.1, 1.1.2, 1.2, etc.
  if (/^(?:\d+\.)+\d*\s+[^\n]+/.test(trimmed)) {
    if (subjectName && norm.includes(subjectName.toLowerCase())) return false;
    return true;
  }

  // Uppercase heading
  if (/^[A-Z0-9\s,&/–-]{4,75}$/.test(trimmed)) {
    // Avoid pure subject name headings
    if (/^(?:computer\s*networks?|database\s*management\s*systems?|operating\s*systems?)$/i.test(trimmed)) return false;
    return true;
  }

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
 * Infer module number from filename or text content using keyword indicators.
 */
function inferModuleFromMetadata(filename = '', fullText = '') {
  // Check filename e.g. "CN Module 1.pdf" or "module-3"
  const mMatch = filename.match(/module[-_\s]*([1-5])/i);
  if (mMatch) {
    return parseInt(mMatch[1], 10);
  }

  // Check top text indicators
  const sample = fullText.slice(0, 3000);
  const textMatch = sample.match(/module\s*[-–:]?\s*([1-5])/i);
  if (textMatch) {
    return parseInt(textMatch[1], 10);
  }

  // Keyword-based heuristic for Computer Networks (BCS502)
  if (sample.includes('TCP/IP') || sample.includes('transmission media') || sample.includes('topology') || sample.includes('switching')) {
    return 1;
  }
  if (sample.includes('CRC') || sample.includes('data link') || sample.includes('framing') || sample.includes('CSMA')) {
    return 2;
  }
  if (sample.includes('routing') || sample.includes('IPv4') || sample.includes('IPv6') || sample.includes('Dijkstra')) {
    return 3;
  }
  if (sample.includes('transport') || sample.includes('UDP') || sample.includes('congestion') || sample.includes('Go-Back-N')) {
    return 4;
  }
  if (sample.includes('HTTP') || sample.includes('DNS') || sample.includes('SMTP') || sample.includes('application layer')) {
    return 5;
  }

  return 1; // Default fallback to Module 1 with inferred flag
}

/**
 * Automatically detect subject title and course code from filename and page text.
 */
function detectSubjectMetadata(filename = '', pages = []) {
  const sample = (filename + ' ' + (pages.slice(0, 5).map(p => p.text || '').join(' '))).slice(0, 10000);

  let detectedSubjectCode = 'BCS502';
  let detectedSubjectName = 'Computer Networks';

  // Check common engineering subjects
  if (/\b(computer\s*networks?|networking|tcp\/?ip|data\s*comm|osi\s*model|cn)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS502';
    detectedSubjectName = 'Computer Networks';
  } else if (/\b(database|dbms|sql|relational\s*model|rdbms|er\s*model)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS501';
    detectedSubjectName = 'Database Management Systems';
  } else if (/\b(operating\s*systems?|semaphore|deadlock|process\s*scheduling|linux|unix|os)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS401';
    detectedSubjectName = 'Operating Systems';
  } else if (/\b(theory\s*of\s*computation|automata|turing\s*machine|cfg|flta|toc)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS503';
    detectedSubjectName = 'Theory of Computation';
  } else if (/\b(artificial\s*intelligence|machine\s*learning|neural\s*network|aiml|ai)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS504';
    detectedSubjectName = 'Artificial Intelligence & Machine Learning';
  } else if (/\b(software\s*engineering|agile|scrum|sdlc)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS403';
    detectedSubjectName = 'Software Engineering';
  } else if (/\b(data\s*structures|linked\s*list|binary\s*tree|stack|queue|dsa)\b/i.test(sample)) {
    detectedSubjectCode = 'BCS301';
    detectedSubjectName = 'Data Structures & Applications';
  }

  // Look for exact VTU course code e.g. BCS502, 21CS52, 18CS52
  const codeMatch = sample.match(/\b([12]\d[A-Z]{2,4}\d{2,3}[A-Z]?|BCS\d{3}|BME\d{3}|BEC\d{3})\b/i);
  if (codeMatch) {
    detectedSubjectCode = codeMatch[1].toUpperCase();
  }

  return { detectedSubjectCode, detectedSubjectName };
}

/**
 * Aggregate page-wise extraction JSON into logical module-wise notes.
 *
 * @param {Object} extractionResult - { metadata, pages: [{ pageNumber, text, ... }] }
 * @param {string} [filename]
 * @param {Object} [options] - e.g. { targetModule: number, moduleTitle: string }
 * @returns {Object} Normalized module-wise document
 */
function aggregatePagesToModules(extractionResult, filename = 'document.pdf', options = {}) {
  let pages = [];
  if (Array.isArray(extractionResult)) {
    pages = extractionResult;
  } else if (extractionResult && Array.isArray(extractionResult.pages)) {
    pages = extractionResult.pages;
  } else {
    throw new Error('Invalid extraction result: missing pages array.');
  }
  const docId = uuidv4();
  const forcedModuleNum = options.targetModule ? Number(options.targetModule) : null;
  const { detectedSubjectCode, detectedSubjectName } = detectSubjectMetadata(filename, pages);
  const repeatedHeaders = detectRepeatedPageHeadersAndFooters(pages);

  const detectedModules = new Map(); // moduleNumber -> moduleObject
  const unclassifiedContent = [];

  let currentModuleNum = forcedModuleNum;
  let currentModuleTitle = options.moduleTitle || (forcedModuleNum ? `Module ${forcedModuleNum}` : null);

  if (forcedModuleNum) {
    detectedModules.set(forcedModuleNum, {
      moduleNumber: forcedModuleNum,
      moduleTitle: currentModuleTitle || `Module ${forcedModuleNum}`,
      sourcePages: new Set(),
      sections: [],
      images: [],
      totalWords: 0,
      charCount: 0,
      confidence: 'observed',
    });
  }

  // First pass: scan pages and track module boundaries
  for (const page of pages) {
    const pageNum = page.pageNumber;
    const text = (page.text || '').trim();
    const pageImages = Array.isArray(page.images) ? page.images : [];
    if (!text && pageImages.length === 0) continue;

    // Check if page introduces one or more module headers (unless strictly forced to single module)
    const paragraphs = text.split(/\n\n+/).map(p => p.trim()).filter(Boolean);

    for (const para of paragraphs) {
      if (!forcedModuleNum) {
        const match = para.match(MODULE_HEADER_REGEX);
        if (match) {
          const modNum = parseModuleNumber(match[1]);
          if (modNum) {
            currentModuleNum = modNum;
            currentModuleTitle = match[2]?.trim() || `Module ${modNum}`;

            if (!detectedModules.has(modNum)) {
              detectedModules.set(modNum, {
                moduleNumber: modNum,
                moduleTitle: currentModuleTitle,
                sourcePages: new Set(),
                sections: [],
                images: [],
                totalWords: 0,
                charCount: 0,
                confidence: 'observed',
              });
            } else {
              // Update title if new header is more descriptive
              const existing = detectedModules.get(modNum);
              if (currentModuleTitle.length > existing.moduleTitle.length) {
                existing.moduleTitle = currentModuleTitle;
              }
            }
          }
        }
      }

      // If we are currently in a module, assign section/paragraph
      if (currentModuleNum !== null) {
        let modObj = detectedModules.get(currentModuleNum);
        if (!modObj) {
          modObj = {
            moduleNumber: currentModuleNum,
            moduleTitle: currentModuleTitle || `Module ${currentModuleNum}`,
            sourcePages: new Set(),
            sections: [],
            images: [],
            totalWords: 0,
            charCount: 0,
            confidence: 'observed',
          };
          detectedModules.set(currentModuleNum, modObj);
        }
        modObj.sourcePages.add(pageNum);

        // Check if paragraph is a section heading
        const isHeading = isSectionHeading(para, repeatedHeaders, detectedSubjectName);

        if (isHeading) {
          modObj.sections.push({
            sectionId: `sec-m${currentModuleNum}-${modObj.sections.length + 1}`,
            heading: para,
            content: '',
            sourcePages: [pageNum],
            images: [],
          });
        } else {
          // If no section exists yet in this module, create a default introduction section
          if (modObj.sections.length === 0) {
            modObj.sections.push({
              sectionId: `sec-m${currentModuleNum}-1`,
              heading: modObj.moduleTitle || `Module ${currentModuleNum} Overview`,
              content: para,
              sourcePages: [pageNum],
              images: [],
            });
          } else {
            const lastSec = modObj.sections[modObj.sections.length - 1];
            if (lastSec.content) {
              lastSec.content += '\n\n' + para;
            } else {
              lastSec.content = para;
            }
            if (!lastSec.sourcePages.includes(pageNum)) {
              lastSec.sourcePages.push(pageNum);
            }
          }
        }

        const pWords = para.split(/\s+/).length;
        modObj.totalWords += pWords;
        modObj.charCount += para.length;
      } else {
        // Pre-module text (preface, index, metadata)
        unclassifiedContent.push({
          pageNumber: pageNum,
          text: para,
        });
      }
    }

    // Attach any images on this page to current module and active section
    if (pageImages.length > 0 && currentModuleNum !== null) {
      const modObj = detectedModules.get(currentModuleNum);
      if (modObj) {
        for (const img of pageImages) {
          if (!modObj.images.some(i => i.dataUrl === img.dataUrl)) {
            modObj.images.push(img);
          }
          if (modObj.sections.length > 0) {
            const lastSec = modObj.sections[modObj.sections.length - 1];
            if (!lastSec.images) lastSec.images = [];
            if (!lastSec.images.some(i => i.dataUrl === img.dataUrl)) {
              lastSec.images.push(img);
            }
          }
        }
      }
    }
  }

  // If no explicit MODULE header was found anywhere in the document:
  if (detectedModules.size === 0 && pages.length > 0) {
    const fullTextSample = pages.slice(0, 5).map(p => p.text).join('\n');
    const inferredNum = inferModuleFromMetadata(filename, fullTextSample);
    const modTitle = filename.replace(/\.pdf$/i, '').replace(/[-_]/g, ' ');

    const allPagesSet = new Set(pages.map(p => p.pageNumber));
    const allSections = [];
    const modImages = [];

    // Group paragraphs into sections
    for (const page of pages) {
      const pageImages = Array.isArray(page.images) ? page.images : [];
      const paras = (page.text || '').split(/\n\n+/).map(p => p.trim()).filter(Boolean);
      for (const para of paras) {
        const isHeading = isSectionHeading(para, repeatedHeaders, detectedSubjectName);

        if (isHeading) {
          allSections.push({
            sectionId: `sec-${allSections.length + 1}`,
            heading: para,
            content: '',
            sourcePages: [page.pageNumber],
            images: [],
          });
        } else {
          if (allSections.length === 0) {
            allSections.push({
              sectionId: 'sec-1',
              heading: `${modTitle || `Module ${inferredNum}`} Overview`,
              content: para,
              sourcePages: [page.pageNumber],
              images: [],
            });
          } else {
            const last = allSections[allSections.length - 1];
            last.content = last.content ? last.content + '\n\n' + para : para;
            if (!last.sourcePages.includes(page.pageNumber)) {
              last.sourcePages.push(page.pageNumber);
            }
          }
        }
      }

      if (pageImages.length > 0) {
        for (const img of pageImages) {
          if (!modImages.some(i => i.dataUrl === img.dataUrl)) {
            modImages.push(img);
          }
          if (allSections.length > 0) {
            const last = allSections[allSections.length - 1];
            if (!last.images) last.images = [];
            if (!last.images.some(i => i.dataUrl === img.dataUrl)) {
              last.images.push(img);
            }
          }
        }
      }
    }

    const totalWords = pages.reduce((sum, p) => sum + (p.wordCount || 0), 0);

    detectedModules.set(inferredNum, {
      moduleNumber: inferredNum,
      moduleTitle: modTitle || `Module ${inferredNum}`,
      sourcePages: allPagesSet,
      sections: allSections,
      images: modImages,
      totalWords,
      charCount: pages.reduce((sum, p) => sum + (p.charCount || p.text?.length || 0), 0),
      confidence: 'inferred',
      note: 'Inferred from document metadata and technical terminology.',
    });
  }

  // Finalize module objects
  const finalModules = Array.from(detectedModules.values())
    .map(m => {
      const pageList = Array.from(m.sourcePages).sort((a, b) => a - b);
      const seenTopics = new Set();
      const topicList = [];

      for (const s of (m.sections || [])) {
        let h = (s.heading || '').trim();
        if (!h) continue;
        h = h.replace(/^[\(\[\{]+|[\)\]\}]+$/g, '').trim();
        if (!h || h.length < 3) continue;
        if (/\b(?:module|unit|chapter)\s*[-–:]?\s*\d+\b/i.test(h)) continue;
        const normH = h.toLowerCase().replace(/[\(\)\[\]\{\}\s_-]+/g, ' ').trim();
        if (repeatedHeaders.has(normH)) continue;
        const normSub = detectedSubjectName.toLowerCase().replace(/[\(\)\[\]\{\}\s_-]+/g, ' ').trim();
        if (normH === normSub || (normH.includes(normSub) && h.length < 35)) continue;
        if (!seenTopics.has(normH)) {
          seenTopics.add(normH);
          topicList.push(h);
        }
      }

      return {
        moduleNumber: m.moduleNumber,
        moduleTitle: m.moduleTitle,
        title: m.moduleTitle,
        confidence: m.confidence || 'observed',
        sourcePages: pageList,
        pageNumbers: pageList,
        pageRange: {
          start: pageList.length ? Math.min(...pageList) : 1,
          end: pageList.length ? Math.max(...pageList) : 1,
        },
        totalWords: m.totalWords,
        wordCount: m.totalWords,
        charCount: m.charCount,
        sections: m.sections,
        images: m.images || [],
        topics: topicList,
      };
    })
    .sort((a, b) => a.moduleNumber - b.moduleNumber);

  const detectedNumbers = finalModules.map(m => m.moduleNumber);

  return {
    documentId: docId,
    documentTitle: filename,
    subjectCode: detectedSubjectCode,
    subjectName: detectedSubjectName,
    detectedSubjectCode,
    detectedSubjectName,
    totalPages: pages.length,
    modules: finalModules,
    detectedModuleNumbers: detectedNumbers,
    availableModules: detectedNumbers,
    missingModules: [1, 2, 3, 4, 5].filter(num => !detectedNumbers.includes(num)),
    unclassifiedContent,
    rawExtractionResult: extractionResult, // Retain original page-wise extraction
    createdAt: new Date().toISOString(),
  };
}

/**
 * Apply user overrides to module assignments (re-number, rename, or merge).
 */
function applyModuleOverrides(normalizedDoc, overrides) {
  if (!overrides || !Array.isArray(overrides)) return normalizedDoc;

  const updatedDoc = JSON.parse(JSON.stringify(normalizedDoc));

  for (const override of overrides) {
    const { originalModuleNumber, targetModuleNumber, moduleTitle } = override;
    const mod = updatedDoc.modules.find(m => m.moduleNumber === originalModuleNumber);
    if (mod) {
      if (targetModuleNumber != null) mod.moduleNumber = Number(targetModuleNumber);
      if (moduleTitle) mod.moduleTitle = moduleTitle;
    }
  }

  updatedDoc.modules.sort((a, b) => a.moduleNumber - b.moduleNumber);
  updatedDoc.detectedModuleNumbers = updatedDoc.modules.map(m => m.moduleNumber);
  updatedDoc.availableModules = updatedDoc.detectedModuleNumbers;
  updatedDoc.missingModules = [1, 2, 3, 4, 5].filter(n => !updatedDoc.availableModules.includes(n));

  return updatedDoc;
}

/**
 * Create a pristine 5-module document shell for multi-module teacher management.
 */
function createEmptyMultiModuleDoc(subjectCode = 'BCS502', subjectTitle = 'Computer Networks') {
  const docId = uuidv4();
  const modules = [1, 2, 3, 4, 5].map(num => ({
    moduleNumber: num,
    moduleTitle: `Module ${num}`,
    title: `Module ${num}`,
    confidence: 'pending',
    sourceDocuments: [],
    sourcePages: [],
    pageNumbers: [],
    sections: [],
    topics: [],
    totalWords: 0,
    wordCount: 0,
    charCount: 0,
    extractionStatus: 'idle',
    processingStatus: 'pending',
    contentVersion: null,
    taughtPortions: {
      all: true,
      selectedSectionIds: [],
      selectedTopics: [],
      selectedPageRanges: [],
    },
  }));

  return {
    documentId: docId,
    documentTitle: `${subjectTitle} Syllabus`,
    subjectCode,
    subjectTitle,
    totalPages: 0,
    modules,
    detectedModuleNumbers: [],
    availableModules: [],
    missingModules: [1, 2, 3, 4, 5],
    unclassifiedContent: [],
    createdAt: new Date().toISOString(),
  };
}

/**
 * Add or update notes for a specific module number in a normalizedDoc.
 */
function addOrUpdateModule(normalizedDoc, moduleData) {
  if (!normalizedDoc) normalizedDoc = createEmptyMultiModuleDoc();
  const updatedDoc = JSON.parse(JSON.stringify(normalizedDoc));
  const modNum = Number(moduleData.moduleNumber);
  if (!modNum || modNum < 1 || modNum > 5) {
    throw new Error(`Invalid module number: ${moduleData.moduleNumber}. Must be between 1 and 5.`);
  }

  // Ensure modules array exists
  if (!Array.isArray(updatedDoc.modules)) updatedDoc.modules = [];

  // Compute unique content version
  const rawContent = (moduleData.sections || []).map(s => s.content || s.sourceText || '').join(' ') + (moduleData.moduleTitle || '');
  const contentVersion = `v-${Date.now()}-${require('crypto').createHash('sha256').update(rawContent).digest('hex').slice(0, 12)}`;

  const pageList = Array.from(new Set(moduleData.sourcePages || moduleData.pageNumbers || [])).sort((a, b) => a - b);
  const totalWords = moduleData.totalWords || moduleData.wordCount || (moduleData.sections || []).reduce((acc, s) => acc + (s.content || s.sourceText || '').split(/\s+/).filter(Boolean).length, 0);

  const newModuleObj = {
    moduleNumber: modNum,
    moduleTitle: moduleData.moduleTitle || `Module ${modNum}`,
    title: moduleData.moduleTitle || `Module ${modNum}`,
    confidence: moduleData.confidence || 'observed',
    sourceDocuments: moduleData.sourceDocuments || [
      {
        documentId: uuidv4(),
        filename: moduleData.filename || `module_${modNum}_notes.pdf`,
        uploadedAt: new Date().toISOString(),
      },
    ],
    sourcePages: pageList,
    pageNumbers: pageList,
    pageRange: pageList.length ? { start: Math.min(...pageList), end: Math.max(...pageList) } : { start: 1, end: 1 },
    sections: moduleData.sections || [],
    topics: moduleData.topics || (moduleData.sections || []).map(s => s.heading).filter(Boolean),
    totalWords,
    wordCount: totalWords,
    charCount: moduleData.charCount || rawContent.length,
    extractionStatus: 'ready',
    processingStatus: 'indexed',
    contentVersion,
    taughtPortions: moduleData.taughtPortions || {
      all: true,
      selectedSectionIds: [],
      selectedTopics: [],
      selectedPageRanges: [],
    },
  };

  const existingIdx = updatedDoc.modules.findIndex(m => m.moduleNumber === modNum);
  if (existingIdx >= 0) {
    updatedDoc.modules[existingIdx] = newModuleObj;
  } else {
    updatedDoc.modules.push(newModuleObj);
  }

  updatedDoc.modules.sort((a, b) => a.moduleNumber - b.moduleNumber);
  updatedDoc.availableModules = updatedDoc.modules
    .filter(m => m.totalWords > 0 || (m.sections && m.sections.length > 0))
    .map(m => m.moduleNumber);
  updatedDoc.missingModules = [1, 2, 3, 4, 5].filter(n => !updatedDoc.availableModules.includes(n));
  updatedDoc.detectedModuleNumbers = updatedDoc.availableModules;

  return updatedDoc;
}

/**
 * Remove or clear a module's content from a normalizedDoc.
 */
function removeModule(normalizedDoc, moduleNumber) {
  if (!normalizedDoc) return normalizedDoc;
  const updatedDoc = JSON.parse(JSON.stringify(normalizedDoc));
  const modNum = Number(moduleNumber);

  const idx = updatedDoc.modules.findIndex(m => m.moduleNumber === modNum);
  if (idx >= 0) {
    updatedDoc.modules[idx] = {
      moduleNumber: modNum,
      moduleTitle: `Module ${modNum}`,
      title: `Module ${modNum}`,
      confidence: 'pending',
      sourceDocuments: [],
      sourcePages: [],
      pageNumbers: [],
      sections: [],
      topics: [],
      totalWords: 0,
      wordCount: 0,
      charCount: 0,
      extractionStatus: 'idle',
      processingStatus: 'pending',
      contentVersion: null,
      taughtPortions: {
        all: true,
        selectedSectionIds: [],
        selectedTopics: [],
        selectedPageRanges: [],
      },
    };
  }

  updatedDoc.availableModules = updatedDoc.modules
    .filter(m => m.totalWords > 0 || (m.sections && m.sections.length > 0))
    .map(m => m.moduleNumber);
  updatedDoc.missingModules = [1, 2, 3, 4, 5].filter(n => !updatedDoc.availableModules.includes(n));
  updatedDoc.detectedModuleNumbers = updatedDoc.availableModules;

  return updatedDoc;
}

/**
 * Filter module sections and content strictly by the teacher's configured taught portions.
 * Ensures untaught portions are 100% excluded from generation context.
 */
function filterModuleByTaughtPortions(moduleObj, taughtPortionConfig) {
  if (!moduleObj) return null;
  if (!taughtPortionConfig || taughtPortionConfig.all === true) {
    return moduleObj;
  }

  const { selectedSectionIds = [], selectedTopics = [], selectedPageRanges = [] } = taughtPortionConfig;
  const clone = JSON.parse(JSON.stringify(moduleObj));

  const filteredSections = (clone.sections || []).filter(sec => {
    // 1. By section ID
    if (selectedSectionIds.length > 0 && selectedSectionIds.includes(sec.sectionId)) {
      return true;
    }
    // 2. By topic heading match
    if (selectedTopics.length > 0 && selectedTopics.some(t => sec.heading && sec.heading.toLowerCase().includes(t.toLowerCase()))) {
      return true;
    }
    // 3. By page range match
    if (selectedPageRanges.length > 0 && sec.sourcePages) {
      const inRange = sec.sourcePages.some(p =>
        selectedPageRanges.some(([start, end]) => p >= start && p <= end)
      );
      if (inRange) return true;
    }
    return false;
  });

  clone.sections = filteredSections;
  clone.topics = filteredSections.map(s => s.heading).filter(Boolean);
  clone.sourcePages = Array.from(new Set(filteredSections.flatMap(s => s.sourcePages || []))).sort((a, b) => a - b);
  clone.pageNumbers = clone.sourcePages;
  clone.totalWords = filteredSections.reduce((acc, s) => acc + (s.content || s.sourceText || '').split(/\s+/).filter(Boolean).length, 0);
  clone.wordCount = clone.totalWords;

  return clone;
}

module.exports = {
  aggregatePagesToModules,
  applyModuleOverrides,
  createEmptyMultiModuleDoc,
  addOrUpdateModule,
  removeModule,
  filterModuleByTaughtPortions,
};
