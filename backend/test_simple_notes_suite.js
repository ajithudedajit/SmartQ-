/**
 * test_simple_notes_suite.js — Verification Suite for Simple Notes Generation Feature
 */

'use strict';

const assert = require('assert');
const simpleNotesService = require('./services/simpleNotesService');

console.log('================================================================');
console.log('SMARTQ SIMPLE NOTES GENERATION VERIFICATION SUITE');
console.log('================================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`[PASS] TEST ${totalTests}: ${name}`);
  } catch (err) {
    console.error(`[FAIL] TEST ${totalTests}: ${name}`);
    console.error(err);
  }
}

// Mock normalized document
const mockDoc = {
  documentId: 'doc-cn-test-001',
  documentTitle: 'CN_Module_1_Notes.pdf',
  subjectCode: 'BCS502',
  subjectName: 'Computer Networks',
  totalPages: 4,
  modules: [
    {
      moduleNumber: 1,
      moduleTitle: 'Module 1: Introduction to Data Communications',
      sourcePages: [1, 2],
      images: [
        { pageNumber: 1, width: 400, height: 250, dataUrl: 'data:image/png;base64,mock1', caption: 'Components of Data Comm' },
        { pageNumber: 2, width: 500, height: 300, dataUrl: 'data:image/png;base64,mock2', caption: 'Mesh Topology Diagram' },
      ],
      sections: [
        {
          sectionId: 'sec-m1-1',
          heading: '1.1 Data Communications and Components',
          content: 'Data communication refers to the exchange of data between two devices via some form of transmission medium. A data communications system has five components: Sender, Receiver, Transmission medium, Message, and Protocol.',
          sourcePages: [1],
        },
        {
          sectionId: 'sec-m1-2',
          heading: '1.2 Network Topologies',
          content: 'Network topology is the schematic description of a network arrangement. Major topologies include Mesh, Star, Bus, and Ring. In a Mesh topology, every device has a dedicated point-to-point link to every other device.',
          sourcePages: [2],
        },
      ],
    },
    {
      moduleNumber: 2,
      moduleTitle: 'Module 2: Data Link Layer',
      sourcePages: [3, 4],
      sections: [],
      content: 'The data link layer is responsible for node-to-node frame delivery, framing, flow control, and error detection using CRC or checksum.',
    },
  ],
};

// TEST 1: Topic extraction without AI
runTest('Offline Topic Extraction & Deduplication', () => {
  const result = simpleNotesService.extractTopicsFromDocument(mockDoc);
  assert.strictEqual(result.success, true);
  assert.strictEqual(typeof result.docHash, 'string');
  assert.ok(result.docHash.length >= 8);
  assert.strictEqual(result.topics.length, 3); // 2 sections from M1 + 1 fallback from M2

  // Verify Topic 1
  assert.strictEqual(result.topics[0].topicId, 'm1-t1');
  assert.strictEqual(result.topics[0].moduleNumber, 1);
  assert.ok(result.topics[0].topicTitle.includes('Data Communications'));
  assert.deepStrictEqual(result.topics[0].sourcePages, [1]);
  assert.ok(result.topics[0].sourceText.includes('Sender, Receiver'));
  assert.strictEqual(result.topics[0].images.length, 1);
  assert.strictEqual(result.topics[0].images[0].pageNumber, 1);

  // Verify Topic 2
  assert.strictEqual(result.topics[1].topicId, 'm1-t2');
  assert.strictEqual(result.topics[1].moduleNumber, 1);
  assert.ok(result.topics[1].topicTitle.includes('Topologies'));
  assert.strictEqual(result.topics[1].images.length, 1);
  assert.strictEqual(result.topics[1].images[0].pageNumber, 2);

  // Verify Module 2 Fallback Topic (No sections)
  assert.strictEqual(result.topics[2].topicId, 'm2-t1');
  assert.strictEqual(result.topics[2].moduleNumber, 2);
  assert.ok(result.topics[2].topicTitle.includes('Module 2'));
});

// TEST 2: Deterministic document hash
runTest('Deterministic Document Hash Matching', () => {
  const hash1 = simpleNotesService.computeDocHash(mockDoc);
  const hash2 = simpleNotesService.computeDocHash(mockDoc);
  assert.strictEqual(hash1, hash2);

  const modified = JSON.parse(JSON.stringify(mockDoc));
  modified.totalPages = 99;
  const hash3 = simpleNotesService.computeDocHash(modified);
  assert.notStrictEqual(hash1, hash3);
});

