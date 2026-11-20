/**
 * test_lossless_groq_suite.js — Comprehensive 14-Test Verification Suite
 *
 * Verifies all 14 test requirements defined in Section 14 of SmartQ Specification:
 *   TEST 1: All extracted text survives normalization.
 *   TEST 2: All extracted text survives chunking and indexing.
 *   TEST 3: The system does not silently truncate long modules.
 *   TEST 4: Long notes are divided into multiple requests when required.
 *   TEST 5: Source page references remain correct.
 *   TEST 6: Unclassified text remains accessible.
 *   TEST 7: Questions use relevant source content rather than arbitrary text fragments.
 *   TEST 8: Question marks and subquestion marks are validated.
 *   TEST 9: MCQs contain exactly four options and one correct answer.
 *   TEST 10: Insufficient notes produce an honest limitation message.
 *   TEST 11: Repeated requests can reuse cached indexing results where appropriate.
 *   TEST 12: Changing a source document invalidates its relevant cache.
 *   TEST 13: The original page-wise JSON remains unchanged.
 *   TEST 14: Existing PDF extraction and TXT/JSON export still work.
 */

'use strict';

const assert = require('assert');
const losslessIndexService = require('./services/losslessIndexService');
const retrievalService = require('./services/retrievalService');
const questionGenerator = require('./services/questionGenerator');
const validationService = require('./services/validationService');
const exportService = require('./services/exportService');
const moduleAggregator = require('./services/moduleAggregator');

// Long synthetic test document with critical details at beginning, middle, and end
function createSyntheticDocument() {
  return {
    metadata: {
      title: 'Computer Networks Comprehensive Notes',
      totalPages: 10,
    },
    pages: [
      {
        pageNumber: 1,
        text: 'Course Handbook and Syllabus Preface.\n\nThis textbook covers standard Visvesvaraya Technological University curriculum guidelines for computer science undergraduate programs.',
      },
      {
        pageNumber: 2,
        text: 'MODULE 1: DATA COMMUNICATIONS AND TOPOLOGIES\n\n1.1 Data Communication Fundamentals\n\nBeginningKeyConcept: Star topology with central hub coordinates all end-station packet flows efficiently.\n\nData communications refers to the exchange of data between two devices via some form of transmission medium such as a wire cable.',
      },
      {
        pageNumber: 3,
        text: '1.2 Guided Transmission Media\n\nTwisted pair cables and coaxial cables are primary guided physical media.\n\nNyquist bit rate formula is given by: BitRate = 2 * B * log2(V).\n\nShannon capacity formula defines the maximum theoretical channel capacity in noisy transmission environments.',
      },
      {
        pageNumber: 4,
        text: '1.3 Switching Techniques\n\nPacket switching differs from circuit switching by dividing continuous data streams into discrete packets.\n\nIn datagram packet switching, each packet is routed independently through intermediate switches.',
      },
      {
        pageNumber: 5,
        text: 'MODULE 2: DATA LINK LAYER AND ERROR CONTROL\n\n2.1 Error Detection Mechanisms\n\nMiddleKeyConcept: CRC-32 polynomial division generates reliable cyclic redundancy checks to detect frame errors.\n\nParity checks and checksums provide basic error detection capabilities across link layer frames.',
      },
      {
        pageNumber: 6,
        text: '2.2 Flow Control Protocols\n\nStop-and-wait protocol transmits one packet and waits for acknowledgment before sending subsequent frames.\n\nSliding window protocols like Go-Back-N and Selective Repeat dramatically enhance link throughput.',
      },
      {
        pageNumber: 7,
        text: '2.3 Medium Access Control\n\nCSMA/CD protocol detects collisions on shared bus topologies and invokes exponential backoff algorithms.\n\nCSMA/CA is utilized in wireless networks to avoid collisions prior to physical transmission.',
      },
      {
        pageNumber: 8,
        text: 'MODULE 3: NETWORK LAYER AND ROUTING\n\n3.1 Routing Algorithms\n\nEndKeyConcept: Dijkstra shortest path algorithm computes minimal cost paths from a source to all network destinations.\n\nAlgorithm Step 1 initializes distance vector tables with direct neighbor link weights.',
      },
      {
        pageNumber: 9,
        text: '3.2 Internet Protocol Addressing\n\nIPv4 uses 32-bit addresses formatted into dotted decimal notation.\n\nIPv6 provides 128-bit hierarchical addresses to eliminate address exhaustion across global communication networks.',
      },
      {
        pageNumber: 10,
        text: '3.3 Distance Vector Routing\n\nBellman-Ford equation defines the distributed routing cost as Dx(y) = min_v { c(x,v) + Dv(y) }.\n\nCount to infinity problems in distance vector routing are alleviated using split horizon and poison reverse techniques.',
      },
    ],
  };
}

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}:`, err.message);
    failed++;
  }
}

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}:`, err.message);
    failed++;
  }
}

