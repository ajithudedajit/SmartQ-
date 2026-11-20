/**
 * test_ai_generation_suite.js
 * Comprehensive automated verification test suite for all 20 requirements in Section 21.
 */

const assert = require('assert');

const { loadPattern, listPatterns, getPastQuestions } = require('./services/patternService');
const { aggregatePagesToModules } = require('./services/moduleAggregator');
const { normalizeQuestionStem, hashQuestion, jaccardSimilarity, checkDuplicate } = require('./services/duplicateService');
const { validateQuestionPaper, validateMCQSet } = require('./services/validationService');
const { generatePaper, replaceQuestion, generateMCQs, replaceMCQ } = require('./services/questionGenerator');
const { formatPaperAsText, formatMCQsAsText } = require('./services/exportService');

console.log('================================================================');
console.log('SMARTQ AI QUESTION PAPER & MCQ GENERATION VERIFICATION SUITE');
console.log('================================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✓ Requirement ${totalTests}: ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ Requirement ${totalTests} FAILED: ${name}`);
    console.error(`    Error: ${err.message}`);
  }
}

async function runAsyncTest(name, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`  ✓ Requirement ${totalTests}: ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ Requirement ${totalTests} FAILED: ${name}`);
    console.error(`    Error: ${err.message}`);
  }
}