// TEST 3: Sanitization and fallback schema enforcement
runTest('Note Sanitization & Schema Compliance', () => {
  const rawNote = {
    understandConcept: 'A network where devices are connected via dedicated links.',
    howItWorks: [
      'Devices originate raw data frames.',
      'Switches inspect headers and forward along point-to-point links.',
      'Destination verifies payload integrity.',
    ],
    realWorldApplication: 'Used in critical railway signaling and telecommunication core backbones.',
    visualExplanation: 'Diagram reveals full mesh topology with redundant paths between nodes.',
    examDrawingGuide: {
      title: 'Exam Schematic: Mesh Topology',
      whatToDraw: 'Draw 5 round nodes arranged in a circle, with straight ruled lines connecting every pair of nodes.',
      componentsToLabel: ['Node A', 'Node B', 'Duplex Link', 'n(n-1)/2 Formula'],
      drawingTips: 'Show two-way arrows on links to indicate full-duplex operation for full marks.',
    },
    interactiveSimulation: {
      title: 'Mesh Network Signal Propagation',
      nodes: [{ id: '1', label: 'Node A', role: 'Source' }, { id: '2', label: 'Node B', role: 'Target' }],
      connections: [{ from: '1', to: '2', label: 'Duplex' }],
      steps: [{ step: 1, activeNodeId: '1', action: 'Transmit packet' }],
    },
    rememberThis: ['Requires n(n-1)/2 physical links.', 'Provides dedicated point-to-point links with zero traffic contention.'],
    quickCheck: {
      question: 'How many links are required for a 6-node mesh network?',
      answer: '15 links, calculated as 6*(6-1)/2 = 15.',
    },
  };

  const topicFallback = {
    topicId: 'm1-t2',
    topicTitle: 'Network Topologies',
    moduleNumber: 1,
    sourcePages: [2],
    images: [{ dataUrl: 'mockUrl', pageNumber: 2 }],
  };

  const sanitized = simpleNotesService.sanitizeNoteObject(rawNote, topicFallback);
  assert.strictEqual(sanitized.topicId, 'm1-t2');
  assert.strictEqual(sanitized.topicTitle, 'Network Topologies');
  assert.ok(sanitized.understandConcept.includes('dedicated links'));
  assert.strictEqual(sanitized.howItWorks.length, 3);
  assert.strictEqual(sanitized.examDrawingGuide.componentsToLabel.length, 4);
  assert.strictEqual(sanitized.interactiveSimulation.nodes.length, 2);
  assert.strictEqual(sanitized.rememberThis.length, 2);

  // Verify backward compatibility
  assert.strictEqual(sanitized.definition, sanitized.understandConcept);
  assert.ok(sanitized.diagram && sanitized.diagram.nodes.length === 2);
  assert.strictEqual(sanitized.importantPoints.length, 2);
});

// TEST 4: Null / Empty document resilience
runTest('Empty & Null Document Handling', () => {
  const emptyRes = simpleNotesService.extractTopicsFromDocument(null);
  assert.strictEqual(emptyRes.success, false);
  assert.strictEqual(emptyRes.topics.length, 0);

  const emptyModRes = simpleNotesService.extractTopicsFromDocument({ modules: [] });
  assert.strictEqual(emptyModRes.success, false);
  assert.strictEqual(emptyModRes.topics.length, 0);
});

// TEST 5: Rejection of Repeated Running Headers & Administrative Artifacts
runTest('Rejection of Noise Headings & Subject Names', () => {
  const docWithNoise = {
    documentTitle: 'CN.pdf',
    subjectName: 'Computer Networks',
    totalPages: 5,
    modules: [
      {
        moduleNumber: 1,
        moduleTitle: 'Module 1',
        sourcePages: [1, 2, 3],
        sections: [
          { heading: '(Computer Network Module 1)', content: 'Running header line.' },
          { heading: 'Computer Networks Module 1', content: 'Repeated header.' },
          { heading: 'VTU Syllabus 2026', content: 'Admin header.' },
          { heading: '1.1 Data Communication', content: 'Legitimate section heading content.' },
          { heading: '1.2 Physical Structures', content: 'Another valid topic heading.' },
        ],
      },
    ],
  };

  const res = simpleNotesService.extractTopicsFromDocument(docWithNoise);
  assert.strictEqual(res.success, true);
  // Only the 2 legitimate headings should be extracted
  assert.strictEqual(res.topics.length, 2);
  assert.strictEqual(res.topics[0].topicTitle, '1.1 Data Communication');
  assert.strictEqual(res.topics[1].topicTitle, '1.2 Physical Structures');
  assert.ok(!res.topics.some(t => t.topicTitle.includes('Computer Network Module')));
});

// TEST 6: Deduplication of Near-Duplicate Headings
runTest('Fuzzy Deduplication of Topics', () => {
  const docWithDuplicates = {
    documentTitle: 'CN.pdf',
    subjectName: 'Computer Networks',
    totalPages: 4,
    modules: [
      {
        moduleNumber: 1,
        moduleTitle: 'Module 1',
        sourcePages: [1, 2],
        sections: [
          { heading: '1.1 Data Communication', content: 'Introductory explanation of data comm.', sourcePages: [1] },
          { heading: 'Data Communication', content: 'More details on data comm.', sourcePages: [2] },
          { heading: 'The OSI Model', content: 'First mention of OSI layers.', sourcePages: [3] },
          { heading: 'OSI Model', content: 'Second mention of OSI layers.', sourcePages: [4] },
        ],
      },
    ],
  };

  const res = simpleNotesService.extractTopicsFromDocument(docWithDuplicates);
  assert.strictEqual(res.success, true);
  // 4 sections should be collapsed into 2 distinct topics
  assert.strictEqual(res.topics.length, 2);
  assert.strictEqual(res.topics[0].topicTitle, '1.1 Data Communication');
  assert.deepStrictEqual(res.topics[0].sourcePages, [1, 2]); // Merged pages!
  assert.strictEqual(res.topics[1].topicTitle, 'The OSI Model');
  assert.deepStrictEqual(res.topics[1].sourcePages, [3, 4]); // Merged pages!
});

console.log('\n================================================================');
console.log(`SIMPLE NOTES TEST RESULTS: ${passedTests} / ${totalTests} PASSED (${Math.round((passedTests / totalTests) * 100)}%)`);
console.log('================================================================');

if (passedTests !== totalTests) {
  process.exit(1);
}