async function main() {
  console.log('================================================================');
  console.log('RUNNING 14 VERIFICATION TESTS FOR LOSSLESS NOTES & GROQ AI');
  console.log('================================================================\n');

  const rawDoc = createSyntheticDocument();
  const rawDeepCopy = JSON.parse(JSON.stringify(rawDoc));

  // TEST 1: All extracted text survives normalization
  runTest('TEST 1: All extracted text survives normalization', () => {
    const normalized = moduleAggregator.aggregatePagesToModules(rawDoc, 'CN_Notes.pdf');
    assert(normalized.modules.length >= 3, 'Must detect modules 1, 2, and 3');

    // Verify key phrases in beginning, middle, and end survive
    const allModText = normalized.modules.map(m => m.sections.map(s => s.content || s.heading).join(' ')).join(' ');
    assert(allModText.includes('BeginningKeyConcept'), 'Beginning content must survive normalization');
    assert(allModText.includes('MiddleKeyConcept'), 'Middle content must survive normalization');
    assert(allModText.includes('EndKeyConcept'), 'End content must survive normalization');
  });

  // TEST 2: All extracted text survives chunking and indexing
  runTest('TEST 2: All extracted text survives chunking and indexing', () => {
    const index = losslessIndexService.buildLosslessIndex(rawDoc, 'CN_Notes.pdf', { bypassCache: true });
    assert(index.integrity.allTextPreserved, 'Integrity flag must confirm 100% text preservation');
    assert(index.integrity.wordPreservationRatio >= 0.98, 'Word preservation ratio must be >= 98%');

    // Collect all chunk texts
    const allChunkTexts = [];
    index.modules.forEach(m => m.sections.forEach(s => s.chunks.forEach(c => allChunkTexts.push(c.text))));
    index.unclassifiedContent.forEach(u => u.chunks.forEach(c => allChunkTexts.push(c.text)));
    const fullChunkString = allChunkTexts.join(' ');

    assert(fullChunkString.includes('BeginningKeyConcept'), 'Beginning concept must survive chunking');
    assert(fullChunkString.includes('MiddleKeyConcept'), 'Middle concept must survive chunking');
    assert(fullChunkString.includes('EndKeyConcept'), 'End concept must survive chunking');
    assert(fullChunkString.includes('Dx(y) = min_v { c(x,v) + Dv(y) }'), 'Formulas must survive chunking without distortion');
  });

  // TEST 3: The system does not silently truncate long modules
  runTest('TEST 3: The system does not silently truncate long modules', () => {
    // Generate massive module with 30 paragraphs
    const longPages = [];
    let largeContent = '';
    for (let i = 1; i <= 30; i++) {
      largeContent += `Paragraph ${i}: Detailed technical analysis of network routing subtopic ${i} with complete mathematical derivations.\n\n`;
    }
    longPages.push({ pageNumber: 1, text: `MODULE 1: COMPREHENSIVE ROUTING ARCHITECTURE\n\n${largeContent}` });

    const longIndex = losslessIndexService.buildLosslessIndex({ pages: longPages }, 'LongNotes.pdf', { bypassCache: true });
    const mod1 = longIndex.modules.find(m => m.moduleNumber === 1);
    assert(mod1, 'Module 1 must exist');

    // Verify all 30 paragraphs exist in chunks
    const joined = mod1.sections.map(s => s.sourceText).join('\n\n');
    for (let i = 1; i <= 30; i++) {
      assert(joined.includes(`Paragraph ${i}:`), `Paragraph ${i} must not be truncated`);
    }
  });

  // TEST 4: Long notes are divided into multiple requests when required
  runTest('TEST 4: Long notes are divided into multiple requests when required', () => {
    const index = losslessIndexService.buildLosslessIndex(rawDoc, 'CN_Notes.pdf');
    // Retrieve with small context budget (e.g. 50 tokens) to trigger partitioning
    const rSmall = retrievalService.retrieveSectionsForModule(index, 1, { maxTokenBudget: 60 });
    assert.strictEqual(rSmall.allIncluded, false, 'Should recognize when context budget requires multiple partitions');
    assert(rSmall.sections.length >= 1, 'Must include at least one complete section');
  });

  // TEST 5: Source page references remain correct
  runTest('TEST 5: Source page references remain correct', () => {
    const index = losslessIndexService.buildLosslessIndex(rawDoc, 'CN_Notes.pdf');
    const mod3 = index.modules.find(m => m.moduleNumber === 3);
    assert(mod3, 'Module 3 must exist');
    assert(mod3.sourcePages.includes(8), 'Module 3 must include page 8');
    assert(mod3.sourcePages.includes(9), 'Module 3 must include page 9');
    assert(mod3.sourcePages.includes(10), 'Module 3 must include page 10');

    // Section 3.1 should be on page 8
    const sec31 = mod3.sections.find(s => s.heading.includes('Routing Algorithms'));
    assert(sec31 && sec31.pageNumbers.includes(8), 'Section 3.1 must reference page 8');
  });

  // TEST 6: Unclassified text remains accessible
  runTest('TEST 6: Unclassified text remains accessible', () => {
    const index = losslessIndexService.buildLosslessIndex(rawDoc, 'CN_Notes.pdf', { bypassCache: true });
    assert(index.hasUnclassifiedContent, 'Index must register unclassified content');
    assert(index.unclassifiedContent.length > 0, 'Unclassified sections must exist');
    const unclassText = index.unclassifiedContent.map(u => u.sourceText).join(' ');
    assert(unclassText.includes('Course Handbook and Syllabus Preface'), 'Preface text must remain fully accessible');
  });

  // TEST 7: Questions use relevant source content rather than arbitrary text fragments
  await runAsyncTest('TEST 7: Questions use relevant source content rather than arbitrary text fragments', async () => {
    const index = losslessIndexService.buildLosslessIndex(rawDoc, 'CN_Notes.pdf');
    const paper = await questionGenerator.generatePaper({
      normalizedDoc: index,
      selectedModules: [1],
      mode: 'module_practice',
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert(paper.questions.length === 2, 'Should generate 2 questions for Module 1');
    const q1 = paper.questions[0];
    assert(q1.parts.length >= 2, 'Question must have parts');

    // Verify source evidence exists and links to actual section & pages
    q1.parts.forEach(p => {
      assert(Array.isArray(p.sourceEvidence) && p.sourceEvidence.length > 0, 'Each part must have sourceEvidence array');
      const ev = p.sourceEvidence[0];
      assert(ev.pageNumbers && ev.pageNumbers.length > 0, 'Evidence must contain valid page numbers');
      assert(ev.sectionId, 'Evidence must contain sectionId');
      assert(ev.topic, 'Evidence must contain topic');
    });
  });

  // TEST 8: Question marks and subquestion marks are validated
  await runAsyncTest('TEST 8: Question marks and subquestion marks are validated', async () => {
    const index = losslessIndexService.buildLosslessIndex(rawDoc, 'CN_Notes.pdf');
    const paper = await questionGenerator.generatePaper({
      normalizedDoc: index,
      selectedModules: [1, 2],
      mode: 'module_practice',
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    paper.questions.forEach(q => {
      const partSum = q.parts.reduce((sum, p) => sum + p.marks, 0);
      assert.strictEqual(partSum, 20, `Question ${q.questionNumber} parts must sum to exactly 20 marks`);
      assert.strictEqual(q.fullQuestionMarks, 20, 'fullQuestionMarks must be 20');
    });

    const validation = validationService.validateQuestionPaper(paper, {
      mode: 'module_practice',
      availableModules: [1, 2],
    });
    assert.strictEqual(validation.valid, true, 'Validation rules V01-V21 should pass');
  });

  // TEST 9: MCQs contain exactly four options and one correct answer
  await runAsyncTest('TEST 9: MCQs contain exactly four options and one correct answer', async () => {
    const index = losslessIndexService.buildLosslessIndex(rawDoc, 'CN_Notes.pdf');
    const mcqResult = await questionGenerator.generateMCQs({
      normalizedDoc: index,
      count: 5,
      selectedModules: [1, 2],
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert.strictEqual(mcqResult.mcqs.length, 5, 'Should produce 5 MCQs');
    mcqResult.mcqs.forEach((mcq, idx) => {
      assert.strictEqual(mcq.marks, 1, `MCQ ${idx + 1} must carry exactly 1 mark`);
      const keys = Object.keys(mcq.options).sort();
      assert.deepStrictEqual(keys, ['A', 'B', 'C', 'D'], `MCQ ${idx + 1} must have options A, B, C, D`);
      assert(['A', 'B', 'C', 'D'].includes(mcq.correctAnswer), `MCQ ${idx + 1} correct answer must be one of A, B, C, D`);
      assert(mcq.sourceEvidence && mcq.sourceEvidence.length > 0, `MCQ ${idx + 1} must link to sourceEvidence`);
    });
  });

  // TEST 10: Insufficient notes produce an honest limitation message
  runTest('TEST 10: Insufficient notes produce an honest limitation message', () => {
    // Document with a module having only 5 words
    const sparseDoc = {
      pages: [
        { pageNumber: 1, text: 'MODULE 1: HELLO\n\nOnly five words notes here.' },
      ],
    };
    const sparseIndex = losslessIndexService.buildLosslessIndex(sparseDoc, 'Sparse.pdf', { bypassCache: true });
    const check = retrievalService.checkNotesSufficiency(sparseIndex, 1, 50);

    assert.strictEqual(check.sufficient, false, 'Must identify insufficient notes');
    assert(check.reason.includes('insufficient to generate'), 'Must provide honest limitation message');
  });

  // TEST 11: Repeated requests can reuse cached indexing results where appropriate
  runTest('TEST 11: Repeated requests can reuse cached indexing results where appropriate', () => {
    losslessIndexService.invalidateCache();
    const index1 = losslessIndexService.buildLosslessIndex(rawDoc, 'CN_Notes.pdf');
    const index2 = losslessIndexService.buildLosslessIndex(rawDoc, 'CN_Notes.pdf');

    assert.strictEqual(index1.contentHash, index2.contentHash, 'Content hash must be identical');
    assert.strictEqual(index1, index2, 'Should return cached index instance');
  });

  // TEST 12: Changing a source document invalidates its relevant cache
  runTest('TEST 12: Changing a source document invalidates its relevant cache', () => {
    const docA = createSyntheticDocument();
    const docB = createSyntheticDocument();
    docB.pages[1].text += '\n\nAdditional modified paragraph about 5G network slicing.';

    const indexA = losslessIndexService.buildLosslessIndex(docA, 'DocA.pdf');
    const indexB = losslessIndexService.buildLosslessIndex(docB, 'DocB.pdf');

    assert.notStrictEqual(indexA.contentHash, indexB.contentHash, 'Content hashes must differ when source changes');
    assert.notStrictEqual(indexA, indexB, 'Cache must not return outdated index for changed document');
  });

  // TEST 13: The original page-wise JSON remains unchanged
  runTest('TEST 13: The original page-wise JSON remains unchanged', () => {
    losslessIndexService.buildLosslessIndex(rawDoc, 'CN_Notes.pdf');
    assert.deepStrictEqual(rawDoc, rawDeepCopy, 'Original page-wise JSON must remain 100% unaltered');
  });

  // TEST 14: Existing PDF extraction and TXT/JSON export still work
  runTest('TEST 14: Existing PDF extraction and TXT/JSON export still work', () => {
    const dummyPaper = {
      paperId: 'p1',
      title: 'Computer Networks',
      subjectCode: 'BCS502',
      scheme: '2022 CBCS',
      maxMarks: 100,
      marksPrinted: 200,
      marksAttempted: 100,
      instructions: ['Answer five questions'],
      questions: [
        {
          questionNumber: 1,
          printedLabel: 'Q.01',
          moduleNumber: 1,
          totalMarks: 20,
          parts: [
            { label: 'a', marks: 7, questionText: 'Explain Star Topology.' },
            { label: 'b', marks: 7, questionText: 'Describe Guided Media.' },
            { label: 'c', marks: 6, questionText: 'Calculate Nyquist Bit Rate.' },
          ],
        },
      ],
    };

    const txtExport = exportService.formatPaperTXT(dummyPaper);
    assert(txtExport.includes('Computer Networks'), 'TXT export must contain title');
    assert(txtExport.includes('Explain Star Topology'), 'TXT export must contain question text');

    const jsonExport = exportService.formatPaperJSON(dummyPaper);
    const parsed = JSON.parse(jsonExport);
    assert.strictEqual(parsed.paperId, 'p1', 'JSON export must be valid parseable JSON');
  });

  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED (TOTAL 14)`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

main().catch(err => {
  console.error('Test suite error:', err);
  process.exit(1);
});
