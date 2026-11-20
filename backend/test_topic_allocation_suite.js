/**
 * test_topic_allocation_suite.js
 *
 * Automated Test Suite for VTU Internal Assessment Module Allocation & Topic Selection:
 *
 * IA-1:
 * - TEST 1: Upload Modules 1 and 2 -> Q1 & Q2 Module 1, Q3 & Q4 Module 2
 * - TEST 2: Upload Modules 1, 2 and 3; select Module 2 Only for Q3 & Q4 -> Q1 & Q2 Module 1, Q3 & Q4 Module 2
 * - TEST 3: Upload Modules 1, 2 and 3; select Combination of Module 2 and Module 3 -> Q1 & Q2 Module 1, Q3 & Q4 independent Module 2/3
 * - TEST 4: Select Module 3 for Q3(a), Module 2 for Q3(b), Module 3 for Q3(c) -> topics from selected module only
 *
 * IA-2:
 * - TEST 5: Upload Modules 4 and 5 -> Q1 & Q2 Module 4, Q3 & Q4 Module 5
 * - TEST 6: Upload Modules 3, 4 and 5; select Module 4 Only for Q1 & Q2 -> Q1 & Q2 Module 4, Q3 & Q4 Module 5
 * - TEST 7: Upload Modules 3, 4 and 5; select Combination of Module 3 and Module 4 -> Q1 & Q2 independent Module 3/4, Q3 & Q4 Module 5 only
 *
 * Boundaries, Security & Grounding:
 * - TEST 8: Try selecting a topic from an unauthorized module -> Backend rejects request
 * - TEST 9: Try generating without selecting a topic for one sub-question -> Generation blocked with clear message
 * - TEST 10: Select a topic with insufficient source material -> Insufficient-content response, no hallucination
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

const assert = require('assert');
const questionGenerator = require('./services/questionGenerator');
const allocationService = require('./services/allocationService');
const validationService = require('./services/validationService');
const retrievalService = require('./services/retrievalService');

// Build mock document with 5 complete modules
function createComprehensiveMockDoc(includedModules = [1, 2, 3, 4, 5]) {
  const allModules = [
    {
      moduleNumber: 1,
      moduleTitle: 'Module 1: Introduction to Data Communications and Networks',
      sourcePages: [1, 2, 3],
      totalWords: 750,
      topics: [
        'Data Communications Components',
        'Physical Network Topologies',
        'Transmission Media and Modes',
      ],
      sections: [
        {
          sectionId: 'sec-m1-1',
          heading: 'Data Communications Components',
          pageNumbers: [1],
          sourceText:
            'Data communication refers to the exchange of data between two devices via some form of transmission medium. A data communications system has five components: Message, Sender, Receiver, Transmission medium, and Protocol. The message is the information or data to be communicated. The sender is the device that sends the data message, such as a computer or workstation. The receiver is the device that receives the message, such as a server or printer. The transmission medium is the physical path by which a message travels from sender to receiver. A protocol is a set of rules that governs data communications.',
          chunks: [
            {
              chunkId: 'chk-m1-1',
              sectionId: 'sec-m1-1',
              heading: 'Data Communications Components',
              pageNumbers: [1],
              text: 'Data communication components: message, sender, receiver, medium, protocol.',
            },
          ],
        },
        {
          sectionId: 'sec-m1-2',
          heading: 'Physical Network Topologies',
          pageNumbers: [2],
          sourceText:
            'A network topology is the topological structure of a network and may be depicted physically or logically. Common physical topologies include Mesh, Star, Bus, and Ring. In a mesh topology, every device has a dedicated point-to-point link to every other device, offering high fault tolerance and privacy but high cabling cost. In a star topology, each device has a dedicated point-to-point link only to a central controller known as a hub or switch, making installation easy and cost effective. In a bus topology, one long cable acts as a backbone to link all the devices in a network.',
          chunks: [
            {
              chunkId: 'chk-m1-2',
              sectionId: 'sec-m1-2',
              heading: 'Physical Network Topologies',
              pageNumbers: [2],
              text: 'Network physical topologies: Mesh, Star, Bus, and Ring topologies and characteristics.',
            },
          ],
        },
        {
          sectionId: 'sec-m1-3',
          heading: 'Transmission Media and Modes',
          pageNumbers: [3],
          sourceText:
            'Transmission media are located below the physical layer and are directly controlled by the physical layer. Guided media include twisted-pair cable, coaxial cable, and fiber-optic cable. Unguided media transport electromagnetic waves without using a physical conductor, often referred to as wireless communication. Transmission modes include simplex (unidirectional), half-duplex (both directions but one at a time), and full-duplex (both directions simultaneously).',
          chunks: [
            {
              chunkId: 'chk-m1-3',
              sectionId: 'sec-m1-3',
              heading: 'Transmission Media and Modes',
              pageNumbers: [3],
              text: 'Guided and unguided transmission media, simplex, half-duplex, full-duplex modes.',
            },
          ],
        },
      ],
    },
    {
      moduleNumber: 2,
      moduleTitle: 'Module 2: Data Link Layer and Medium Access Control',
      sourcePages: [4, 5, 6],
      totalWords: 800,
      topics: [
        'Data Link Layer Framing Methods',
        'Error Detection CRC and Checksum',
        'Sliding Window Flow Control Protocols',
      ],
      sections: [
        {
          sectionId: 'sec-m2-1',
          heading: 'Data Link Layer Framing Methods',
          pageNumbers: [4],
          sourceText:
            'The data link layer divides the stream of bits received from the network layer into manageable data units called frames. Framing separates a message from one source to a destination, or from other messages to other destinations, by adding a sender address and a destination address. Framing methods include Character Count, Byte Stuffing with flag bytes, and Bit Stuffing with flag bits (01111110) where a 0 is stuffed after five consecutive 1s.',
          chunks: [
            {
              chunkId: 'chk-m2-1',
              sectionId: 'sec-m2-1',
              heading: 'Data Link Layer Framing Methods',
              pageNumbers: [4],
              text: 'Framing methods: character count, byte stuffing, and bit stuffing with 01111110 flag patterns.',
            },
          ],
        },
        {
          sectionId: 'sec-m2-2',
          heading: 'Error Detection CRC and Checksum',
          pageNumbers: [5],
          sourceText:
            'Error detection uses the concept of redundancy by adding extra bits for detecting errors at the destination. The Cyclic Redundancy Check (CRC) is based on binary division using a predefined generator polynomial. The checksum algorithm computes the one complement sum of 16-bit words and appends the complement. If no errors occur during transmission, the receiver calculates the checksum over all words including the checksum and obtains all zeros.',
          chunks: [
            {
              chunkId: 'chk-m2-2',
              sectionId: 'sec-m2-2',
              heading: 'Error Detection CRC and Checksum',
              pageNumbers: [5],
              text: 'Cyclic redundancy check CRC generator polynomial and internet checksum algorithms.',
            },
          ],
        },
        {
          sectionId: 'sec-m2-3',
          heading: 'Sliding Window Flow Control Protocols',
          pageNumbers: [6],
          sourceText:
            'Flow control coordinates the amount of data that can be sent before receiving an acknowledgment. In Stop-and-Wait ARQ, the sender sends one frame, stops until it receives confirmation from the receiver, and then sends the next frame. In Go-Back-N ARQ, several frames can be sent before receiving acknowledgments, with a window size of 2^m - 1. In Selective Repeat ARQ, only damaged or lost frames are retransmitted, with a window size of 2^(m-1).',
          chunks: [
            {
              chunkId: 'chk-m2-3',
              sectionId: 'sec-m2-3',
              heading: 'Sliding Window Flow Control Protocols',
              pageNumbers: [6],
              text: 'Stop and wait ARQ, Go Back N ARQ, and Selective Repeat ARQ sliding window mechanisms.',
            },
          ],
        },
      ],
    },
    {
      moduleNumber: 3,
      moduleTitle: 'Module 3: Network Layer and Routing Algorithms',
      sourcePages: [7, 8],
      totalWords: 750,
      topics: [
        'Distance Vector Routing Algorithm',
        'Link State Routing Algorithm',
        'IPv4 Addressing and Subnetting',
      ],
      sections: [
        {
          sectionId: 'sec-m3-1',
          heading: 'Distance Vector Routing Algorithm',
          pageNumbers: [7],
          sourceText:
            'In Distance Vector Routing, each node shares its routing table with its immediate neighbors periodically. It uses the Bellman-Ford algorithm to compute the shortest paths. Key challenges include the count-to-infinity problem and slow convergence after link failures. Split horizon and poison reverse are techniques employed to mitigate routing loops and accelerate network stability.',
          chunks: [
            {
              chunkId: 'chk-m3-1',
              sectionId: 'sec-m3-1',
              heading: 'Distance Vector Routing Algorithm',
              pageNumbers: [7],
              text: 'Distance vector routing, Bellman Ford algorithm, count to infinity problem, and split horizon.',
            },
          ],
        },
        {
          sectionId: 'sec-m3-2',
          heading: 'Link State Routing Algorithm',
          pageNumbers: [8],
          sourceText:
            'Link State Routing gives every router a complete map of the network topology. Each router discovers its neighbors, measures delay or cost to each neighbor, constructs a link-state packet (LSP), and floods it reliably to all routers. Routers then use Dijkstra algorithm to compute the shortest path tree to every destination.',
          chunks: [
            {
              chunkId: 'chk-m3-2',
              sectionId: 'sec-m3-2',
              heading: 'Link State Routing Algorithm',
              pageNumbers: [8],
              text: 'Link state routing, Dijkstra shortest path algorithm, reliable flooding, and link state packets.',
            },
          ],
        },
      ],
    },
    {
      moduleNumber: 4,
      moduleTitle: 'Module 4: Transport Layer Protocols and Congestion Control',
      sourcePages: [9, 10],
      totalWords: 800,
      topics: [
        'TCP Three-Way Handshake Connection Establishment',
        'TCP Congestion Control Mechanisms',
      ],
      sections: [
        {
          sectionId: 'sec-m4-1',
          heading: 'TCP Three-Way Handshake Connection Establishment',
          pageNumbers: [9],
          sourceText:
            'The Transmission Control Protocol (TCP) provides reliable, connection-oriented, full-duplex stream delivery. TCP connection establishment uses a three-way handshake: the client sends a SYN segment with an initial sequence number (ISN); the server responds with a SYN+ACK segment acknowledging the client SYN and providing its own ISN; finally, the client sends an ACK segment confirming the server SYN.',
          chunks: [
            {
              chunkId: 'chk-m4-1',
              sectionId: 'sec-m4-1',
              heading: 'TCP Three-Way Handshake Connection Establishment',
              pageNumbers: [9],
              text: 'TCP connection establishment: three way handshake SYN, SYN-ACK, and ACK segments.',
            },
          ],
        },
        {
          sectionId: 'sec-m4-2',
          heading: 'TCP Congestion Control Mechanisms',
          pageNumbers: [10],
          sourceText:
            'TCP congestion control prevents network collapse using four intertwined algorithms: Slow Start, Congestion Avoidance, Fast Retransmit, and Fast Recovery. In Slow Start, the congestion window (cwnd) begins at 1 MSS and doubles every RTT until ssthresh. In Congestion Avoidance, cwnd increases linearly by 1 MSS per RTT. Fast Retransmit triggers after three duplicate ACKs without waiting for a retransmission timer expiry.',
          chunks: [
            {
              chunkId: 'chk-m4-2',
              sectionId: 'sec-m4-2',
              heading: 'TCP Congestion Control Mechanisms',
              pageNumbers: [10],
              text: 'TCP congestion control: slow start, congestion avoidance, fast retransmit, and fast recovery.',
            },
          ],
        },
      ],
    },
    {
      moduleNumber: 5,
      moduleTitle: 'Module 5: Application Layer Services and Protocols',
      sourcePages: [11, 12],
      totalWords: 700,
      topics: [
        'Domain Name System Architecture',
        'HTTP and Web Caching Architecture',
      ],
      sections: [
        {
          sectionId: 'sec-m5-1',
          heading: 'Domain Name System Architecture',
          pageNumbers: [11],
          sourceText:
            'The Domain Name System (DNS) is an application layer directory service that translates human-readable hostnames into IP addresses. It employs a hierarchical distributed database comprising Root DNS servers, Top-Level Domain (TLD) servers, and Authoritative DNS servers. Resolution can be recursive or iterative. DNS resource records include Type A (IPv4), Type AAAA (IPv6), CNAME (canonical alias), and MX (mail exchange).',
          chunks: [
            {
              chunkId: 'chk-m5-1',
              sectionId: 'sec-m5-1',
              heading: 'Domain Name System Architecture',
              pageNumbers: [11],
              text: 'Domain name system DNS: hierarchical root, TLD, authoritative servers, A, CNAME, MX records.',
            },
          ],
        },
        {
          sectionId: 'sec-m5-2',
          heading: 'HTTP and Web Caching Architecture',
          pageNumbers: [12],
          sourceText:
            'The Hypertext Transfer Protocol (HTTP) is the foundation of data communication on the World Wide Web. HTTP is a stateless client-server protocol operating over TCP port 80. HTTP methods include GET, POST, PUT, DELETE, and HEAD. Web caching and conditional GET requests with If-Modified-Since and ETag headers dramatically reduce client latency and backbone bandwidth consumption.',
          chunks: [
            {
              chunkId: 'chk-m5-2',
              sectionId: 'sec-m5-2',
              heading: 'HTTP and Web Caching Architecture',
              pageNumbers: [12],
              text: 'Hypertext transfer protocol HTTP methods GET, POST, conditional GET, and web caching proxy.',
            },
          ],
        },
      ],
    },
  ];

  const filtered = allModules.filter((m) => includedModules.includes(m.moduleNumber));
  const availableModules = filtered.map((m) => m.moduleNumber);

  return {
    documentId: 'doc-vtu-academic-spec-001',
    documentTitle: 'Computer_Networks_BCS502_VTU.pdf',
    detectedSubjectName: 'Computer Networks',
    detectedSubjectCode: 'BCS502',
    availableModules,
    missingModules: [1, 2, 3, 4, 5].filter((m) => !availableModules.includes(m)),
    modules: filtered,
    integrity: { valid: true },
  };
}

async function runTestSuite() {
  console.log('================================================================');
  console.log('SMARTQ VTU INTERNAL ASSESSMENT TOPIC ALLOCATION TEST SUITE');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function recordPass(testName) {
    passed++;
    console.log(`[PASS] ${testName}`);
  }

  function recordFail(testName, err) {
    failed++;
    console.error(`[FAIL] ${testName}:`, err.message || err);
  }

  // -------------------------------------------------------------
  // TEST 1: IA-1 Case 1: Upload Modules 1 and 2
  // Expected: Q1 and Q2 -> Module 1; Q3 and Q4 -> Module 2
  // -------------------------------------------------------------
  try {
    const docM1M2 = createComprehensiveMockDoc([1, 2]);
    const config = allocationService.getAllocationConfig('ia1', docM1M2.availableModules);
    assert.strictEqual(config.valid, true, 'IA-1 with M1 and M2 must be valid');
    assert.strictEqual(config.allocationCase, 'CASE_1_MODULES_1_2', 'Must be CASE_1_MODULES_1_2');
    assert.strictEqual(config.hasModeSelection, false, 'Case 1 must have no mode selection');

    // Verify 4 questions
    assert.strictEqual(config.questions.length, 4, 'Must have 4 questions');
    const [q1, q2, q3, q4] = config.questions;
    assert.deepStrictEqual(q1.allowedModules, [1], 'Q1 must be Module 1');
    assert.deepStrictEqual(q2.allowedModules, [1], 'Q2 must be Module 1');
    assert.deepStrictEqual(q3.allowedModules, [2], 'Q3 must be Module 2');
    assert.deepStrictEqual(q4.allowedModules, [2], 'Q4 must be Module 2');

    // Run generation with all 12 sub-questions
    const questionParts = [
      { questionId: '1a', questionNumber: 1, partLabel: 'a', moduleNumber: 1, selectedTopics: ['Data Communications Components'], marks: 10 },
      { questionId: '1b', questionNumber: 1, partLabel: 'b', moduleNumber: 1, selectedTopics: ['Physical Network Topologies'], marks: 10 },
      { questionId: '1c', questionNumber: 1, partLabel: 'c', moduleNumber: 1, selectedTopics: ['Transmission Media and Modes'], marks: 5 },
      { questionId: '2a', questionNumber: 2, partLabel: 'a', moduleNumber: 1, selectedTopics: ['Data Communications Components'], marks: 10 },
      { questionId: '2b', questionNumber: 2, partLabel: 'b', moduleNumber: 1, selectedTopics: ['Physical Network Topologies'], marks: 10 },
      { questionId: '2c', questionNumber: 2, partLabel: 'c', moduleNumber: 1, selectedTopics: ['Transmission Media and Modes'], marks: 5 },
      { questionId: '3a', questionNumber: 3, partLabel: 'a', moduleNumber: 2, selectedTopics: ['Data Link Layer Framing Methods'], marks: 10 },
      { questionId: '3b', questionNumber: 3, partLabel: 'b', moduleNumber: 2, selectedTopics: ['Error Detection CRC and Checksum'], marks: 10 },
      { questionId: '3c', questionNumber: 3, partLabel: 'c', moduleNumber: 2, selectedTopics: ['Sliding Window Flow Control Protocols'], marks: 5 },
      { questionId: '4a', questionNumber: 4, partLabel: 'a', moduleNumber: 2, selectedTopics: ['Data Link Layer Framing Methods'], marks: 10 },
      { questionId: '4b', questionNumber: 4, partLabel: 'b', moduleNumber: 2, selectedTopics: ['Error Detection CRC and Checksum'], marks: 10 },
      { questionId: '4c', questionNumber: 4, partLabel: 'c', moduleNumber: 2, selectedTopics: ['Sliding Window Flow Control Protocols'], marks: 5 },
    ];

    const paper = await questionGenerator.generatePaper({
      normalizedDoc: docM1M2,
      assessmentType: 'ia1',
      questionParts,
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert.strictEqual(paper.questions.length, 4, 'Must generate 4 questions');
    assert.strictEqual(paper.questions[0].parts[0].provenance?.moduleNumber, 1);
    assert.strictEqual(paper.questions[1].parts[0].provenance?.moduleNumber, 1);
    assert.strictEqual(paper.questions[2].parts[0].provenance?.moduleNumber, 2);
    assert.strictEqual(paper.questions[3].parts[0].provenance?.moduleNumber, 2);

    recordPass('TEST 1: Upload Modules 1 and 2 (Q1/Q2 -> M1, Q3/Q4 -> M2)');
  } catch (err) {
    recordFail('TEST 1: Upload Modules 1 and 2', err);
  }

  // -------------------------------------------------------------
  // TEST 2: IA-1 Case 2: Upload Modules 1, 2 and 3; Select Module 2 Only for Q3 & Q4
  // Expected: Q1 and Q2 -> Module 1; Q3 and Q4 -> Module 2
  // -------------------------------------------------------------
  try {
    const docM1M2M3 = createComprehensiveMockDoc([1, 2, 3]);
    const config = allocationService.getAllocationConfig('ia1', docM1M2M3.availableModules, {
      allocationMode: 'module_2_only',
    });

    assert.strictEqual(config.valid, true);
    assert.strictEqual(config.allocationCase, 'CASE_2_MODULES_1_2_3');
    assert.strictEqual(config.hasModeSelection, true);
    assert.strictEqual(config.selectedMode, 'module_2_only');

    const [q1, q2, q3, q4] = config.questions;
    assert.deepStrictEqual(q1.allowedModules, [1]);
    assert.deepStrictEqual(q2.allowedModules, [1]);
    assert.deepStrictEqual(q3.allowedModules, [2]);
    assert.deepStrictEqual(q4.allowedModules, [2]);

    recordPass('TEST 2: Upload Modules 1, 2, 3 with Module 2 Only (Q1/Q2 -> M1, Q3/Q4 -> M2)');
  } catch (err) {
    recordFail('TEST 2: Upload Modules 1, 2, 3 with Module 2 Only', err);
  }

  // -------------------------------------------------------------
  // TEST 3: IA-1 Case 2: Upload Modules 1, 2 and 3; Select Combination Mode
  // Expected: Q1/Q2 -> M1; each sub-question in Q3 and Q4 can independently select M2 or M3
  // -------------------------------------------------------------
  try {
    const docM1M2M3 = createComprehensiveMockDoc([1, 2, 3]);
    const config = allocationService.getAllocationConfig('ia1', docM1M2M3.availableModules, {
      allocationMode: 'combination_2_3',
    });

    assert.strictEqual(config.valid, true);
    assert.strictEqual(config.selectedMode, 'combination_2_3');
    const [q1, q2, q3, q4] = config.questions;
    assert.deepStrictEqual(q1.allowedModules, [1]);
    assert.deepStrictEqual(q2.allowedModules, [1]);
    assert.deepStrictEqual(q3.allowedModules, [2, 3]);
    assert.deepStrictEqual(q4.allowedModules, [2, 3]);
    assert.deepStrictEqual(q3.parts[0].selectableModules, [2, 3]);
    assert.deepStrictEqual(q4.parts[2].selectableModules, [2, 3]);

    recordPass('TEST 3: Upload Modules 1, 2, 3 with Combination Mode (Q1/Q2 -> M1, Q3/Q4 independent M2 or M3)');
  } catch (err) {
    recordFail('TEST 3: Upload Modules 1, 2, 3 with Combination Mode', err);
  }

  // -------------------------------------------------------------
  // TEST 4: Select Module 3 for Q3(a), Module 2 for Q3(b), and Module 3 for Q3(c)
  // Expected: Each sub-question displays topics from its selected module only
  // -------------------------------------------------------------
  try {
    const docM1M2M3 = createComprehensiveMockDoc([1, 2, 3]);
    const q3aTopics = allocationService.getTopicsForAllowedModules(docM1M2M3, [3]);
    const q3bTopics = allocationService.getTopicsForAllowedModules(docM1M2M3, [2]);
    const q3cTopics = allocationService.getTopicsForAllowedModules(docM1M2M3, [3]);

    assert(q3aTopics.every(t => t.moduleNumber === 3), 'Q3(a) topics must only be from Module 3');
    assert(q3bTopics.every(t => t.moduleNumber === 2), 'Q3(b) topics must only be from Module 2');
    assert(q3cTopics.every(t => t.moduleNumber === 3), 'Q3(c) topics must only be from Module 3');

    // Run generation verifying subparts respect their independent module assignments
    const questionParts = [
      { questionId: '1a', questionNumber: 1, partLabel: 'a', moduleNumber: 1, selectedTopics: ['Data Communications Components'], marks: 10 },
      { questionId: '1b', questionNumber: 1, partLabel: 'b', moduleNumber: 1, selectedTopics: ['Physical Network Topologies'], marks: 10 },
      { questionId: '1c', questionNumber: 1, partLabel: 'c', moduleNumber: 1, selectedTopics: ['Transmission Media and Modes'], marks: 5 },
      { questionId: '2a', questionNumber: 2, partLabel: 'a', moduleNumber: 1, selectedTopics: ['Data Communications Components'], marks: 10 },
      { questionId: '2b', questionNumber: 2, partLabel: 'b', moduleNumber: 1, selectedTopics: ['Physical Network Topologies'], marks: 10 },
      { questionId: '2c', questionNumber: 2, partLabel: 'c', moduleNumber: 1, selectedTopics: ['Transmission Media and Modes'], marks: 5 },
      { questionId: '3a', questionNumber: 3, partLabel: 'a', moduleNumber: 3, selectedTopics: ['Distance Vector Routing Algorithm'], marks: 10 },
      { questionId: '3b', questionNumber: 3, partLabel: 'b', moduleNumber: 2, selectedTopics: ['Error Detection CRC and Checksum'], marks: 10 },
      { questionId: '3c', questionNumber: 3, partLabel: 'c', moduleNumber: 3, selectedTopics: ['Link State Routing Algorithm'], marks: 5 },
      { questionId: '4a', questionNumber: 4, partLabel: 'a', moduleNumber: 2, selectedTopics: ['Data Link Layer Framing Methods'], marks: 10 },
      { questionId: '4b', questionNumber: 4, partLabel: 'b', moduleNumber: 3, selectedTopics: ['Distance Vector Routing Algorithm'], marks: 10 },
      { questionId: '4c', questionNumber: 4, partLabel: 'c', moduleNumber: 2, selectedTopics: ['Sliding Window Flow Control Protocols'], marks: 5 },
    ];

    const paper = await questionGenerator.generatePaper({
      normalizedDoc: docM1M2M3,
      assessmentType: 'ia1',
      allocationMode: 'combination_2_3',
      questionParts,
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    const q3 = paper.questions.find(q => q.questionNumber === 3);
    assert.strictEqual(q3.parts[0].provenance?.moduleNumber, 3, 'Q3(a) must be Module 3');
    assert.strictEqual(q3.parts[1].provenance?.moduleNumber, 2, 'Q3(b) must be Module 2');
    assert.strictEqual(q3.parts[2].provenance?.moduleNumber, 3, 'Q3(c) must be Module 3');

    recordPass('TEST 4: Independent module assignment (Q3a M3, Q3b M2, Q3c M3)');
  } catch (err) {
    recordFail('TEST 4: Independent module assignment', err);
  }

  // -------------------------------------------------------------
  // TEST 5: IA-2 Case 1: Upload Modules 4 and 5
  // Expected: Q1 and Q2 -> Module 4; Q3 and Q4 -> Module 5
  // -------------------------------------------------------------
  try {
    const docM4M5 = createComprehensiveMockDoc([4, 5]);
    const config = allocationService.getAllocationConfig('ia2', docM4M5.availableModules);
    assert.strictEqual(config.valid, true, 'IA-2 with M4 and M5 must be valid');
    assert.strictEqual(config.allocationCase, 'CASE_1_MODULES_4_5');
    assert.strictEqual(config.hasModeSelection, false);

    const [q1, q2, q3, q4] = config.questions;
    assert.deepStrictEqual(q1.allowedModules, [4]);
    assert.deepStrictEqual(q2.allowedModules, [4]);
    assert.deepStrictEqual(q3.allowedModules, [5]);
    assert.deepStrictEqual(q4.allowedModules, [5]);

    const questionParts = [
      { questionId: '1a', questionNumber: 1, partLabel: 'a', moduleNumber: 4, selectedTopics: ['TCP Three-Way Handshake Connection Establishment'], marks: 10 },
      { questionId: '1b', questionNumber: 1, partLabel: 'b', moduleNumber: 4, selectedTopics: ['TCP Congestion Control Mechanisms'], marks: 10 },
      { questionId: '1c', questionNumber: 1, partLabel: 'c', moduleNumber: 4, selectedTopics: ['TCP Congestion Control Mechanisms'], marks: 5 },
      { questionId: '2a', questionNumber: 2, partLabel: 'a', moduleNumber: 4, selectedTopics: ['TCP Three-Way Handshake Connection Establishment'], marks: 10 },
      { questionId: '2b', questionNumber: 2, partLabel: 'b', moduleNumber: 4, selectedTopics: ['TCP Congestion Control Mechanisms'], marks: 10 },
      { questionId: '2c', questionNumber: 2, partLabel: 'c', moduleNumber: 4, selectedTopics: ['TCP Congestion Control Mechanisms'], marks: 5 },
      { questionId: '3a', questionNumber: 3, partLabel: 'a', moduleNumber: 5, selectedTopics: ['Domain Name System Architecture'], marks: 10 },
      { questionId: '3b', questionNumber: 3, partLabel: 'b', moduleNumber: 5, selectedTopics: ['HTTP and Web Caching Architecture'], marks: 10 },
      { questionId: '3c', questionNumber: 3, partLabel: 'c', moduleNumber: 5, selectedTopics: ['Domain Name System Architecture'], marks: 5 },
      { questionId: '4a', questionNumber: 4, partLabel: 'a', moduleNumber: 5, selectedTopics: ['Domain Name System Architecture'], marks: 10 },
      { questionId: '4b', questionNumber: 4, partLabel: 'b', moduleNumber: 5, selectedTopics: ['HTTP and Web Caching Architecture'], marks: 10 },
      { questionId: '4c', questionNumber: 4, partLabel: 'c', moduleNumber: 5, selectedTopics: ['HTTP and Web Caching Architecture'], marks: 5 },
    ];

    const paper = await questionGenerator.generatePaper({
      normalizedDoc: docM4M5,
      assessmentType: 'ia2',
      questionParts,
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert.strictEqual(paper.questions[0].parts[0].provenance?.moduleNumber, 4);
    assert.strictEqual(paper.questions[1].parts[0].provenance?.moduleNumber, 4);
    assert.strictEqual(paper.questions[2].parts[0].provenance?.moduleNumber, 5);
    assert.strictEqual(paper.questions[3].parts[0].provenance?.moduleNumber, 5);

    recordPass('TEST 5: Upload Modules 4 and 5 (Q1/Q2 -> M4, Q3/Q4 -> M5)');
  } catch (err) {
    recordFail('TEST 5: Upload Modules 4 and 5', err);
  }

  // -------------------------------------------------------------
  // TEST 6: IA-2 Case 2: Upload Modules 3, 4 and 5; Select Module 4 Only
  // Expected: Q1 and Q2 -> Module 4; Q3 and Q4 -> Module 5
  // -------------------------------------------------------------
  try {
    const docM3M4M5 = createComprehensiveMockDoc([3, 4, 5]);
    const config = allocationService.getAllocationConfig('ia2', docM3M4M5.availableModules, {
      allocationMode: 'module_4_only',
    });

    assert.strictEqual(config.valid, true);
    assert.strictEqual(config.allocationCase, 'CASE_2_MODULES_3_4_5');
    assert.strictEqual(config.hasModeSelection, true);
    assert.strictEqual(config.selectedMode, 'module_4_only');

    const [q1, q2, q3, q4] = config.questions;
    assert.deepStrictEqual(q1.allowedModules, [4]);
    assert.deepStrictEqual(q2.allowedModules, [4]);
    assert.deepStrictEqual(q3.allowedModules, [5]);
    assert.deepStrictEqual(q4.allowedModules, [5]);

    recordPass('TEST 6: Upload Modules 3, 4, 5 with Module 4 Only (Q1/Q2 -> M4, Q3/Q4 -> M5)');
  } catch (err) {
    recordFail('TEST 6: Upload Modules 3, 4, 5 with Module 4 Only', err);
  }

  // -------------------------------------------------------------
  // TEST 7: IA-2 Case 2: Upload Modules 3, 4 and 5; Select Combination Mode
  // Expected: Q1 & Q2 can independently choose Module 3 or Module 4; Q3 & Q4 restricted to Module 5 only
  // -------------------------------------------------------------
  try {
    const docM3M4M5 = createComprehensiveMockDoc([3, 4, 5]);
    const config = allocationService.getAllocationConfig('ia2', docM3M4M5.availableModules, {
      allocationMode: 'combination_3_4',
    });

    assert.strictEqual(config.valid, true);
    assert.strictEqual(config.selectedMode, 'combination_3_4');
    const [q1, q2, q3, q4] = config.questions;
    assert.deepStrictEqual(q1.allowedModules, [3, 4]);
    assert.deepStrictEqual(q2.allowedModules, [3, 4]);
    assert.deepStrictEqual(q3.allowedModules, [5]);
    assert.deepStrictEqual(q4.allowedModules, [5]);

    // Run generation verifying Q1(a)=M3, Q1(b)=M4, and Q3=M5
    const questionParts = [
      { questionId: '1a', questionNumber: 1, partLabel: 'a', moduleNumber: 3, selectedTopics: ['Distance Vector Routing Algorithm'], marks: 10 },
      { questionId: '1b', questionNumber: 1, partLabel: 'b', moduleNumber: 4, selectedTopics: ['TCP Three-Way Handshake Connection Establishment'], marks: 10 },
      { questionId: '1c', questionNumber: 1, partLabel: 'c', moduleNumber: 3, selectedTopics: ['Link State Routing Algorithm'], marks: 5 },
      { questionId: '2a', questionNumber: 2, partLabel: 'a', moduleNumber: 4, selectedTopics: ['TCP Congestion Control Mechanisms'], marks: 10 },
      { questionId: '2b', questionNumber: 2, partLabel: 'b', moduleNumber: 3, selectedTopics: ['Distance Vector Routing Algorithm'], marks: 10 },
      { questionId: '2c', questionNumber: 2, partLabel: 'c', moduleNumber: 4, selectedTopics: ['TCP Congestion Control Mechanisms'], marks: 5 },
      { questionId: '3a', questionNumber: 3, partLabel: 'a', moduleNumber: 5, selectedTopics: ['Domain Name System Architecture'], marks: 10 },
      { questionId: '3b', questionNumber: 3, partLabel: 'b', moduleNumber: 5, selectedTopics: ['HTTP and Web Caching Architecture'], marks: 10 },
      { questionId: '3c', questionNumber: 3, partLabel: 'c', moduleNumber: 5, selectedTopics: ['Domain Name System Architecture'], marks: 5 },
      { questionId: '4a', questionNumber: 4, partLabel: 'a', moduleNumber: 5, selectedTopics: ['Domain Name System Architecture'], marks: 10 },
      { questionId: '4b', questionNumber: 4, partLabel: 'b', moduleNumber: 5, selectedTopics: ['HTTP and Web Caching Architecture'], marks: 10 },
      { questionId: '4c', questionNumber: 4, partLabel: 'c', moduleNumber: 5, selectedTopics: ['HTTP and Web Caching Architecture'], marks: 5 },
    ];

    const paper = await questionGenerator.generatePaper({
      normalizedDoc: docM3M4M5,
      assessmentType: 'ia2',
      allocationMode: 'combination_3_4',
      questionParts,
      allowOfflineFallback: true,
      offlineOnly: true,
    });

    assert.strictEqual(paper.questions[0].parts[0].provenance?.moduleNumber, 3);
    assert.strictEqual(paper.questions[0].parts[1].provenance?.moduleNumber, 4);
    assert.strictEqual(paper.questions[2].parts[0].provenance?.moduleNumber, 5);
    assert.strictEqual(paper.questions[3].parts[0].provenance?.moduleNumber, 5);

    recordPass('TEST 7: Upload Modules 3, 4, 5 Combination Mode (Q1/Q2 M3/M4, Q3/Q4 M5 only)');
  } catch (err) {
    recordFail('TEST 7: Upload Modules 3, 4, 5 Combination Mode', err);
  }

  // -------------------------------------------------------------
  // TEST 8: Try selecting a topic from an unauthorized module
  // Expected: Backend rejects the request
  // -------------------------------------------------------------
  try {
    const docM1M2 = createComprehensiveMockDoc([1, 2]);

    // Try assigning Module 5 topic to Question 1 in IA-1
    const invalidParts = [
      {
        questionId: '1a',
        questionNumber: 1,
        partLabel: 'a',
        moduleNumber: 1,
        selectedTopics: ['Domain Name System Architecture'], // Belongs to Module 5!
        marks: 10,
      },
    ];

    const valRes = allocationService.validateQuestionParts('ia1', invalidParts, docM1M2.availableModules, {
      normalizedDoc: createComprehensiveMockDoc([1, 2, 5]),
    });

    assert.strictEqual(valRes.valid, false, 'Backend must reject unauthorized module topic assignment');
    assert(valRes.error.includes('belongs to Module 5') || valRes.error.includes('Unauthorized'), 'Error message must identify topic mismatch');

    // Also test security violation: Attempting Module 1 or 2 in IA-2
    const secViolationParts = [
      {
        questionId: '1a',
        questionNumber: 1,
        partLabel: 'a',
        moduleNumber: 1, // Strictly forbidden in IA-2
        selectedTopics: ['Data Communications Components'],
        marks: 10,
      },
    ];
    const secRes = allocationService.validateQuestionParts('ia2', secViolationParts, [4, 5]);
    assert.strictEqual(secRes.valid, false, 'IA-2 must strictly forbid Module 1 or 2');
    assert(secRes.error.includes('Security violation'), 'Must raise Security violation');

    recordPass('TEST 8: Unauthorized module topic and security violations rejected');
  } catch (err) {
    recordFail('TEST 8: Unauthorized module topic', err);
  }

  // -------------------------------------------------------------
  // TEST 9: Try generating without selecting a topic for one sub-question
  // Expected: Generation is blocked with a clear message
  // -------------------------------------------------------------
  try {
    const docM1M2 = createComprehensiveMockDoc([1, 2]);
    const emptyTopicParts = [
      {
        questionId: '1a',
        questionNumber: 1,
        partLabel: 'a',
        moduleNumber: 1,
        selectedTopics: [], // Missing topics!
        marks: 10,
      },
    ];

    const valRes = allocationService.validateQuestionParts('ia1', emptyTopicParts, docM1M2.availableModules);
    assert.strictEqual(valRes.valid, false, 'Generation must be blocked when topics are empty');
    assert(valRes.error.includes('no selected topics'), 'Error message must state missing topic selection');

    recordPass('TEST 9: Generation blocked when sub-question topic is unselected');
  } catch (err) {
    recordFail('TEST 9: Generation blocked without topic', err);
  }

  // -------------------------------------------------------------
  // TEST 10: Select a topic with insufficient source material
  // Expected: Insufficient-content response, no unrelated question generation
  // -------------------------------------------------------------
  try {
    const docM1 = createComprehensiveMockDoc([1]);
    const fakeTopic = 'Quantum Cryptographic Multiplexing Mechanism';

    const retrieval = retrievalService.retrievePassagesForTopicConstraint(docM1, {
      allowedModules: [1],
      selectedTopics: [fakeTopic],
      minWordThreshold: 20,
    });

    assert.strictEqual(retrieval.sufficient, false, 'Retrieval must report insufficient content');
    assert(retrieval.reason.includes('Insufficient content available'), 'Reason must specify insufficient content');
    assert(retrieval.reason.includes('minimum of 20 words is required'), 'Reason must specify threshold');

    recordPass('TEST 10: Insufficient content response without hallucination');
  } catch (err) {
    recordFail('TEST 10: Insufficient content response', err);
  }

  console.log('\n================================================================');
  console.log(`VTU IA ALLOCATION SPECIFICATION: ${passed} / 10 PASSED`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