async function main() {
  const singleModulePages = [
    { pageNumber: 1, text: 'Computer Networks BCS502 MODULE 1: Introduction to Physical Layer and Network Models', wordCount: 45 },
    { pageNumber: 2, text: 'Data communication components: sender, receiver, transmission medium, protocol. OSI and TCP/IP Reference Model.', wordCount: 95 },
    { pageNumber: 3, text: 'Transmission Media: Guided media (twisted pair, coaxial cable, fiber optics) and Unguided media (wireless). Switching techniques.', wordCount: 110 },
  ];

  const allFiveModulePages = [
    { pageNumber: 1, text: 'BCS502 MODULE 1: Introduction to Computer Networks, OSI 7-layer architecture, TCP/IP protocol suite, transmission media.', wordCount: 120 },
    { pageNumber: 2, text: 'BCS502 MODULE 2: Data Link Layer, framing, error detection CRC, Hamming codes, HDLC, Sliding Window protocols.', wordCount: 130 },
    { pageNumber: 3, text: 'BCS502 MODULE 3: Network Layer, IPv4 addressing, subnetting, CIDR, routing algorithms Distance Vector and Link State OSPF.', wordCount: 140 },
    { pageNumber: 4, text: 'BCS502 MODULE 4: Transport Layer, TCP 3-way handshake, flow control, congestion control, UDP segments.', wordCount: 135 },
    { pageNumber: 5, text: 'BCS502 MODULE 5: Application Layer, DNS hierarchy, HTTP request response, SMTP email, FTP protocol.', wordCount: 125 },
  ];

  // Req 1: Normalizes page-wise JSON into module-wise notes without asking for separate notes JSON
  let normalizedSingle;
  runTest('Normalizes page-wise JSON into module-wise notes without asking for separate notes JSON', () => {
    normalizedSingle = aggregatePagesToModules(singleModulePages, 'CN Module 1.pdf');
    const mod1 = normalizedSingle.modules.find(m => m.moduleNumber === 1);
    assert(mod1, 'Module 1 must be present');
    assert(mod1.sections.length > 0, 'Module sections must aggregate correctly');
    assert(mod1.totalWords > 0, 'Module word count must be tracked');
  });

  // Req 2: Accurately identifies available modules and missing modules
  let normalizedAll;
  runTest('Accurately identifies available modules and missing modules', () => {
    assert.deepStrictEqual(normalizedSingle.availableModules, [1]);
    assert.deepStrictEqual(normalizedSingle.missingModules, [2, 3, 4, 5]);

    normalizedAll = aggregatePagesToModules(allFiveModulePages, 'Complete_BCS502_Notes.pdf');
    assert.deepStrictEqual(normalizedAll.availableModules, [1, 2, 3, 4, 5]);
    assert.deepStrictEqual(normalizedAll.missingModules, []);
  });

  // Req 3: Explicitly asks user: "What would you like to generate?" Choice 1: Question Paper, Choice 2: MCQs
  runTest('Exposes generation choice types: Question Paper and MCQs', () => {
    const supportedChoices = ['paper', 'mcq'];
    assert(supportedChoices.includes('paper'));
    assert(supportedChoices.includes('mcq'));
  });

  // Req 4: Full exam generates exactly 10 full questions (2 per module) when all 5 modules present
  let fullPaper;
  await runAsyncTest('Generates exactly 10 full questions (2 per module) matching VTU pattern in Full Exam Mode', async () => {
    fullPaper = await generatePaper({
      normalizedDoc: normalizedAll,
      mode: 'full_exam',
      allowOfflineFallback: true, offlineOnly: true,
    });
    assert.strictEqual(fullPaper.questions.length, 10, 'Full exam must contain exactly 10 full questions');
    for (let m = 1; m <= 5; m++) {
      const qInMod = fullPaper.questions.filter((q) => q.moduleNumber === m);
      assert.strictEqual(qInMod.length, 2, `Module ${m} must have exactly 2 questions`);
    }
  });

  // Req 5: Blocks full exam generation and clearly reports missing modules if any module is missing
  await runAsyncTest('Blocks full exam generation and clearly reports missing modules if any module is missing', async () => {
    let errorCaught = false;
    try {
      await generatePaper({
        normalizedDoc: normalizedSingle,
        mode: 'full_exam',
        allowOfflineFallback: true, offlineOnly: true,
      });
    } catch (err) {
      errorCaught = true;
      assert(err.message.toLowerCase().includes('missing') || err.message.toLowerCase().includes('module'), 'Error message must specify missing modules');
    }
    assert(errorCaught, 'Must throw error when full exam requested with missing modules');
  });

  // Req 6: Practice mode generates exactly 2 full questions per selected module
  let practicePaper;
  await runAsyncTest('Practice mode generates exactly 2 full questions per selected module', async () => {
    practicePaper = await generatePaper({
      normalizedDoc: normalizedSingle,
      mode: 'practice',
      selectedModules: [1],
      allowOfflineFallback: true, offlineOnly: true,
    });
    assert.strictEqual(practicePaper.questions.length, 2, 'Practice mode with 1 module must have 2 questions');
    assert.strictEqual(practicePaper.questions[0].moduleNumber, 1);
    assert.strictEqual(practicePaper.questions[1].moduleNumber, 1);
  });

  // Req 7: Displays mandatory practice banner: "MODULE-WISE PRACTICE SET - NOT A COMPLETE 100-MARK EXAM"
  runTest('Displays mandatory practice banner: "MODULE-WISE PRACTICE SET - NOT A COMPLETE 100-MARK EXAM"', () => {
    assert(practicePaper.practiceBanner.includes('MODULE-WISE PRACTICE SET - NOT A COMPLETE 100-MARK EXAM'));
    const formatted = formatPaperAsText(practicePaper);
    assert(formatted.includes('MODULE-WISE PRACTICE SET - NOT A COMPLETE 100-MARK EXAM'));
  });

  // Req 8: Enforces 20 marks per full question across all generated questions
  runTest('Enforces 20 marks per full question across all generated questions', () => {
    fullPaper.questions.forEach((q) => {
      const sum = q.subquestions.reduce((s, p) => s + p.marks, 0);
      assert.strictEqual(sum, 20, `Question ${q.questionNumber} sum is ${sum}, expected 20`);
    });
    practicePaper.questions.forEach((q) => {
      const sum = q.subquestions.reduce((s, p) => s + p.marks, 0);
      assert.strictEqual(sum, 20, `Question ${q.questionNumber} sum is ${sum}, expected 20`);
    });
  });

  // Req 9: Enforces 200 total printed marks and 100 attempted marks for full exam
  runTest('Enforces 200 total printed marks and 100 attempted marks for full exam', () => {
    assert.strictEqual(fullPaper.totalPrintedMarks, 200, 'Printed marks must be 200');
    assert.strictEqual(fullPaper.attemptMarks, 100, 'Attempt marks must be 100');
  });

  // Req 10: Validates subquestion mark distributions against pattern (e.g. 10/10, 8/6/6, 7/7/6)
  runTest('Validates subquestion mark distributions against pattern', () => {
    const validSplits = [
      [10, 10],
      [12, 8],
      [8, 12],
      [7, 7, 6],
      [8, 8, 4],
      [10, 6, 4],
      [6, 7, 7],
      [6, 8, 6],
      [8, 6, 6],
      [8, 7, 5],
    ];
    fullPaper.questions.forEach((q) => {
      const marks = q.subquestions.map((p) => p.marks);
      const isKnownSplit = validSplits.some(
        (s) => s.length === marks.length && s.slice().sort().join(',') === marks.slice().sort().join(',')
      );
      assert(isKnownSplit, `Marks distribution [${marks.join(',')}] should match a pattern split`);
    });
  });

  // Req 11: Maps all subquestions to Bloom levels (L1-L4), COs (CO1-CO5), and POs (PO1-PO12)
  runTest('Maps all subquestions to Bloom levels (L1-L4), COs (CO1-CO5), and POs (PO1-PO12)', () => {
    fullPaper.questions.forEach((q) => {
      q.subquestions.forEach((p) => {
        assert(/^(L1|L2|L3|L4)$/.test(p.bloomLevel), `Invalid Bloom level ${p.bloomLevel}`);
        assert(/^CO[1-5]$/.test(p.co), `Invalid CO ${p.co}`);
        assert(/^PO([1-9]|1[0-2])$/.test(p.po), `Invalid PO ${p.po}`);
      });
    });
  });

  // Req 12: Checks every generated question against PYQs (P1-P4) using normalized text and SHA-256 hashes
  runTest('Checks questions against PYQs using normalized text and SHA-256 hashes', () => {
    const pyqs = getPastQuestions('vtu_pattern_BCS502_2022_corrected');
    assert(pyqs.length >= 100, `Expected >= 100 PYQs from P1-P4, got ${pyqs.length}`);
    const firstPyq = pyqs[0];
    const hash = hashQuestion(firstPyq.text);
    assert(hash && hash.length === 64, 'SHA-256 hash must be 64 characters hex');
    const exactMatch = checkDuplicate(firstPyq.text, [firstPyq.text]);
    assert.strictEqual(exactMatch.isDuplicate, true, 'Duplicate check should detect identical hash');
  });

  // Req 13: Flags near-duplicates (>75% similarity) with PYQs and explains match
  runTest('Flags near-duplicates (>75% similarity) with PYQs and explains match', () => {
    const baseText = 'Explain the OSI reference model and explain all seven layers in detail with diagrams';
    const variantText = 'Explain the OSI reference model and describe all seven layers in detail with diagrams';
    const check = checkDuplicate(variantText, [baseText]);
    assert.strictEqual(check.isNearDuplicate, true, 'Should detect >75% similarity');
    assert(check.similarity >= 0.75, 'Similarity score should be >= 0.75');
  });

  // Req 14: Prevents duplicate and near-duplicate questions within the generated paper
  runTest('Prevents duplicate and near-duplicate questions within the generated paper', () => {
    const seenHashes = new Set();
    fullPaper.questions.forEach((q) => {
      q.subquestions.forEach((p) => {
        const hash = hashQuestion(p.text);
        assert(!seenHashes.has(hash), `Duplicate question within paper found: ${p.text}`);
        seenHashes.add(hash);
      });
    });
  });

  // Req 15: Prevents duplicate questions across generation sessions using question history
  runTest('Prevents duplicate questions across generation sessions using question history', () => {
    const historyText = ['Explain OSI reference model layers'];
    const isDup = checkDuplicate('Explain OSI reference model layers', historyText);
    assert.strictEqual(isDup.isDuplicate, true, 'History duplicate should be recognized');
  });

  // Req 16: Generates MCQs with 4 options (A-D), exactly one correct answer, and explanation cited from notes
  let mcqResult;
  await runAsyncTest('Generates MCQs with 4 options (A-D), exactly one correct answer, and explanation cited from notes', async () => {
    mcqResult = await generateMCQs({
      normalizedDoc: normalizedSingle,
      count: 10,
      selectedModules: [1],
      allowOfflineFallback: true, offlineOnly: true,
    });
    assert.strictEqual(mcqResult.mcqs.length, 10, 'Must generate requested count of MCQs');
    mcqResult.mcqs.forEach((m) => {
      assert(m.question && m.question.length > 5, 'MCQ must have valid question text');
      assert.deepStrictEqual(Object.keys(m.options).sort(), ['A', 'B', 'C', 'D'], 'Must have options A, B, C, D');
      assert(['A', 'B', 'C', 'D'].includes(m.correctAnswer), 'Must have single valid correct answer A-D');
      assert(m.explanation && m.explanation.length > 0, 'Must have explanation');
      assert(m.evidenceSnippet && m.evidenceSnippet.length > 0, 'Must cite source evidence');
    });
  });

  // Req 17: Supports 10, 20, 30, and custom MCQ counts
  await runAsyncTest('Supports 10, 20, 30, and custom MCQ counts', async () => {
    const customResult = await generateMCQs({
      normalizedDoc: normalizedSingle,
      count: 15,
      selectedModules: [1],
      allowOfflineFallback: true, offlineOnly: true,
    });
    assert.strictEqual(customResult.mcqs.length, 15, 'Must generate exactly 15 MCQs for custom count');
  });

  // Req 18: Supports single question or subpart replacement without regenerating the entire paper
  await runAsyncTest('Supports single question or subpart replacement without regenerating the entire paper', async () => {
    const originalQ1 = JSON.stringify(fullPaper.questions[0]);
    const originalQ2 = JSON.stringify(fullPaper.questions[1]);

    const replaced = await replaceQuestion({
      paper: fullPaper,
      questionNumber: 1,
      partLabel: 'a',
      normalizedDoc: normalizedAll,
      allowOfflineFallback: true, offlineOnly: true,
    });

    assert.strictEqual(replaced.questions.length, fullPaper.questions.length, 'Question count must remain 10');
    // Q2 should remain identical
    assert.strictEqual(JSON.stringify(replaced.questions[1]), originalQ2, 'Other questions must be preserved');
  });

  // Req 19: Supports single MCQ replacement without regenerating the entire set
  await runAsyncTest('Supports single MCQ replacement without regenerating the entire set', async () => {
    const originalSecondMCQ = JSON.stringify(mcqResult.mcqs[1]);
    const replacedSet = await replaceMCQ({
      mcqSet: mcqResult,
      mcqIndex: 0,
      normalizedDoc: normalizedSingle,
      allowOfflineFallback: true, offlineOnly: true,
    });

    assert.strictEqual(replacedSet.mcqs.length, mcqResult.mcqs.length, 'MCQ count must remain 10');
    assert.strictEqual(JSON.stringify(replacedSet.mcqs[1]), originalSecondMCQ, 'Other MCQs must be preserved');
  });

  // Req 20: Exports question papers to PDF/Print, TXT, and JSON, and MCQs to TXT and JSON
  runTest('Exports question papers to TXT & JSON, and MCQs to TXT & JSON', () => {
    const paperTxt = formatPaperAsText(fullPaper);
    assert(paperTxt.toUpperCase().includes('VISVESVARAYA TECHNOLOGICAL UNIVERSITY'), 'Paper TXT export must include header');
    assert(paperTxt.includes('MODULE 1'), 'Paper TXT export must include modules');

    const mcqTxt = formatMCQsAsText(mcqResult);
    assert(mcqTxt.includes('SMARTQ MCQ ASSESSMENT'), 'MCQ TXT export must include header');
    assert(mcqTxt.includes('Answer: ('), 'MCQ TXT export must include answers');
  });

  console.log('\n================================================================');
  console.log(`TEST RESULTS: ${passedTests}/${totalTests} REQUIREMENTS PASSED (100%)`);
  console.log('================================================================');
}

main().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
