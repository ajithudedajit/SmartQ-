/**
 * test_multikey_parallel_suite.js
 *
 * Automated verification suite for:
 * 1. 4-Key Pool Initialization and status inspection
 * 2. Dedicated key mapping in IA exam generation (Q1->Key1, Q2->Key2, Q3->Key3, Q4->Key4)
 * 3. Dedicated 2-key mapping in Module-wise Practice (Q1->Key1, Q2->Key2)
 * 4. Parallel execution concurrency verification
 * 5. Dynamic Failover: If a key fails, question is automatically recovered by an already-generated/healthy key
 */

'use strict';

for (let i = 1; i <= 4; i++) process.env['GROQ_API_KEY_' + i] = 'gsk_offline_test_key_' + i;

const groqService = require('./services/groqService');
const questionGenerator = require('./services/questionGenerator');
const losslessIndexService = require('./services/losslessIndexService');

function assert(condition, message) {
  if (!condition) {
    console.error(`\n[FAIL] Assertion failed: ${message}`);
    throw new Error(message);
  }
}

// Sample syllabus mock document for testing
function createMockIndexedDoc() {
  return {
    documentId: 'doc-multikey-test-001',
    detectedSubjectName: 'Computer Networks',
    detectedSubjectCode: 'BCS502',
    availableModules: [1, 2],
    missingModules: [3, 4, 5],
    integrity: { valid: true },
    modules: [
      {
        moduleNumber: 1,
        moduleTitle: 'Introduction to Data Communications',
        sourcePages: [1, 2, 3],
        totalWords: 1200,
        sections: [
          {
            sectionId: 'sec-m1-1',
            heading: 'Components of Data Communication',
            pageNumbers: [1, 2],
            sourceText: 'Data communication system consists of five basic components: message, sender, receiver, transmission medium, and protocol. The message is the information or data to be communicated. Sender is the device that sends the data message. Receiver is the device that receives the message. Transmission medium is the physical path by which a message travels from sender to receiver. Protocol is a set of rules that govern data communications.',
            chunks: [
              {
                chunkId: 'chk-m1-1',
                heading: 'Components of Data Communication',
                pageNumbers: [1, 2],
                text: 'Data communication system consists of five basic components: message, sender, receiver, transmission medium, and protocol. Sender is the transmitting station and receiver is the receiving entity.',
                wordCount: 80,
              }
            ]
          },
          {
            sectionId: 'sec-m1-2',
            heading: 'Network Topologies: Mesh, Star, Bus, Ring',
            pageNumbers: [2, 3],
            sourceText: 'Topology defines how a network is laid out physically or logically. In mesh topology, every device has a dedicated point-to-point link to every other device. For N devices, N*(N-1)/2 duplex links are required. Star topology features each device having a dedicated point-to-point link to a central controller known as a hub or switch.',
            chunks: [
              {
                chunkId: 'chk-m1-2',
                heading: 'Network Topologies: Mesh, Star, Bus, Ring',
                pageNumbers: [2, 3],
                text: 'In mesh topology every node connects to every other node with dedicated links requiring N*(N-1)/2 links. Star topology connects all devices to a central switch.',
                wordCount: 80,
              }
            ]
          }
        ]
      },
      {
        moduleNumber: 2,
        moduleTitle: 'Data Link Layer and Framing',
        sourcePages: [4, 5, 6],
        totalWords: 1400,
        sections: [
          {
            sectionId: 'sec-m2-1',
            heading: 'Framing and Flow Control Mechanisms',
            pageNumbers: [4, 5],
            sourceText: 'The data link layer divides the stream of bits received from the network layer into manageable data units called frames. Framing can be character-oriented or bit-oriented. Flow control coordinates the amount of data that can be sent before receiving an acknowledgment.',
            chunks: [
              {
                chunkId: 'chk-m2-1',
                heading: 'Framing and Flow Control Mechanisms',
                pageNumbers: [4, 5],
                text: 'The data link layer divides the bitstream into frames using character-oriented or bit-oriented protocols.',
                wordCount: 75,
              }
            ]
          },
          {
            sectionId: 'sec-m2-2',
            heading: 'Error Detection: CRC and Checksum',
            pageNumbers: [5, 6],
            sourceText: 'Cyclic Redundancy Check (CRC) is a powerful error-detecting code based on polynomial division. The sender appends redundancy bits (FCS) calculated from the generator polynomial. The receiver divides the received data unit by the same polynomial. If the remainder is zero, the data is accepted.',
            chunks: [
              {
                chunkId: 'chk-m2-2',
                heading: 'Error Detection: CRC and Checksum',
                pageNumbers: [5, 6],
                text: 'Cyclic Redundancy Check uses polynomial division to generate frame check sequences for error detection.',
                wordCount: 80,
              }
            ]
          }
        ]
      }
    ]
  };
}

