/**
 * browserExtractor.js
 * PDF.js-based browser-side text extraction with reading-order reconstruction.
 * Used for instant preview and as a comparison signal against the backend.
 */

import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

// Use direct URL for legacy bundled worker (includes polyfills for mobile/Android browsers)
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

// Cache loaded PDF documents by file reference to prevent reloading/reparsing
const pdfDocCache = new WeakMap();

/**
 * Validate a File object before attempting extraction.
 * Returns { valid: boolean, error?: string }
 */
export function validatePdfFile(file) {
  if (!file) return { valid: false, error: 'No file selected.' };
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    return { valid: false, error: 'File is not a PDF.' };
  }
  const MAX_MB = 50;
  if (file.size > MAX_MB * 1024 * 1024) {
    return { valid: false, error: `File exceeds ${MAX_MB} MB limit.` };
  }
  if (file.size === 0) {
    return { valid: false, error: 'File is empty (0 bytes).' };
  }
  return { valid: true };
}

/**
 * Load and validate PDF structure via PDF.js.
 * Caches the pdf instance for the given File object.
 */
async function getOrLoadPdf(file) {
  if (pdfDocCache.has(file)) {
    return pdfDocCache.get(file);
  }

  let arrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch (err) {
    throw new Error('Failed to read file contents.', { cause: err });
  }

  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
    password: '',
  });

  try {
    const pdf = await loadingTask.promise;
    pdfDocCache.set(file, pdf);
    return pdf;
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error('PDF is password-protected. Remove the password before uploading.', { cause: err });
    }
    if (err?.name === 'InvalidPDFException') {
      throw new Error('File appears corrupted or is not a valid PDF.', { cause: err });
    }
    throw new Error(`Failed to open PDF: ${err?.message || 'Unknown error'}`, { cause: err });
  }
}

/**
 * Extract text from a single PDF.js page.
 * Reconstructs reading order by sorting text items by Y then X coordinate.
 */
async function extractPageText(pdfPage) {
  const textContent = await pdfPage.getTextContent({
    includeMarkedContent: false,
    disableNormalization: false,
  });

  if (!textContent.items || textContent.items.length === 0) {
    return { text: '', wordCount: 0, itemCount: 0, hasContent: false };
  }

  const items = textContent.items
    .filter((it) => it.str && it.str.trim().length > 0)
    .map((it) => ({
      str: it.str,
      x: it.transform[4],
      y: it.transform[5],
      width: it.width,
      height: it.height || Math.abs(it.transform[3]) || 12,
      fontSize: Math.abs(it.transform[3]) || 12,
    }));

  if (items.length === 0) return { text: '', wordCount: 0, itemCount: 0, hasContent: false };

  // Sort by descending Y (PDF Y axis is bottom-up), then ascending X
  items.sort((a, b) => b.y - a.y || a.x - b.x);

  // Group into lines: items within ~1 font-size of each other in Y
  const lines = [];
  let currentLine = [items[0]];

  for (let i = 1; i < items.length; i++) {
    const prev = currentLine[currentLine.length - 1];
    const curr = items[i];
    const yDiff = Math.abs(curr.y - prev.y);
    const avgFontSize = (prev.fontSize + curr.fontSize) / 2;
    const threshold = Math.max(4, avgFontSize * 0.5);

    if (yDiff <= threshold) {
      currentLine.push(curr);
    } else {
      lines.push(currentLine);
      currentLine = [curr];
    }
  }
  lines.push(currentLine);

  for (const line of lines) {
    line.sort((a, b) => a.x - b.x);
  }

  // Detect multi-column layout
  const pageWidth = items.reduce((max, it) => Math.max(max, it.x + it.width), 0);
  const midX = pageWidth / 2;

  const leftLines = lines.map((l) => l.filter((it) => it.x + it.width / 2 < midX));
  const rightLines = lines.map((l) => l.filter((it) => it.x + it.width / 2 >= midX));
  const hasRightContent = rightLines.some((l) => l.length > 0);
  const hasLeftContent = leftLines.some((l) => l.length > 0);

  let text;
  if (hasRightContent && hasLeftContent && pageWidth > 300) {
    const leftText = renderLinesToText(leftLines);
    const rightText = renderLinesToText(rightLines);
    text = leftText + (leftText && rightText ? '\n\n--- [Column 2] ---\n\n' : '') + rightText;
  } else {
    text = renderLinesToText(lines);
  }

  const words = text.split(/\s+/).filter(Boolean);
  return {
    text: text.trim(),
    wordCount: words.length,
    itemCount: items.length,
    hasContent: text.trim().length > 0,
  };
}

