/**
 * test_master_spec_suite.js
 * Verification test suite strictly testing all 15 mandatory acceptance tests
 * specified in SECTION 16 of the SMARTQ MASTER IMPLEMENTATION SPECIFICATION.
 */

'use strict';

const assert = require('assert');
const { randomUUID: uuidv4 } = require('crypto');

const { aggregatePagesToModules, addOrUpdateModule, filterModuleByTaughtPortions } = require('./services/moduleAggregator');
const { buildLosslessIndex, invalidateCache } = require('./services/losslessIndexService');
const { validateQuestionPaper, validateIARequest, validateFinalExamRequest, validateMCQs } = require('./services/validationService');
const { generatePaper, generateMCQs } = require('./services/questionGenerator');
const groqService = require('./services/groqService');

console.log('================================================================');
console.log('SMARTQ MASTER SPECIFICATION VERIFICATION SUITE (15 TESTS)');
console.log('================================================================\n');

let passedTests = 0;
let totalTests = 0;

async function runTestCase(testNum, testName, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`[PASS] TEST ${testNum}: ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`[FAIL] TEST ${testNum}: ${testName}`);
    console.error(`       Error: ${err.message}\n${err.stack}`);
  }
}

async function main() {
  // Test data for 5 modules with distinguishable technical facts
  const mod1Pages = [
    { pageNumber: 1, text: 'MODULE 1: DATA COMMUNICATIONS AND TOPOLOGIES\n\nData communications system has five components: sender, receiver, transmission medium, message, and protocol. Star topology connects all devices to a central hub or switch.', wordCount: 35 },
    { pageNumber: 2, text: 'Physical Layer and Transmission Media\n\nGuided transmission media includes twisted pair cable, coaxial cable, and fiber optic cable. Unguided transmission media involves wireless radio waves.', wordCount: 30 },
  ];

  const mod2Pages = [
    { pageNumber: 3, text: 'MODULE 2: DATA LINK CONTROL AND FRAMING\n\nFraming separates message bits into distinct frames. Error detection uses Cyclic Redundancy Check (CRC) with generator polynomial arithmetic. Stop-and-Wait ARQ provides reliable flow control.', wordCount: 35 },
    { pageNumber: 4, text: 'High-Level Data Link Control (HDLC)\n\nHDLC is a bit-oriented protocol using bit stuffing with flag pattern 01111110 for transparent transmission.', wordCount: 25 },
  ];

  const mod3Pages = [
    { pageNumber: 5, text: 'MODULE 3: NETWORK LAYER AND ROUTING PROTOCOLS\n\nIPv4 addresses are 32-bit identifiers written in dotted decimal format. Subnetting uses subnet masks for address partitioning.', wordCount: 25 },
    { pageNumber: 6, text: 'Routing Algorithms: Distance Vector and Link State\n\nDistance Vector routing algorithms use the Bellman-Ford algorithm where each router shares its vector with neighbors. Link State routing uses Dijkstra algorithm to compute shortest path tree.', wordCount: 35 },
  ];

  const mod4Pages = [
    { pageNumber: 7, text: 'MODULE 4: TRANSPORT LAYER AND CONGESTION\n\nTCP 3-way handshake establishes connection using SYN, SYN-ACK, and ACK flags. TCP Reno applies slow start, congestion avoidance, fast retransmit, and fast recovery.', wordCount: 32 },
  ];

  const mod5Pages = [
    { pageNumber: 8, text: 'MODULE 5: APPLICATION LAYER PROTOCOLS\n\nDomain Name System (DNS) translates human hostnames into IP addresses. HTTP GET requests retrieve resources from web servers.', wordCount: 26 },
  ];

  const singleMod1Doc = aggregatePagesToModules(mod1Pages, 'module1.pdf');

  const multiModDoc = aggregatePagesToModules(
    [...mod1Pages, ...mod2Pages, ...mod3Pages, ...mod4Pages, ...mod5Pages],
    'complete_syllabus.pdf'
  );

  // -------------------------------------------------------------------------
  // TEST 1: EXISTING MODULE 1 REGRESSION
  // -------------------------------------------------------------------------
  await runTestCase(1, 'Existing Module 1 Regression', async () => {
    const paper = await generatePaper({
      normalizedDoc: singleMod1Doc,
      mode: 'module_practice',
      selectedModules: [1],
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert.ok(paper, 'Paper was not generated');
    assert.strictEqual(paper.selectedModules.length, 1);
    assert.strictEqual(paper.selectedModules[0], 1);
    assert.strictEqual(paper.questions.length, 2, 'Should generate Q1 and Q2 for Module 1');
    assert.strictEqual(paper.questions[0].parts.length, 3);
    assert.strictEqual(paper.questions[1].parts.length, 3);
    assert.ok(paper.label.includes('MODULE-WISE PRACTICE SET'));
    assert.strictEqual(paper.marksAttempted, 20);
    assert.strictEqual(paper.marksPrinted, 40);
  });

  // -------------------------------------------------------------------------
  // TEST 2: IA WITH MODULES 1 AND 2
  // -------------------------------------------------------------------------
  await runTestCase(2, 'IA with Modules 1 and 2', async () => {
    const docMod1and2 = aggregatePagesToModules([...mod1Pages, ...mod2Pages], 'ia_1_2.pdf');
    const paper = await generatePaper({
      normalizedDoc: docMod1and2,
      mode: 'ia',
      questionModuleMapping: {
        '3a': 2, '3b': 2, '3c': 2,
        '4a': 2, '4b': 2, '4c': 2,
      },
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert.strictEqual(paper.questions.length, 4, 'IA paper must contain 4 full questions');
    assert.strictEqual(paper.totalMarks, 50, 'IA total marks must equal 50');
    assert.strictEqual(paper.marksAttempted, 50, 'IA marks attempted must equal 50');

    // Questions 1 & 2 must strictly use Module 1
    assert.strictEqual(paper.questions[0].moduleNumber, 1);
    assert.strictEqual(paper.questions[1].moduleNumber, 1);
    paper.questions[0].parts.forEach(p => {
      assert.strictEqual(p.sourceEvidence[0].moduleNumber, 1, '1(a-c) must use Module 1');
    });
    paper.questions[1].parts.forEach(p => {
      assert.strictEqual(p.sourceEvidence[0].moduleNumber, 1, '2(a-c) must use Module 1');
    });

    // Questions 3 & 4 must strictly use Module 2
    paper.questions[2].parts.forEach(p => {
      assert.strictEqual(p.sourceEvidence[0].moduleNumber, 2, '3(a-c) must use Module 2');
    });
    paper.questions[3].parts.forEach(p => {
      assert.strictEqual(p.sourceEvidence[0].moduleNumber, 2, '4(a-c) must use Module 2');
    });
  });

  // -------------------------------------------------------------------------
  // TEST 3: IA WITH MODULES 1, 2, AND 3 (EXAMPLE B)
  // -------------------------------------------------------------------------
  await runTestCase(3, 'IA with Modules 1, 2, and 3 (Example B)', async () => {
    const docMod123 = aggregatePagesToModules([...mod1Pages, ...mod2Pages, ...mod3Pages], 'ia_123.pdf');
    const paper = await generatePaper({
      normalizedDoc: docMod123,
      mode: 'ia',
      questionModuleMapping: {
        '3a': 2,
        '3b': 2,
        '3c': 3,
        '4a': 2,
        '4b': 2,
        '4c': 3,
      },
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert.strictEqual(paper.totalMarks, 50, 'Paper total marks must equal 50');

    // Subquestions 3a, 3b must be Module 2; 3c must be Module 3
    const q3 = paper.questions.find(q => q.questionNumber === 3);
    const p3a = q3.parts.find(p => p.label === 'a');
    const p3b = q3.parts.find(p => p.label === 'b');
    const p3c = q3.parts.find(p => p.label === 'c');
    assert.strictEqual(p3a.sourceEvidence[0].moduleNumber, 2, '3(a) must use Module 2');
    assert.strictEqual(p3b.sourceEvidence[0].moduleNumber, 2, '3(b) must use Module 2');
    assert.strictEqual(p3c.sourceEvidence[0].moduleNumber, 3, '3(c) must use Module 3');

    // Subquestions 4a, 4b must be Module 2; 4c must be Module 3
    const q4 = paper.questions.find(q => q.questionNumber === 4);
    const p4a = q4.parts.find(p => p.label === 'a');
    const p4b = q4.parts.find(p => p.label === 'b');
    const p4c = q4.parts.find(p => p.label === 'c');
    assert.strictEqual(p4a.sourceEvidence[0].moduleNumber, 2, '4(a) must use Module 2');
    assert.strictEqual(p4b.sourceEvidence[0].moduleNumber, 2, '4(b) must use Module 2');
    assert.strictEqual(p4c.sourceEvidence[0].moduleNumber, 3, '4(c) must use Module 3');
  });

  // -------------------------------------------------------------------------
  // TEST 4: TEACHER EXCLUDES MODULE 3
  // -------------------------------------------------------------------------
  await runTestCase(4, 'Teacher Excludes Module 3', async () => {
    const docMod123 = aggregatePagesToModules([...mod1Pages, ...mod2Pages, ...mod3Pages], 'ia_123.pdf');
    // Module 3 is uploaded, but teacher assigns all Q3 & Q4 to Module 2
    const paper = await generatePaper({
      normalizedDoc: docMod123,
      mode: 'ia',
      questionModuleMapping: {
        '3a': 2, '3b': 2, '3c': 2,
        '4a': 2, '4b': 2, '4c': 2,
      },
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    const anyMod3 = paper.questions.some(q =>
      q.parts.some(p => p.sourceEvidence[0]?.moduleNumber === 3)
    );
    assert.strictEqual(anyMod3, false, 'No Module 3 questions may appear when excluded by teacher');
  });

  // -------------------------------------------------------------------------
  // TEST 5: PARTIALLY TAUGHT MODULE
  // -------------------------------------------------------------------------
  await runTestCase(5, 'Partially Taught Module', async () => {
    const docMod123 = aggregatePagesToModules([...mod1Pages, ...mod2Pages, ...mod3Pages], 'ia_123.pdf');
    // Teacher selects only topic 'Dijkstra' or section with 'Routing Algorithms'
    const paper = await generatePaper({
      normalizedDoc: docMod123,
      mode: 'ia',
      questionModuleMapping: {
        '3a': 2, '3b': 2, '3c': 3,
        '4a': 2, '4b': 2, '4c': 3,
      },
      taughtPortions: {
        3: {
          all: false,
          selectedTopics: ['Routing Algorithms'],
        },
      },
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    const q3c = paper.questions[2].parts.find(p => p.label === 'c');
    assert.strictEqual(q3c.sourceEvidence[0].moduleNumber, 3);
    assert.ok(
      q3c.questionText.toLowerCase().includes('routing') ||
      q3c.sourceEvidence[0].topic.toLowerCase().includes('routing'),
      'Must use only the taught topic from Module 3'
    );
  });

  // -------------------------------------------------------------------------
  // TEST 6: MISSING MODULE
  // -------------------------------------------------------------------------
  await runTestCase(6, 'Missing Module', async () => {
    // Only Module 1 & 2 uploaded; teacher attempts to assign 3(c) to Module 3
    const docMod1and2 = aggregatePagesToModules([...mod1Pages, ...mod2Pages], 'ia_12.pdf');
    let threw = false;

    try {
      await generatePaper({
        normalizedDoc: docMod1and2,
        mode: 'ia',
        questionModuleMapping: {
          '3a': 2, '3b': 2, '3c': 3,
          '4a': 2, '4b': 2, '4c': 2,
        },
        allowOfflineFallback: true,
        offlineOnly: true,
      });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Missing notes for Module 3'), `Error should identify missing Module 3: ${err.message}`);
    }

    assert.ok(threw, 'Should block generation when assigned module notes are missing');
  });

  // -------------------------------------------------------------------------
  // TEST 7: INVALID IA MARKS (TOTAL = 48)
  // -------------------------------------------------------------------------
  await runTestCase(7, 'Invalid IA Marks', async () => {
    const docMod1and2 = aggregatePagesToModules([...mod1Pages, ...mod2Pages], 'ia_12.pdf');
    let threw = false;

    try {
      await generatePaper({
        normalizedDoc: docMod1and2,
        mode: 'ia',
        marksConfig: {
          totalMarks: 48, // Invalid total
        },
        allowOfflineFallback: true,
        offlineOnly: true,
      });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('expected exactly 50 marks') || err.message.includes('48'), `Error should specify marks discrepancy: ${err.message}`);
    }

    assert.ok(threw, 'Should reject generation when IA marks total 48');
  });

  // -------------------------------------------------------------------------
  // TEST 8: VALID IA MARKS (TOTAL = 50)
  // -------------------------------------------------------------------------
  await runTestCase(8, 'Valid IA Marks', async () => {
    const docMod1and2 = aggregatePagesToModules([...mod1Pages, ...mod2Pages], 'ia_12.pdf');
    const paper = await generatePaper({
      normalizedDoc: docMod1and2,
      mode: 'ia',
      marksConfig: {
        totalMarks: 50,
      },
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert.ok(paper, 'Generation should succeed for valid 50 marks');
    assert.strictEqual(paper.totalMarks, 50);
  });

  // -------------------------------------------------------------------------
  // TEST 9: FINAL EXAMINATION (ALL 5 MODULES)
  // -------------------------------------------------------------------------
  await runTestCase(9, 'Final Examination', async () => {
    const paper = await generatePaper({
      normalizedDoc: multiModDoc,
      mode: 'full_exam',
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert.strictEqual(paper.questions.length, 10, 'Full exam must contain 10 questions (2 per module)');
    assert.strictEqual(paper.marksAttempted, 100, 'Attempted marks must equal 100');
    assert.strictEqual(paper.marksPrinted, 200, 'Printed marks must equal 200');

    // Verify 2 questions per module (alternatives Set A and Set B) totaling 20 marks each
    for (let m = 1; m <= 5; m++) {
      const modQs = paper.questions.filter(q => q.moduleNumber === m);
      assert.strictEqual(modQs.length, 2, `Module ${m} must have 2 alternative questions`);
      assert.strictEqual(modQs[0].totalMarks, 20, `Module ${m} Q1 total marks must be 20`);
      assert.strictEqual(modQs[1].totalMarks, 20, `Module ${m} Q2 total marks must be 20`);
    }
  });

  // -------------------------------------------------------------------------
  // TEST 10: MISSING FINAL MODULE (MISSING MODULE 4)
  // -------------------------------------------------------------------------
  await runTestCase(10, 'Missing Final Module', async () => {
    const docMissingMod4 = aggregatePagesToModules(
      [...mod1Pages, ...mod2Pages, ...mod3Pages, ...mod5Pages],
      'no_mod4.pdf'
    );

    let threw = false;
    try {
      await generatePaper({
        normalizedDoc: docMissingMod4,
        mode: 'full_exam',
        allowOfflineFallback: true,
        offlineOnly: true,
      });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('Module 4'), `Error message must identify Module 4: ${err.message}`);
    }

    assert.ok(threw, 'Final exam must be blocked when Module 4 is missing');
  });

  // -------------------------------------------------------------------------
  // TEST 11: MODULE SOURCE ISOLATION
  // -------------------------------------------------------------------------
  await runTestCase(11, 'Module Source Isolation', async () => {
    // Generate IA paper where Question 3 subquestions use Module 3
    const paper = await generatePaper({
      normalizedDoc: multiModDoc,
      mode: 'ia',
      questionModuleMapping: {
        '3a': 3, '3b': 3, '3c': 3,
        '4a': 3, '4b': 3, '4c': 3,
      },
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    const q3 = paper.questions.find(q => q.questionNumber === 3);
    for (const part of q3.parts) {
      assert.strictEqual(part.sourceEvidence[0].moduleNumber, 3, 'Evidence module must be 3');
      // Verify no mention of Module 1 components (sender, receiver, hub)
      const qLower = part.questionText.toLowerCase();
      assert.ok(!qLower.includes('sender, receiver'), 'Must not leak Module 1 text into Module 3 questions');
    }
  });

  // -------------------------------------------------------------------------
  // TEST 12: STALE SOURCE CACHE
  // -------------------------------------------------------------------------
  await runTestCase(12, 'Stale Source Cache', async () => {
    invalidateCache();

    // Initial Module 2 notes
    let currentDoc = aggregatePagesToModules([...mod1Pages, ...mod2Pages], 'syllabus.pdf');
    const paper1 = await generatePaper({
      normalizedDoc: currentDoc,
      mode: 'ia',
      questionModuleMapping: { '3a': 2, '3b': 2, '3c': 2, '4a': 2, '4b': 2, '4c': 2 },
      allowOfflineFallback: true,
      offlineOnly: true,
    });
    assert.ok(paper1.questions[2].parts[0].questionText.length > 0);

    // Replace Module 2 notes with new distinct content
    const newMod2Data = {
      moduleNumber: 2,
      moduleTitle: 'Advanced Data Link Control and Sliding Windows',
      sections: [
        {
          sectionId: 'sec-m2-new-1',
          heading: 'Selective Repeat ARQ and Go-Back-N Protocol',
          sourceText: 'Selective Repeat ARQ retransmits only corrupted frames using independent receiver buffers.',
          pageNumbers: [10],
          chunks: [
            {
              chunkId: 'chk-sr-1',
              sectionId: 'sec-m2-new-1',
              heading: 'Selective Repeat ARQ Protocol',
              text: 'Selective Repeat ARQ retransmits only corrupted frames using independent receiver buffers.',
              pageNumbers: [10],
            },
          ],
        },
      ],
      totalWords: 35,
    };

    const updatedDoc = addOrUpdateModule(currentDoc, newMod2Data);
    assert.ok(updatedDoc.modules.find(m => m.moduleNumber === 2).contentVersion);

    // Generate again with updated document
    const paper2 = await generatePaper({
      normalizedDoc: updatedDoc,
      mode: 'ia',
      questionModuleMapping: { '3a': 2, '3b': 2, '3c': 2, '4a': 2, '4b': 2, '4c': 2 },
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    const q3Part = paper2.questions[2].parts[0];
    assert.strictEqual(q3Part.sourceEvidence[0].moduleNumber, 2);
    assert.ok(
      q3Part.questionText.includes('Selective Repeat') || q3Part.sourceEvidence[0].topic.includes('Selective Repeat'),
      'New generation must use the new Module 2 notes rather than stale cache'
    );
  });

  // -------------------------------------------------------------------------
  // TEST 13: MCQ SOURCE VALIDATION
  // -------------------------------------------------------------------------
  await runTestCase(13, 'MCQ Source Validation', async () => {
    // Generate MCQs from Modules 2 and 3 only
    const mcqSet = await generateMCQs({
      normalizedDoc: multiModDoc,
      count: 6,
      selectedModules: [2, 3],
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert.strictEqual(mcqSet.mcqs.length, 6);
    for (const mcq of mcqSet.mcqs) {
      assert.ok([2, 3].includes(mcq.moduleNumber), `MCQ module ${mcq.moduleNumber} must be either 2 or 3`);
      assert.notStrictEqual(mcq.moduleNumber, 1, 'MCQ must not use unselected Module 1');
      assert.notStrictEqual(mcq.moduleNumber, 4, 'MCQ must not use unselected Module 4');
      assert.notStrictEqual(mcq.moduleNumber, 5, 'MCQ must not use unselected Module 5');
    }
  });

  // -------------------------------------------------------------------------
  // TEST 14: DUPLICATE QUESTIONS
  // -------------------------------------------------------------------------
  await runTestCase(14, 'Duplicate Questions', async () => {
    const paper = await generatePaper({
      normalizedDoc: multiModDoc,
      mode: 'full_exam',
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    const allPartTexts = paper.questions.flatMap(q => q.parts.map(p => p.questionText.trim()));
    const uniqueTexts = new Set(allPartTexts);
    assert.strictEqual(allPartTexts.length, uniqueTexts.size, 'All generated subquestions must be unique with zero duplicate stems');
  });

  // -------------------------------------------------------------------------
  // TEST 15: GENERATION FAILURE (SIMULATE AI API ERROR)
  // -------------------------------------------------------------------------
  await runTestCase(15, 'Generation Failure', async () => {
    // Document with sufficient notes so it proceeds to the Groq AI call
    const sufficientNotesDoc = aggregatePagesToModules([
      {
        pageNumber: 1,
        text: 'MODULE 1: INTRODUCTION TO COMPUTER NETWORKS AND ARCHITECTURES\n\n' +
              'Data communications refers to the exchange of data between two devices via some form of transmission medium such as a wire cable. ' +
              'For data communications to occur, the communicating devices must be part of a communication system made up of a combination of hardware and software. ' +
              'The effectiveness of a data communications system depends on four fundamental characteristics: delivery, accuracy, timeliness, and jitter. ' +
              'A data communications system has five components: Message, Sender, Receiver, Transmission medium, and Protocol. ' +
              'Network topologies define the geometric representation of how links and nodes are arranged, including mesh, star, bus, and ring topologies. ' +
              'In mesh topology every device has a dedicated point-to-point link to every other device, offering high privacy and fault tolerance.',
        wordCount: 160,
      },
    ], 'mod1_full.pdf');

    // Temporarily stub groqService to throw an error without offline fallback
    const original = {
      isConfigured: groqService.isConfigured,
      generateFullQuestionAI: groqService.generateFullQuestionAI,
      generateSubpartQuestionAI: groqService.generateSubpartQuestionAI,
    };
    const mockFailure = async () => { throw new Error('Simulated provider failure'); };
    groqService.isConfigured = () => true;
    groqService.generateFullQuestionAI = mockFailure;
    groqService.generateSubpartQuestionAI = mockFailure;

    let caughtError = false;
    try {
      await generatePaper({
        normalizedDoc: sufficientNotesDoc,
        mode: 'module_practice',
        selectedModules: [1],
        allowOfflineFallback: false, // Strict mode: no silent fallbacks
      });
    } catch (err) {
      caughtError = true;
      assert.strictEqual(err.code, 'AI_GENERATION_FAILED');
      assert.strictEqual(err.status, 503);
    } finally {
      // Restore original method
      Object.assign(groqService, original);
    }

    assert.ok(caughtError, 'Simulated API failure must be raised and report error');
  });

  console.log('\n================================================================');
  console.log(`MASTER SPECIFICATION TEST RESULTS: ${passedTests} / ${totalTests} PASSED`);
  console.log('================================================================');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