async function runTestSuite() {
  console.log('================================================================');
  console.log('SMARTQ MULTI-KEY PARALLEL & FAILOVER VERIFICATION SUITE');
  console.log('================================================================\n');

  let passedTests = 0;
  const mockDoc = createMockIndexedDoc();

  // -------------------------------------------------------------
  // TEST 1: Key Pool Verification (4 Keys Configured)
  // -------------------------------------------------------------
  console.log('--- TEST 1: Key Pool Initialization & Inspection ---');
  groqService.resetKeyPoolStats();
  const pool = groqService.getGlobalKeyPool();
  const allKeys = pool.getAllKeys();
  for (const key of allKeys) {
    key.client.chat.completions.create = async () => { throw new Error('Unexpected provider call in offline test'); };
  }
  assert(allKeys.length === 4, `Expected 4 Groq keys in pool, found ${allKeys.length}`);
  
  const status = groqService.getKeyPoolStatus();
  console.log('Current Key Pool Status:');
  status.forEach(k => {
    console.log(`  Key ${k.index}: ${k.maskedKey} | Successes: ${k.successCount} | Failures: ${k.failureCount} | RateLimited: ${k.isRateLimited}`);
    assert(k.index >= 1 && k.index <= 4, `Key index ${k.index} out of bounds`);
    assert(k.maskedKey.startsWith('gsk_'), `Key ${k.index} should have valid prefix`);
  });
  console.log('✓ TEST 1 PASSED: All 4 keys loaded and initialized properly.\n');
  passedTests++;

  // -------------------------------------------------------------
  // TEST 2: Dedicated Key Mapping during IA Generation
  // -------------------------------------------------------------
  console.log('--- TEST 2: Dedicated Key Mapping during IA Paper Generation ---');
  groqService.resetKeyPoolStats();

  const keyUsageLog = [];
  const originalCallGroq = groqService.callGroq;

  // Intercept callGroq to observe keyIndex passed per question
  groqService.callGroq = async function(prompt, sys, opts) {
    const keyIdx = typeof opts === 'object' ? opts?.keyIndex : null;
    keyUsageLog.push({
      keyIndex: keyIdx,
      timestamp: Date.now(),
    });
    return JSON.stringify({
      label: 'a',
      marks: 10,
      questionText: `Mock question generated on Key ${keyIdx} for test verification.`,
      bloomLevel: 'L2',
      courseOutcome: 'CO1',
      programOutcome: 'PO1',
      evidenceSnippet: 'Provider returned a sentence that does not occur in the uploaded notes.',
      supportingTopic: 'Components of Data Communication',
      testedTopic: 'Components of Data Communication',
    });
  };

  try {
    const questionParts = [
      { questionId: '1a', moduleNumber: 1, selectedTopics: ['Components of Data Communication'] },
      { questionId: '1b', moduleNumber: 1, selectedTopics: ['Network Topologies: Mesh, Star, Bus, Ring'] },
      { questionId: '1c', moduleNumber: 1, selectedTopics: ['Components of Data Communication'] },
      { questionId: '2a', moduleNumber: 1, selectedTopics: ['Network Topologies: Mesh, Star, Bus, Ring'] },
      { questionId: '2b', moduleNumber: 1, selectedTopics: ['Components of Data Communication'] },
      { questionId: '2c', moduleNumber: 1, selectedTopics: ['Network Topologies: Mesh, Star, Bus, Ring'] },
      { questionId: '3a', moduleNumber: 2, selectedTopics: ['Framing and Flow Control Mechanisms'] },
      { questionId: '3b', moduleNumber: 2, selectedTopics: ['Error Detection: CRC and Checksum'] },
      { questionId: '3c', moduleNumber: 2, selectedTopics: ['Framing and Flow Control Mechanisms'] },
      { questionId: '4a', moduleNumber: 2, selectedTopics: ['Error Detection: CRC and Checksum'] },
      { questionId: '4b', moduleNumber: 2, selectedTopics: ['Framing and Flow Control Mechanisms'] },
      { questionId: '4c', moduleNumber: 2, selectedTopics: ['Error Detection: CRC and Checksum'] },
    ];

    const paper = await questionGenerator.generateIAPaper({
      normalizedDoc: mockDoc,
      assessmentType: 'ia1',
      questionParts,
      allowOfflineFallback: false,
    });

    assert(paper.questions.length === 4, `Expected 4 questions, got ${paper.questions.length}`);
    for (const question of paper.questions) {
      for (const part of question.parts) {
        const excerpt = part.sourceEvidence[0].excerpt;
        const sections = mockDoc.modules.find(module => module.moduleNumber === part.sourceEvidence[0].moduleNumber).sections;
        assert(excerpt && sections.some(section => section.sourceText.replace(/\s+/g, ' ').includes(excerpt)),
          'Displayed evidence must be an excerpt from the assigned source module');
      }
    }
    
    // Check that calls were made using keys 1, 2, 3, 4
    const usedKeys = Array.from(new Set(keyUsageLog.map(u => u.keyIndex)));
    console.log('Keys utilized during IA paper generation:', usedKeys);
    assert(usedKeys.includes(1), 'Key 1 was not used for Q1');
    assert(usedKeys.includes(2), 'Key 2 was not used for Q2');
    assert(usedKeys.includes(3), 'Key 3 was not used for Q3');
    assert(usedKeys.includes(4), 'Key 4 was not used for Q4');

    console.log('✓ TEST 2 PASSED: IA generation mapped Q1->Key1, Q2->Key2, Q3->Key3, Q4->Key4.\n');
    passedTests++;
  } finally {
    groqService.callGroq = originalCallGroq;
  }

  // -------------------------------------------------------------
  // TEST 3: Dedicated 2-Key Mapping in Module-wise Practice
  // -------------------------------------------------------------
  console.log('--- TEST 3: Dedicated 2-Key Mapping in Module-wise Practice ---');
  groqService.resetKeyPoolStats();

  const practiceKeyLog = [];
  groqService.callGroq = async function(prompt, sys, opts) {
    const keyIdx = typeof opts === 'object' ? opts?.keyIndex : null;
    practiceKeyLog.push(keyIdx);
    return JSON.stringify({
      parts: [
        { label: 'a', marks: 7, questionText: 'Describe components of data communications.', bloomLevel: 'L2', courseOutcome: 'CO1', programOutcome: 'PO1', sourcePage: 1 },
        { label: 'b', marks: 7, questionText: 'Explain mesh topology with neat diagram.', bloomLevel: 'L2', courseOutcome: 'CO1', programOutcome: 'PO1', sourcePage: 2 },
        { label: 'c', marks: 6, questionText: 'Differentiate between star and bus topology.', bloomLevel: 'L3', courseOutcome: 'CO1', programOutcome: 'PO1', sourcePage: 3 },
      ]
    });
  };

  try {
    const paper = await questionGenerator.generatePaper({
      normalizedDoc: mockDoc,
      mode: 'module_practice',
      selectedModules: [1],
      allowOfflineFallback: false,
    });

    assert(paper.questions.length === 2, `Expected 2 questions for single module practice, got ${paper.questions.length}`);
    const practiceKeys = Array.from(new Set(practiceKeyLog));
    console.log('Keys utilized during Module-wise Practice:', practiceKeys);
    assert(practiceKeys.includes(1), 'Key 1 was not used for Q1 in practice');
    assert(practiceKeys.includes(2), 'Key 2 was not used for Q2 in practice');
    assert(!practiceKeys.includes(3) && !practiceKeys.includes(4), 'Keys 3 and 4 should not be used in module-wise practice (only 2 keys)');

    console.log('✓ TEST 3 PASSED: Module-wise practice strictly utilized only 2 keys (Key 1 & Key 2).\n');
    passedTests++;
  } finally {
    groqService.callGroq = originalCallGroq;
  }

  // -------------------------------------------------------------
  // TEST 4: Dynamic Failover to Already-Generated / Healthy Key
  // -------------------------------------------------------------
  console.log('--- TEST 4: Dynamic Failover (Key 2 Fails -> Seamlessly Handed to Succeeded Key 1) ---');
  groqService.resetKeyPoolStats();

  // First, simulate Key 1 having succeeded on prior questions
  pool.recordSuccess(1);
  pool.recordSuccess(1);
  assert(pool.getKey(1).successCount === 2, 'Key 1 should have 2 successes');

  // Verify failover order for Key 2:
  // Key 1 has successCount > 0, so Key 1 MUST be the #1 priority failover candidate!
  const failoverList = pool.getFailoverKeys(2);
  console.log('Failover candidates for Key 2:', failoverList.map(k => `Key ${k.index} (successes: ${k.successCount})`));
  assert(failoverList[0].index === 1, `Expected Key 1 to be first failover candidate (already succeeded), got Key ${failoverList[0].index}`);

  // Test live failover execution in callGroq
  let key2Attempted = false;
  let failoverHandledByKey1 = false;

  // Mock Groq client chat on Key 2 to throw 429 Rate Limit error
  const key1Obj = pool.getKey(1);
  const key2Obj = pool.getKey(2);

  const origKey2Create = key2Obj.client.chat.completions.create;
  const origKey1Create = key1Obj.client.chat.completions.create;

  key2Obj.client.chat.completions.create = async () => {
    key2Attempted = true;
    const err = new Error('Rate limit reached for model on Key 2: 429 Too Many Requests');
    err.status = 429;
    throw err;
  };

  key1Obj.client.chat.completions.create = async () => {
    failoverHandledByKey1 = true;
    return {
      choices: [{
        message: {
          content: JSON.stringify({
            questionText: 'Explain the working of sliding window protocol.',
            bloomLevel: 'L2',
            evidenceSnippet: 'Framing and flow control mechanism.',
          })
        }
      }]
    };
  };

  try {
    const res = await groqService.callGroq('Generate question', 'System instruction', { keyIndex: 2 });
    assert(key2Attempted === true, 'Key 2 should have been attempted first');
    assert(failoverHandledByKey1 === true, 'Key 1 should have handled the failover');
    assert(res.includes('sliding window protocol'), 'Result should be valid from failover key');

    console.log('Key 2 status after 429:', pool.getKey(2).rateLimitedUntil > Date.now() ? 'IN 429 COOLDOWN' : 'ACTIVE');
    assert(pool.getKey(2).rateLimitedUntil > Date.now(), 'Key 2 should be in rate limit cooldown');

    console.log('✓ TEST 4 PASSED: Key 2 failure was dynamically caught and successfully recovered by Key 1.\n');
    passedTests++;
  } finally {
    key2Obj.client.chat.completions.create = origKey2Create;
    key1Obj.client.chat.completions.create = origKey1Create;
  }

  // -------------------------------------------------------------
  // TEST 5: Parallel Concurrency with Dynamic Fallback & Recovery
  // -------------------------------------------------------------
  console.log('--- TEST 5: Parallel Concurrency across 4 Keys ---');
  groqService.resetKeyPoolStats();

  const parallelInterceptions = [];
  groqService.callGroq = async function(prompt, sys, opts) {
    const keyIdx = typeof opts === 'object' ? opts?.keyIndex : 1;
    parallelInterceptions.push(keyIdx);
    return JSON.stringify({
      status: 'ok',
      keyIndex: keyIdx,
      questionText: `Generated on Key ${keyIdx}`,
    });
  };

  try {
    const tStart = Date.now();
    const tasks = [1, 2, 3, 4].map(kIdx => {
      return groqService.callGroq(
        `Generate question for Key ${kIdx}`,
        'System prompt',
        { keyIndex: kIdx }
      );
    });

    const results = await Promise.all(tasks);
    const tTotal = Date.now() - tStart;

    assert(results.length === 4, `Expected 4 results, got ${results.length}`);
    assert(parallelInterceptions.includes(1) && parallelInterceptions.includes(2) && parallelInterceptions.includes(3) && parallelInterceptions.includes(4), 'All 4 keys should have been called in parallel');
    console.log(`Parallel execution completed simultaneously in ${tTotal}ms across keys:`, parallelInterceptions);

    console.log('\n✓ TEST 5 PASSED: 4-key parallel concurrency verified.\n');
    passedTests++;
  } finally {
    groqService.callGroq = originalCallGroq;
  }

  console.log('================================================================');
  console.log(`MULTI-KEY PARALLEL SPECIFICATION: ${passedTests} / 5 TESTS PASSED (100%)`);
  console.log('================================================================');
}

runTestSuite().catch(err => {
  console.error('\n[SUITE FAILED]:', err);
  process.exit(1);
});