const BULLET_REGEX = /^(?:[•\-*\u2022\u25cf\u25aa\u25fe\u25e6\u2043]|(?:\(\d{1,3}\))|(?:\([a-zA-Z]\))|\d{1,3}[.)]|[a-zA-Z][.)])\s+/;
const HEADING_REGEX = /^(?:MODULE|CHAPTER|UNIT|PART|SECTION|SYLLABUS|TOPIC|OVERVIEW|CONTENTS|SUMMARY)\b/i;

function normalizeBulletText(str) {
  return str
    .replace(/[\uf0b7\uf0a7\uf0d8\u2022\u25cf\u25aa\u25fe\u25e6\u2043]/g, '•')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function renderLinesToText(lineGroups) {
  const lineObjects = [];

  for (const line of lineGroups) {
    if (line.length === 0) continue;
    const lineStr = joinLineItems(line);
    const cleanStr = normalizeBulletText(lineStr);
    if (!cleanStr) continue;

    const first = line[0];
    const last = line[line.length - 1];
    const maxFontSize = Math.max(...line.map((it) => it.fontSize || 10));
    lineObjects.push({
      text: cleanStr,
      x0: first.x,
      y0: first.y,
      x1: last.x + last.width,
      y1: first.y + maxFontSize,
      fontSize: maxFontSize,
    });
  }

  if (lineObjects.length === 0) return '';

  const fontSizes = lineObjects.map((l) => l.fontSize).sort((a, b) => a - b);
  const medianFontSize = fontSizes[Math.floor(fontSizes.length / 2)] || 11;

  const paragraphs = [];
  let currPara = '';
  let currIsList = false;
  let currIsHeading = false;
  let prevLine = null;

  for (const l of lineObjects) {
    const t = l.text;
    const isList = BULLET_REGEX.test(t);
    const isHeading =
      (HEADING_REGEX.test(t) && t.length < 80) ||
      (l.fontSize >= medianFontSize * 1.15 && t.length < 70 && !/[.,;:]$/.test(t));

    if (!currPara) {
      currPara = t;
      currIsList = isList;
      currIsHeading = isHeading;
      prevLine = l;
      continue;
    }

    const prevText = prevLine.text;
    let shouldBreak = false;

    if (isHeading || currIsHeading) {
      shouldBreak = true;
    } else if (isList) {
      shouldBreak = true;
    } else if (currIsList && l.x0 < prevLine.x0 - 12) {
      shouldBreak = true;
    } else if (prevText.endsWith('.') || prevText.endsWith('!') || prevText.endsWith('?')) {
      if (l.x0 > prevLine.x0 + 15) {
        shouldBreak = true;
      }
    }

    if (shouldBreak) {
      paragraphs.push(currPara);
      currPara = t;
      currIsList = isList;
      currIsHeading = isHeading;
    } else {
      if (currPara.endsWith('-') && !currPara.endsWith(' -')) {
        currPara = currPara.slice(0, -1) + t;
      } else {
        currPara = currPara + ' ' + t;
      }
    }
    prevLine = l;
  }

  if (currPara) paragraphs.push(currPara);
  return paragraphs.join('\n\n');
}

function joinLineItems(items) {
  if (items.length === 0) return '';
  let result = items[0].str;
  for (let i = 1; i < items.length; i++) {
    const prev = items[i - 1];
    const curr = items[i];
    const gap = curr.x - (prev.x + prev.width);
    const charWidth = prev.fontSize * 0.5;
    if (gap > charWidth) {
      result += ' ' + curr.str;
    } else {
      result += curr.str;
    }
  }
  return result;
}

/**
 * Assess extraction quality for a page.
 */
function assessPageQuality(pageData) {
  const warnings = [];
  let status = 'ok';

  if (!pageData.hasContent) {
    warnings.push('No embedded text layer on this page (scanned image or blank margin).');
    status = 'scanned_no_ocr';
  } else if (pageData.wordCount < 5) {
    status = 'ok'; // Valid concise digital text (e.g. title slide or header)
  }

  const replacementCount = (pageData.text.match(/\uFFFD/g) || []).length;
  if (replacementCount > 0) {
    warnings.push(`${replacementCount} replacement character(s) detected – font encoding anomaly.`);
    status = status === 'ok' ? 'encoding_issue' : status;
  }

  const nonAscii = pageData.text.split('').filter((c) => c.charCodeAt(0) > 127).length;
  const specialCharRatio = pageData.text.length > 0 ? nonAscii / pageData.text.length : 0;
  if (specialCharRatio > 0.4 && pageData.wordCount > 10) {
    warnings.push('High proportion of non-ASCII characters – verify extraction accuracy.');
  }

  return { status, warnings };
}

/**
 * Main export: extract all pages from a PDF File object.
 * Supports onProgress(percent, statusMessage) callback for real-time progress.
 */
export async function extractPdfBrowser(file, onProgress) {
  const validation = validatePdfFile(file);
  if (!validation.valid) {
    return {
      success: false,
      error: validation.error,
      metadata: null,
      pages: [],
    };
  }

  if (onProgress) onProgress(5, 'Loading PDF in browser...');

  let pdf;
  try {
    pdf = await getOrLoadPdf(file);
  } catch (err) {
    return { success: false, error: err.message, metadata: null, pages: [] };
  }

  const totalPages = pdf.numPages;
  const metadata = { source: 'browser', extractor: 'pdfjs', totalPages };

  try {
    const info = await pdf.getMetadata();
    if (info?.info) {
      metadata.title = info.info.Title || null;
      metadata.author = info.info.Author || null;
      metadata.subject = info.info.Subject || null;
      metadata.creator = info.info.Creator || null;
    }
  } catch {
    // Non-critical
  }

  const pages = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const currentPercent = Math.min(98, Math.round(5 + (pageNum / totalPages) * 93));
    if (onProgress) {
      onProgress(currentPercent, `Extracting page ${pageNum} of ${totalPages}...`);
    }

    let pdfPage;
    try {
      pdfPage = await pdf.getPage(pageNum);
    } catch (err) {
      pages.push({
        pageNumber: pageNum,
        text: '',
        method: 'browser_pdfjs',
        status: 'error',
        warnings: [],
        error: `Failed to load page: ${err.message}`,
      });
      continue;
    }

    try {
      const extracted = await extractPageText(pdfPage);
      const quality = assessPageQuality(extracted);
      pages.push({
        pageNumber: pageNum,
        text: extracted.text,
        wordCount: extracted.wordCount,
        method: 'browser_pdfjs',
        status: quality.status,
        warnings: quality.warnings,
        error: null,
      });
    } catch (err) {
      pages.push({
        pageNumber: pageNum,
        text: '',
        method: 'browser_pdfjs',
        status: 'error',
        warnings: [],
        error: `Extraction error: ${err.message}`,
      });
    }
  }

  if (onProgress) onProgress(100, 'Extraction complete!');

  return { success: true, error: null, metadata, pages };
}

/**
 * Render a single PDF page to a canvas and return the data URL for preview.
 * Reuses cached PDF document instance for fast instant rendering.
 */
export async function renderPagePreview(file, pageNum, scale = 1.5) {
  let pdf;
  try {
    pdf = await getOrLoadPdf(file);
  } catch {
    return null;
  }

  try {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return null;
  }
}
