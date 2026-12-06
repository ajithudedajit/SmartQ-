import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLocalDocument, compareExtractionPages } from '../src/lib/documentAnalysis.js';

test('local normalization preserves long text, module transitions and original page references', () => {
  const longText = 'Data communication and computer networks. '.repeat(400);
  const pages = [
    { pageNumber: 7, text: 'MODULE I: Networking\n' + longText + '\nMODULE II: Routing\nRouting protocols.' },
    { pageNumber: 8, text: 'Shortest paths and routing tables.' },
  ];
  const document = buildLocalDocument(pages, 'course.pdf', { detectedSubjectCode: 'BCS502' });
  assert.deepEqual(document.availableModules, [1, 2]);
  assert.ok(document.modules[0].sections[0].content.includes(longText));
  assert.deepEqual(document.modules[1].sections.map(section => section.sourcePages), [[7], [8]]);
  assert.equal(buildLocalDocument(pages, 'module.pdf', {}, 4).modules[0].moduleNumber, 4);
  assert.deepEqual(buildLocalDocument([{ pageNumber: 1, text: '' }], 'scan.pdf', {}).availableModules, []);
});

test('comparison normalizes whitespace, reports OCR disagreements and retains page numbers', () => {
  const comparison = compareExtractionPages(
    [{ pageNumber: 7, text: 'network\n layer', wordCount: 2 }, { pageNumber: 8, text: 'OCR output', wordCount: 2 }],
    [{ pageNumber: 7, text: 'network layer', wordCount: 2 }, { pageNumber: 8, text: '', wordCount: 0 }],
  );
  assert.deepEqual(comparison, [
    { pageNumber: 7, backendWords: 2, browserWords: 2, matchingText: true },
    { pageNumber: 8, backendWords: 2, browserWords: 0, matchingText: false },
  ]);
});
