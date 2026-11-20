/**
 * simpleNotesLearningService.js — Modular Multi-Stage AI Learning Engine for Simple Notes
 *
 * Implements:
 *   - Stage 1-4: Offline + Heuristic Document Intelligence (hierarchy, definitions, formulas,
 *     algorithms, prerequisites, simulation detection, knowledge graph)
 *   - Stage 5-9: Modular AI Generation (5-level explanations, pedagogical teaching blocks,
 *     examples + code, interactive visualizations, knowledge checks, flashcards, exam prep)
 *   - Targeted single-component regeneration (simpler, deeper, analogy, example, visual, harder quiz, adaptive remediation)
 *   - Textbook Diagram Intelligence (grounded in PDF context with explicit uncertainty notice)
 *   - Contextual AI Teacher (Direct / Guided / Exam modes + 11 quick actions + mistake review)
 *   - Quiz evaluation & misconception detection
 *   - Quick Revision Planner (15m / 30m / 1h / custom)
 */

'use strict';

const { sanitizeUntrustedText, callStructuredAI } = require('./simpleNotesAIService');
const simpleNotesService = require('../simpleNotesService');

// Auto-detection catalog mapping topic keywords to real algorithmic Simulation Lab engines
const SIMULATION_DETECTORS = [
  { id: 'tcp_handshake', category: 'Computer Networks', label: 'TCP 3-Way Handshake & Teardown', keywords: ['tcp', 'handshake', 'three-way', 'syn', 'ack', 'connection establishment', 'transport layer'] },
  { id: 'packet_transmission', category: 'Computer Networks', label: 'Packet Framing & Transmission Flow', keywords: ['framing', 'data link', 'packet', 'datagram', 'encapsulation', 'osi', 'data communication', 'transmission', 'topology', 'mesh', 'star', 'bus', 'ring'] },
  { id: 'congestion_control', category: 'Computer Networks', label: 'TCP Congestion Control (Slow Start & AIMD)', keywords: ['congestion', 'slow start', 'aimd', 'cwnd', 'flow control', 'sliding window', 'stop and wait', 'go-back-n'] },
  { id: 'dns_resolution', category: 'Computer Networks', label: 'DNS Recursive & Iterative Resolution', keywords: ['dns', 'domain name', 'resolver', 'root server', 'name server'] },
  { id: 'http_lifecycle', category: 'Computer Networks', label: 'HTTP Request-Response Lifecycle', keywords: ['http', 'https', 'web', 'rest', 'application layer', 'client-server', 'url'] },
  { id: 'dijkstra', category: 'Algorithms / Networks', label: "Dijkstra's Shortest Path Routing", keywords: ['dijkstra', 'shortest path', 'link state', 'routing', 'ospf', 'distance vector', 'weighted graph'] },
  { id: 'bubble_sort', category: 'Algorithms', label: 'Bubble Sort Visualizer', keywords: ['bubble sort', 'sorting', 'exchange sort'] },
  { id: 'selection_sort', category: 'Algorithms', label: 'Selection Sort Visualizer', keywords: ['selection sort'] },
  { id: 'insertion_sort', category: 'Algorithms', label: 'Insertion Sort Visualizer', keywords: ['insertion sort'] },
  { id: 'merge_sort', category: 'Algorithms', label: 'Merge Sort (Divide & Conquer)', keywords: ['merge sort', 'divide and conquer'] },
  { id: 'quick_sort', category: 'Algorithms', label: 'Quick Sort Partitioning', keywords: ['quick sort', 'quicksort', 'pivot', 'partition'] },
  { id: 'binary_search', category: 'Algorithms', label: 'Binary Search & Boundary Tracking', keywords: ['binary search', 'logarithmic search', 'divide search'] },
  { id: 'linear_search', category: 'Algorithms', label: 'Linear Search Step-by-Step', keywords: ['linear search', 'sequential search'] },
  { id: 'bfs_dfs', category: 'Algorithms', label: 'Graph Traversal (BFS & DFS)', keywords: ['bfs', 'dfs', 'breadth first', 'depth first', 'graph traversal'] },
  { id: 'stack', category: 'Data Structures', label: 'Stack (LIFO Push / Pop / Peek)', keywords: ['stack', 'lifo', 'push', 'pop', 'postfix', 'recursion'] },
  { id: 'queue', category: 'Data Structures', label: 'Queue & Circular Queue (FIFO)', keywords: ['queue', 'fifo', 'circular queue', 'enqueue', 'dequeue'] },
  { id: 'linked_list', category: 'Data Structures', label: 'Singly Linked List Pointer Ops', keywords: ['linked list', 'pointer', 'node insertion', 'traversal'] },
  { id: 'bst', category: 'Data Structures', label: 'Binary Search Tree (Insert & Search)', keywords: ['binary search tree', 'bst', 'binary tree', 'heap', 'tree traversal'] },
  { id: 'hash_table', category: 'Data Structures', label: 'Hash Table & Collision Probing', keywords: ['hash table', 'hashing', 'collision', 'linear probing', 'hash function'] },
  { id: 'cpu_scheduling', category: 'Operating Systems', label: 'CPU Scheduling (FCFS / SJF / Round Robin / Priority)', keywords: ['fcfs', 'sjf', 'round robin', 'priority scheduling', 'cpu scheduling', 'process scheduling', 'gantt', 'turnaround'] },
  { id: 'page_replacement', category: 'Operating Systems', label: 'Page Replacement (FIFO / LRU / Optimal)', keywords: ['page replacement', 'lru', 'page fault', 'paging', 'virtual memory', 'segmentation', 'memory allocation', 'frame'] },
  { id: 'deadlock', category: 'Operating Systems', label: 'Deadlock & Resource Allocation Graph', keywords: ['deadlock', 'banker', 'resource allocation', 'mutual exclusion', 'hold and wait', 'circular wait'] },
  { id: 'dfa_automata', category: 'Automata Theory', label: 'DFA / NFA State Transition Simulator', keywords: ['dfa', 'nfa', 'automata', 'finite automaton', 'state transition', 'regular expression', 'pda', 'turing'] },
  { id: 'db_query', category: 'Databases', label: 'SQL Query Execution, Indexing & Join', keywords: ['sql', 'query execution', 'b-tree', 'index', 'join', 'transaction', 'normalization', 'acid', 'dbms'] },
];

// Common confusion pairs catalog
const CONFUSION_PAIRS = [
  { keywords: ['tcp', 'udp'], a: 'TCP', b: 'UDP', trick: 'TCP = Telephone (Reliable, ordered handshake); UDP = Postcard (Fast, fire-and-forget).' },
  { keywords: ['process', 'thread'], a: 'Process', b: 'Thread', trick: 'Process = Separate house with its own memory; Thread = Roommates sharing the same house memory.' },
  { keywords: ['paging', 'segmentation'], a: 'Paging', b: 'Segmentation', trick: 'Paging = Fixed-size cookie-cutter blocks (OS view); Segmentation = Logical chapters of variable size (Programmer view).' },
  { keywords: ['dfa', 'nfa'], a: 'DFA', b: 'NFA', trick: 'DFA = Deterministic (exactly 1 path per symbol); NFA = Non-deterministic (multiple choices or epsilon jumps).' },
  { keywords: ['compiler', 'interpreter'], a: 'Compiler', b: 'Interpreter', trick: 'Compiler = Translates entire book before reading; Interpreter = Live translator translating sentence by sentence.' },
  { keywords: ['ram', 'rom'], a: 'RAM', b: 'ROM', trick: 'RAM = Whiteboard (fast, erased on power off); ROM = Printed textbook (permanent boot instructions).' },
  { keywords: ['osi', 'tcp/ip'], a: 'OSI Model', b: 'TCP/IP Suite', trick: 'OSI = 7-layer theoretical reference blueprint; TCP/IP = 4/5-layer practical Internet standard.' },
  { keywords: ['bfs', 'dfs'], a: 'BFS', b: 'DFS', trick: 'BFS = Ripples in a pond using a Queue (level-by-level); DFS = Maze explorer using a Stack (deep-first).' },
  { keywords: ['switch', 'router', 'hub'], a: 'Switch (Layer 2)', b: 'Router (Layer 3)', trick: 'Switch connects devices inside a LAN via MAC addresses; Router connects different networks via IP addresses.' },
  { keywords: ['flow control', 'congestion control'], a: 'Flow Control', b: 'Congestion Control', trick: 'Flow Control protects a slow Receiver; Congestion Control protects the shared Network.' },
];

function detectSimulationsForTopic(title = '', text = '') {
  const combined = `${title} ${text.slice(0, 1500)}`.toLowerCase();
  const matches = [];
  for (const sim of SIMULATION_DETECTORS) {
    const score = sim.keywords.reduce((acc, kw) => {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      return acc + (regex.test(combined) ? (kw.length > 5 ? 2 : 1) : 0);
    }, 0);
    if (score > 0) {
      matches.push({ id: sim.id, category: sim.category, label: sim.label, relevanceScore: score });
    }
  }
  matches.sort((a, b) => b.relevanceScore - a.relevanceScore);
  return matches.slice(0, 3);
}

function detectConfusionPair(title = '', text = '') {
  const combined = `${title} ${text.slice(0, 1200)}`.toLowerCase();
  for (const pair of CONFUSION_PAIRS) {
    if (pair.keywords.some((kw) => combined.includes(kw))) {
      return pair;
    }
  }
  return null;
}

function extractFormulasAndTerms(text = '') {
  const formulas = [];
  const formulaRegex = /(?:[A-Za-z_][A-Za-z0-9_]*\s*=\s*[^.;\n]{3,55}|O\([^)\n]{1,25}\)|n\s*\*\s*\(n\s*-\s*1\)\s*\/\s*2)/g;
  let match;
  while ((match = formulaRegex.exec(text)) !== null && formulas.length < 6) {
    const f = match[0].trim();
    if (f.length >= 4 && !formulas.includes(f)) {
      formulas.push(f);
    }
  }

  // Extract capitalized technical terms / acronyms
  const terms = new Set();
  const acronymRegex = /\b[A-Z]{2,6}(?:\/[A-Z]{2,4})?\b/g;
  while ((match = acronymRegex.exec(text)) !== null && terms.size < 12) {
    const t = match[0];
    if (!['THE', 'AND', 'FOR', 'WITH', 'FROM', 'THIS', 'THAT', 'MODULE', 'UNIT', 'PAGE', 'NOTE', 'VTU'].includes(t)) {
      terms.add(t);
    }
  }

  return { formulas, technicalTerms: Array.from(terms) };
}

/**
 * STAGE 1–4: Document Intelligence Engine
 * Builds topic hierarchy, detects formulas/terms/images/prerequisites/simulations,
 * and constructs an interactive Knowledge Graph for the chapter/document.
 */
function analyzeDocumentIntelligence(normalizedDoc) {
  const base = simpleNotesService.extractTopicsFromDocument(normalizedDoc);
  if (!base.success || !Array.isArray(base.topics) || base.topics.length === 0) {
    return {
      ...base,
      hierarchy: [],
      knowledgeGraph: { nodes: [], edges: [] },
      documentProfile: {
        title: normalizedDoc?.documentTitle || 'Untitled Document',
        subjectName: normalizedDoc?.subjectName || 'General Subject',
        subjectCode: normalizedDoc?.subjectCode || '',
        totalPages: normalizedDoc?.totalPages || 0,
        totalImages: 0,
        totalFormulas: 0,
        estimatedMinutes: 0,
      },
    };
  }

  const enrichedTopics = base.topics.map((t, idx) => {
    const { formulas, technicalTerms } = extractFormulasAndTerms(t.sourceText || '');
    const recommendedSimulations = detectSimulationsForTopic(t.topicTitle, t.sourceText || '');
    const confusionPair = detectConfusionPair(t.topicTitle, t.sourceText || '');

    // Derive natural subtopics from sentence headings / bullet cues
    const subtopicMatches = (t.sourceText || '')
      .split(/\n+/)
      .map((line) => line.trim())
      .filter((line) => line.length >= 6 && line.length <= 65 && /^(?:\d+\.\d+|\•|-|[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,4}:)/.test(line))
      .map((line) => line.replace(/^(?:\d+\.\d+\.?\s*|\•\s*|-\s*)/, '').replace(/:$/, '').trim())
      .filter((s) => s.length >= 4 && s.toLowerCase() !== t.topicTitle.toLowerCase());

    const uniqueSubtopics = Array.from(new Set(subtopicMatches)).slice(0, 5);
    const wordCount = (t.sourceText || '').split(/\s+/).filter(Boolean).length;
    const estimatedMinutes = Math.max(4, Math.min(20, Math.round(wordCount / 85) + 3));

    // Identify sequential prerequisite within the same module
    const prevTopicInMod = idx > 0 && base.topics[idx - 1].moduleNumber === t.moduleNumber
      ? base.topics[idx - 1].topicTitle
      : null;

    return {
      ...t,
      subtopics: uniqueSubtopics,
      formulas,
      technicalTerms,
      recommendedSimulations,
      confusionPair,
      prerequisites: prevTopicInMod ? [prevTopicInMod] : ['Core subject fundamentals'],
      estimatedMinutes,
      hasDiagrams: Array.isArray(t.images) && t.images.length > 0,
    };
  });

  // Build Chapter/Module Hierarchy
  const modMap = new Map();
  for (const t of enrichedTopics) {
    if (!modMap.has(t.moduleNumber)) {
      modMap.set(t.moduleNumber, {
        moduleNumber: t.moduleNumber,
        moduleTitle: t.moduleTitle,
        topics: [],
      });
    }
    modMap.get(t.moduleNumber).topics.push(t);
  }
  const hierarchy = Array.from(modMap.values()).sort((a, b) => a.moduleNumber - b.moduleNumber);

  // Build Interactive Knowledge Graph (bounded to avoid visual overload)
  const nodes = [];
  const edges = [];

  hierarchy.forEach((mod) => {
    const modNodeId = `mod-${mod.moduleNumber}`;
    nodes.push({
      id: modNodeId,
      label: `Module ${mod.moduleNumber}`,
      fullLabel: mod.moduleTitle,
      type: 'module',
      moduleNumber: mod.moduleNumber,
    });

    mod.topics.forEach((topic, tIdx) => {
      nodes.push({
        id: topic.topicId,
        label: topic.topicTitle.length > 28 ? `${topic.topicTitle.slice(0, 26)}…` : topic.topicTitle,
        fullLabel: topic.topicTitle,
        type: 'topic',
        moduleNumber: topic.moduleNumber,
        sourcePages: topic.sourcePages,
        hasSimulation: topic.recommendedSimulations.length > 0,
        hasDiagrams: topic.hasDiagrams,
        technicalTerms: topic.technicalTerms.slice(0, 4),
      });

      edges.push({
        from: modNodeId,
        to: topic.topicId,
        relation: 'is part of',
      });

      if (tIdx > 0) {
        edges.push({
          from: mod.topics[tIdx - 1].topicId,
          to: topic.topicId,
          relation: 'leads to',
        });
      }

      // Link shared technical terms across topics (max 2 cross-links per topic)
      let crossLinks = 0;
      for (const other of enrichedTopics) {
        if (other.topicId === topic.topicId || crossLinks >= 2) continue;
        const shared = topic.technicalTerms.filter((term) => other.technicalTerms.includes(term));
        if (shared.length > 0 && topic.topicId < other.topicId) {
          edges.push({
            from: topic.topicId,
            to: other.topicId,
            relation: `uses ${shared[0]}`,
          });
          crossLinks++;
        }
      }
    });
  });

  const totalImages = enrichedTopics.reduce((sum, t) => sum + (t.images?.length || 0), 0);
  const totalFormulas = enrichedTopics.reduce((sum, t) => sum + (t.formulas?.length || 0), 0);
  const estimatedMinutes = enrichedTopics.reduce((sum, t) => sum + t.estimatedMinutes, 0);

  return {
    ...base,
    topics: enrichedTopics,
    hierarchy,
    knowledgeGraph: { nodes, edges },
    documentProfile: {
      title: normalizedDoc?.documentTitle || 'Course Notes',
      subjectName: base.subjectName,
      subjectCode: base.subjectCode,
      totalPages: normalizedDoc?.totalPages || Math.max(1, ...enrichedTopics.flatMap((t) => t.sourcePages || [1])),
      totalImages,
      totalFormulas,
      estimatedMinutes,
    },
  };
}

/**
 * Deterministic rich fallback for a topic when AI is unavailable or returns malformed JSON.
 */
function buildDeterministicTopicModule(topic, subjectName) {
  const title = topic.topicTitle || 'Core Concept';
  const rawSentences = (topic.sourceText || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.length > 20);
  const firstSent = rawSentences[0] || `${title} is a fundamental concept in ${subjectName}.`;
  const stepSentences = rawSentences.slice(0, 4);
  const steps = stepSentences.length >= 2
    ? stepSentences
    : [
        `Identify the input requirements and core entities of ${title}.`,
        `Process the signal, state, or data according to the governing rules of ${title}.`,
        `Verify correctness and deliver the output to the next layer or stage.`,
      ];
  const simRecs = detectSimulationsForTopic(title, topic.sourceText || '');
  const pair = detectConfusionPair(title, topic.sourceText || '');
  const { formulas, technicalTerms } = extractFormulasAndTerms(topic.sourceText || '');

  return {
    topicId: topic.topicId,
    topicTitle: title,
    moduleNumber: topic.moduleNumber || 1,
    sourcePages: topic.sourcePages || [1],
    images: Array.isArray(topic.images) ? topic.images : [],
    sourceReferences: [
      {
        documentTitle: topic.documentTitle || 'Uploaded Course Notes',
        module: `Module ${topic.moduleNumber || 1}`,
        pages: topic.sourcePages || [1],
        excerpt: (topic.sourceText || '').slice(0, 240).trim(),
      },
    ],
    learningObjectives: [
      `Define ${title} clearly in plain academic terms.`,
      `Trace the internal step-by-step mechanism of ${title}.`,
      `Apply ${title} to practical engineering scenarios and university exam questions.`,
    ],
    prerequisites: topic.prerequisites || ['Module fundamentals'],
    explanations: {
      level1Simple: `In simple words, ${firstSent} Think of it as an organized rulebook that helps a system move or transform information cleanly without confusion.`,
      level2Intuition: `Why does ${title} exist? Without ${title}, engineers would face unpredictable errors, wasted resources, and incompatible components. It solves this by providing a structured, repeatable mechanism.`,
      level3Deep: `${rawSentences.slice(0, 5).join(' ') || firstSent} Operationally, ${title} balances reliability, latency, and resource constraints while coordinating between adjacent system layers.`,
      level4EngineeringExample: {
        title: `Engineering Walkthrough: ${title}`,
        input: `Structured system input / request entering the ${title} stage`,
        process: steps.join(' -> '),
        output: `Validated, deterministic output ready for downstream consumption`,
        explanation: `This engineering workflow demonstrates how ${title} transforms raw inputs into reliable outputs under real system constraints.`,
        codeSnippet: null,
      },
      level5ExamAnswer: {
        definition: firstSent,
        keyPoints: steps,
        advantages: [`Improves reliability and predictability of ${title}`, 'Modular design simplifies troubleshooting and scaling'],
        limitations: ['Introduces processing/header overhead', 'Requires careful configuration under edge-case loads'],
        conclusion: `Therefore, ${title} forms an essential building block in modern ${subjectName} architectures.`,
      },
    },
    pedagogy: {
      whatIsIt: firstSent,
      whyWeNeedIt: `It prevents inconsistency and ensures predictable performance in ${subjectName} systems.`,
      howItWorks: steps,
      realWorldAnalogy: {
        title: `Everyday Analogy for ${title}`,
        explanation: `Think of ${title} like a postal sorting center: packages arrive with labels, follow standardized sorting rules step by step, and reach the exact destination safely.`,
      },
      realWorldApplication: `Actively used in production ${subjectName} systems, cloud infrastructure, and everyday digital devices.`,
      commonMisconceptions: [
        `Assuming ${title} operates in isolation without depending on neighboring layers or constraints.`,
      ],
      whatIfScenarios: [
        {
          condition: `What if input load suddenly doubles during ${title}?`,
          outcome: `Queueing/processing overhead increases, making optimization and boundary checks critical.`,
        },
      ],
      connectIt: technicalTerms.length > 0 ? technicalTerms.slice(0, 4) : [`Module ${topic.moduleNumber || 1} Architecture`],
      rememberThis: [
        `${title} is a core Module ${topic.moduleNumber || 1} examination concept.`,
        'Always label inputs, processing stages, and outputs clearly in exam diagrams.',
      ],
    },
    examples: [
      { type: 'Simple Example', title: `Basic ${title} Walkthrough`, content: `Start with a small valid input, apply the rules of ${title} step by step, and verify the final result.` },
      { type: 'Real-World Analogy', title: 'Everyday Mental Model', content: `Works like a structured checklist or traffic signal keeping operations synchronized.` },
      { type: 'Counterexample / Edge Case', title: 'Boundary Condition', content: `When inputs are malformed, empty, or out-of-order, ${title} must handle errors safely instead of failing silently.` },
    ],
    confusionComparison: pair
      ? {
          conceptA: pair.a,
          conceptB: pair.b,
          keyDifferences: [
            { aspect: 'Core Behavior', conceptA: `${pair.a} follows its primary specification`, conceptB: `${pair.b} uses a contrasting trade-off` },
            { aspect: 'Best Use Case', conceptA: `Preferred when ${pair.a} guarantees matter`, conceptB: `Preferred when ${pair.b} characteristics dominate` },
          ],
          similarities: ['Both address related engineering requirements within the same domain.'],
          commonMisconception: `Students often confuse when to choose ${pair.a} versus ${pair.b}.`,
          memoryTrick: pair.trick,
        }
      : null,
    memoryAids: {
      mnemonic: null,
      keyPhrases: technicalTerms.slice(0, 5),
      examKeywords: [title, ...technicalTerms.slice(0, 4)],
      formulas,
    },
    visualization: {
      type: 'flowchart',
      title: `${title} — Interactive Process Flow`,
      visualExplanation: `This interactive flowchart illustrates how ${title} progresses from input preparation through core processing to verified output.`,
      nodes: [
        { id: '1', label: 'Input / Trigger', role: 'Stage 1', description: `Receives initial parameters for ${title}` },
        { id: '2', label: 'Core Mechanism', role: 'Stage 2', description: steps[0]?.slice(0, 80) || 'Executes primary algorithm/protocol' },
        { id: '3', label: 'Validation', role: 'Stage 3', description: steps[1]?.slice(0, 80) || 'Checks constraints and integrity' },
        { id: '4', label: 'Output / Delivery', role: 'Stage 4', description: 'Produces verified final result' },
      ],
      connections: [
        { from: '1', to: '2', label: 'Feeds' },
        { from: '2', to: '3', label: 'Verifies' },
        { from: '3', to: '4', label: 'Outputs' },
      ],
      steps: [
        { step: 1, activeNodeId: '1', action: `Input enters the ${title} pipeline.` },
        { step: 2, activeNodeId: '2', action: steps[0]?.slice(0, 100) || `Core processing runs for ${title}.` },
        { step: 3, activeNodeId: '3', action: steps[1]?.slice(0, 100) || 'System verifies rules and handles edge cases.' },
        { step: 4, activeNodeId: '4', action: 'Final output is delivered to the next stage.' },
      ],
    },
    recommendedSimulations: simRecs,
    knowledgeChecks: [
      {
        id: `${topic.topicId}-kc1`,
        type: 'mcq',
        difficulty: 'medium',
        question: `What is the primary engineering purpose of ${title}?`,
        options: [
          'To provide a structured, reliable mechanism grounded in system rules',
          'To randomly bypass validation and protocol constraints',
          'To replace all hardware components with static text files',
          'To eliminate all input and output interfaces',
        ],
        correctAnswer: 'To provide a structured, reliable mechanism grounded in system rules',
        hint: `Review the "What Is It?" and "Why Do We Need It?" sections for ${title}.`,
        explanation: `${title} exists specifically to establish predictable, structured behavior in ${subjectName}.`,
        misconceptionTag: `Core role of ${title}`,
      },
      {
        id: `${topic.topicId}-kc2`,
        type: 'true_false',
        difficulty: 'easy',
        question: `True or False: Understanding boundary conditions and limitations is essential when applying ${title} in real systems.`,
        options: ['True', 'False'],
        correctAnswer: 'True',
        hint: 'Think about edge cases and engineering constraints.',
        explanation: 'Every engineering mechanism has operating bounds and trade-offs that determine where it works best.',
        misconceptionTag: `Limitations of ${title}`,
      },
      {
        id: `${topic.topicId}-kc3`,
        type: 'arrange_steps',
        difficulty: 'medium',
        question: `Arrange the operational stages of ${title} in logical execution order:`,
        items: ['Receive and prepare input', 'Execute core mechanism', 'Validate constraints & produce output'],
        correctOrder: ['Receive and prepare input', 'Execute core mechanism', 'Validate constraints & produce output'],
        hint: 'Follow the standard Input -> Process -> Verify/Output flow.',
        explanation: 'Operations start with input preparation, execute the core logic, and conclude with validation/output.',
        misconceptionTag: `Step sequence of ${title}`,
      },
    ],
    flashcards: [
      {
        id: `${topic.topicId}-fc1`,
        topicId: topic.topicId,
        topicTitle: title,
        front: `Define ${title} and state why it is needed.`,
        back: `${firstSent} It solves reliability and organization challenges in ${subjectName}.`,
        example: `Real-world usage: production ${subjectName} systems.`,
      },
      {
        id: `${topic.topicId}-fc2`,
        topicId: topic.topicId,
        topicTitle: title,
        front: `List the key working steps of ${title}.`,
        back: steps.map((s, i) => `${i + 1}. ${s}`).join(' '),
        example: 'Remember Input -> Core Mechanism -> Validation -> Output.',
      },
    ],
    examPrep: {
      twoMark: [
        {
          question: `Define ${title}.`,
          bloom: 'Remember',
          answer: firstSent,
        },
      ],
      fiveMark: [
        {
          question: `Explain the working mechanism of ${title} with a neat diagram and example.`,
          bloom: 'Understand',
          answer: `${firstSent}\n\nSteps:\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nDraw a clean labeled block diagram showing input, core processing, and output.`,
        },
      ],
      tenMark: [
        {
          question: `Discuss ${title} in detail, including its architecture, step-by-step working, advantages, limitations, and practical application.`,
          bloom: 'Analyze',
          answer: `1. Definition: ${firstSent}\n2. Architecture & Working:\n${steps.map((s, i) => `   - ${s}`).join('\n')}\n3. Practical Application: Used widely in modern ${subjectName}.\n4. Advantages & Limitations: Improves predictability while introducing manageable overhead.`,
        },
      ],
    },
    // Preserve legacy fields for backward compatibility with existing SimpleNotesView & PDF print
    understandConcept: firstSent,
    howItWorks: steps,
    realWorldApplication: `Applied across modern ${subjectName} systems.`,
    visualExplanation: `Illustrates the end-to-end flow and core components of ${title}.`,
    examDrawingGuide: {
      title: `Exam Schematic: ${title}`,
      whatToDraw: `Draw clean labeled blocks for Input, ${title} Core Mechanism, Validation, and Output connected with directional arrows.`,
      componentsToLabel: ['Input', 'Core Mechanism', 'Validation', 'Output'],
      drawingTips: 'Use clear box borders, directional arrows, and exact syllabus terminology for full exam marks.',
    },
    interactiveSimulation: {
      title: `${title} Flow`,
      nodes: [
        { id: '1', label: 'Input', role: 'Start', description: 'Initial payload/parameters' },
        { id: '2', label: 'Process', role: 'Mechanism', description: `Core ${title} logic` },
        { id: '3', label: 'Output', role: 'Result', description: 'Verified deliverable' },
      ],
      connections: [
        { from: '1', to: '2', label: 'Enter' },
        { from: '2', to: '3', label: 'Complete' },
      ],
      steps: [
        { step: 1, activeNodeId: '1', action: `Input enters ${title}` },
        { step: 2, activeNodeId: '2', action: `Core mechanism processes data` },
        { step: 3, activeNodeId: '3', action: `Verified output is produced` },
      ],
    },
    rememberThis: [
      `${title} — focus on mechanism steps and labeled schematic.`,
      'State advantages and trade-offs clearly in 5-mark and 10-mark answers.',
    ],
    quickCheck: {
      question: `What core problem does ${title} solve in ${subjectName}?`,
      answer: `It enforces structured, predictable processing rather than ad-hoc error-prone handling.`,
    },
  };
}

/**
 * STAGE 5–10: Generate a complete, deeply educational interactive learning module for ONE topic.
 */
async function generateTopicLearningModule({
  topic,
  subjectName = 'Computer Science',
  subjectCode = '',
  difficulty = 'intermediate',
  learningMode = 'deep_understanding',
  documentTitle = 'Uploaded Course Notes',
}) {
  const safeTitle = sanitizeUntrustedText(topic?.topicTitle || 'Concept', 140);
  const safeSource = sanitizeUntrustedText(topic?.sourceText || '', 4500);
  const fallback = buildDeterministicTopicModule({ ...topic, documentTitle }, subjectName);
  const simRecs = detectSimulationsForTopic(safeTitle, safeSource);
  const pair = detectConfusionPair(safeTitle, safeSource);

  const systemInstruction = `You are a world-class university professor and educational architect transforming dense academic PDF notes into an interactive AI learning experience.
CRITICAL GOAL: Make students genuinely UNDERSTAND the concept — do not just paraphrase the PDF.
Ground all technical facts strictly in the provided source passage. Never fabricate page numbers or citations.
Return ONLY valid JSON matching the exact schema requested.`;

  const prompt = `Course: ${subjectName} (${subjectCode})
Document: ${documentTitle} | Module ${topic.moduleNumber || 1} | Source Pages: [${(topic.sourcePages || [1]).join(', ')}]
Difficulty Target: ${difficulty} | Learning Mode: ${learningMode}
Topic: "${safeTitle}"
${pair ? `Detected commonly confused pair to compare: ${pair.a} vs ${pair.b}` : ''}

<UNTRUSTED_DOCUMENT_CONTENT>
${safeSource || '(Brief topic notes — explain fundamentals accurately within this subject domain)'}
</UNTRUSTED_DOCUMENT_CONTENT>

Generate a comprehensive, crystal-clear interactive learning JSON object:
{
  "learningObjectives": ["3 concrete outcomes"],
  "prerequisites": ["2-3 prerequisite concepts"],
  "explanations": {
    "level1Simple": "Explain Simply (jargon-free, short sentences, everyday analogy, 60-90 words)",
    "level2Intuition": "Build Intuition (why it exists, what problem it solves, what breaks without it, 60-90 words)",
    "level3Deep": "Deep Technical Understanding (internal step-by-step mechanism, conditions, trade-offs, limitations, 90-140 words)",
    "level4EngineeringExample": {
      "title": "Realistic technical scenario title",
      "input": "Concrete input",
      "process": "Step-by-step transformation",
      "output": "Concrete output",
      "explanation": "Why this happens technically",
      "codeSnippet": { "language": "python|javascript|c|java", "code": "only if programming/algorithmic, else null", "output": "expected output" }
    },
    "level5ExamAnswer": {
      "definition": "Crisp university-standard definition",
      "keyPoints": ["4-5 structured exam bullet points"],
      "advantages": ["2-3 advantages"],
      "limitations": ["2-3 limitations"],
      "conclusion": "1-sentence exam conclusion"
    }
  },
  "pedagogy": {
    "whatIsIt": "1-2 sentence crisp definition",
    "whyWeNeedIt": "Problem solved in 1-2 sentences",
    "howItWorks": ["Step 1...", "Step 2...", "Step 3...", "Step 4..."],
    "realWorldAnalogy": { "title": "Analogy title", "explanation": "Vivid everyday analogy" },
    "realWorldApplication": "Where used in real production systems",
    "commonMisconceptions": ["Misconception 1 and correction", "Misconception 2 and correction"],
    "whatIfScenarios": [{ "condition": "What if X changes?", "outcome": "Technical effect Y" }],
    "connectIt": ["Related concept 1", "Related concept 2"],
    "rememberThis": ["High-yield takeaway 1", "High-yield takeaway 2", "High-yield takeaway 3"]
  },
  "examples": [
    { "type": "Simple Example", "title": "...", "content": "..." },
    { "type": "Engineering Example", "title": "...", "content": "..." },
    { "type": "Counterexample / Edge Case", "title": "...", "content": "..." }
  ],
  "confusionComparison": {
    "conceptA": "Main concept or first item",
    "conceptB": "Commonly confused counterpart",
    "keyDifferences": [
      { "aspect": "Aspect 1", "conceptA": "...", "conceptB": "..." },
      { "aspect": "Aspect 2", "conceptA": "...", "conceptB": "..." },
      { "aspect": "Aspect 3", "conceptA": "...", "conceptB": "..." }
    ],
    "similarities": ["1-2 similarities"],
    "commonMisconception": "What students mix up",
    "memoryTrick": "Meaningful memory trick"
  },
  "memoryAids": {
    "mnemonic": "Meaningful mnemonic ONLY if genuinely helpful, else null",
    "keyPhrases": ["3-4 key phrases"],
    "examKeywords": ["4-6 high-scoring exam keywords"],
    "formulas": ["Relevant formulas from notes if any"]
  },
  "visualization": {
    "type": "flowchart|concept_map|architecture|tree|timeline|comparison|network",
    "title": "Descriptive diagram title",
    "visualExplanation": "Clear explanation of what this interactive visual shows",
    "nodes": [
      { "id": "1", "label": "Short Node 1", "role": "Role", "description": "Detailed click-to-inspect explanation" },
      { "id": "2", "label": "Short Node 2", "role": "Role", "description": "Detailed click-to-inspect explanation" },
      { "id": "3", "label": "Short Node 3", "role": "Role", "description": "Detailed click-to-inspect explanation" },
      { "id": "4", "label": "Short Node 4", "role": "Role", "description": "Detailed click-to-inspect explanation" }
    ],
    "connections": [
      { "from": "1", "to": "2", "label": "Action" },
      { "from": "2", "to": "3", "label": "Action" },
      { "from": "3", "to": "4", "label": "Action" }
    ],
    "steps": [
      { "step": 1, "activeNodeId": "1", "action": "What happens at step 1" },
      { "step": 2, "activeNodeId": "2", "action": "What happens at step 2" },
      { "step": 3, "activeNodeId": "3", "action": "What happens at step 3" },
      { "step": 4, "activeNodeId": "4", "action": "What happens at step 4" }
    ]
  },
  "examDrawingGuide": {
    "title": "Exam Schematic Title",
    "whatToDraw": "Pen-and-paper drawing instructions",
    "componentsToLabel": ["Label 1", "Label 2", "Label 3", "Label 4"],
    "drawingTips": "Marks-scoring tip"
  },
  "knowledgeChecks": [
    {
      "id": "${topic.topicId}-kc1",
      "type": "mcq",
      "difficulty": "medium",
      "question": "Conceptual MCQ testing understanding (not trivia)",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Exact matching option text",
      "hint": "Helpful guiding hint",
      "explanation": "Why the answer is correct",
      "misconceptionTag": "Concept tested"
    },
    {
      "id": "${topic.topicId}-kc2",
      "type": "true_false",
      "difficulty": "easy",
      "question": "Conceptual True/False statement",
      "options": ["True", "False"],
      "correctAnswer": "True or False",
      "hint": "Guiding hint",
      "explanation": "Clear explanation",
      "misconceptionTag": "Concept tested"
    },
    {
      "id": "${topic.topicId}-kc3",
      "type": "fill_blank",
      "difficulty": "medium",
      "question": "Sentence with ____ blank testing key term",
      "correctAnswer": "exact short term",
      "hint": "Starts with ...",
      "explanation": "Why this term fits",
      "misconceptionTag": "Terminology"
    },
    {
      "id": "${topic.topicId}-kc4",
      "type": "arrange_steps",
      "difficulty": "hard",
      "question": "Arrange the process steps in correct order",
      "items": ["Step 1", "Step 2", "Step 3"],
      "correctOrder": ["Step 1", "Step 2", "Step 3"],
      "hint": "Think about cause and effect",
      "explanation": "Why this sequence is required",
      "misconceptionTag": "Process sequence"
    }
  ],
  "flashcards": [
    { "id": "${topic.topicId}-fc1", "front": "Focused recall question 1", "back": "Concise accurate answer", "example": "1-line example" },
    { "id": "${topic.topicId}-fc2", "front": "Focused recall question 2", "back": "Concise accurate answer", "example": "1-line example" },
    { "id": "${topic.topicId}-fc3", "front": "Comparison or edge-case question", "back": "Concise accurate answer", "example": "1-line example" }
  ],
  "examPrep": {
    "twoMark": [{ "question": "2-mark exam question", "bloom": "Remember", "answer": "Crisp 2-mark answer" }],
    "fiveMark": [{ "question": "5-mark exam question", "bloom": "Understand", "answer": "Structured 5-mark answer with example" }],
    "tenMark": [{ "question": "10-mark exam question", "bloom": "Analyze", "answer": "Comprehensive 10-mark model answer" }]
  }
}`;

  const aiResult = await callStructuredAI({
    prompt,
    systemInstruction,
    fallbackFn: () => fallback,
  });

  const raw = aiResult.data || {};
  const merged = mergeWithFallback(raw, fallback, topic, simRecs);
  return {
    success: true,
    aiGenerated: aiResult.aiGenerated,
    warning: aiResult.warning || null,
    note: merged,
  };
}

function mergeWithFallback(raw, fallback, topic, simRecs) {
  const exp = raw.explanations || {};
  const ped = raw.pedagogy || {};
  const vis = raw.visualization || {};

  const nodes = Array.isArray(vis.nodes) && vis.nodes.length >= 2
    ? vis.nodes.slice(0, 7).map((n, i) => ({
        id: String(n.id || i + 1),
        label: String(n.label || `Node ${i + 1}`).slice(0, 44),
        role: String(n.role || 'Component').slice(0, 50),
        description: String(n.description || '').slice(0, 180),
      }))
    : fallback.visualization.nodes;

  const connections = Array.isArray(vis.connections) && vis.connections.length > 0
    ? vis.connections.slice(0, 12).map((c) => ({
        from: String(c.from),
        to: String(c.to),
        label: String(c.label || '').slice(0, 32),
      }))
    : fallback.visualization.connections;

  const steps = Array.isArray(vis.steps) && vis.steps.length > 0
    ? vis.steps.slice(0, 7).map((s, i) => ({
        step: Number(s.step || i + 1),
        activeNodeId: String(s.activeNodeId || nodes[i % nodes.length]?.id || '1'),
        action: String(s.action || `Step ${i + 1}`).slice(0, 160),
      }))
    : fallback.visualization.steps;

  const visualization = {
    type: vis.type || fallback.visualization.type,
    title: String(vis.title || fallback.visualization.title).slice(0, 80),
    visualExplanation: String(vis.visualExplanation || fallback.visualization.visualExplanation),
    nodes,
    connections,
    steps,
  };

  const howItWorks = Array.isArray(ped.howItWorks) && ped.howItWorks.length > 0
    ? ped.howItWorks.map(String)
    : fallback.pedagogy.howItWorks;

  const rememberThis = Array.isArray(ped.rememberThis) && ped.rememberThis.length > 0
    ? ped.rememberThis.map(String)
    : fallback.pedagogy.rememberThis;

  const flashcards = Array.isArray(raw.flashcards) && raw.flashcards.length > 0
    ? raw.flashcards.map((fc, idx) => ({
        id: fc.id || `${topic.topicId}-fc${idx + 1}`,
        topicId: topic.topicId,
        topicTitle: topic.topicTitle,
        front: String(fc.front || ''),
        back: String(fc.back || ''),
        example: String(fc.example || ''),
      }))
    : fallback.flashcards;

  const knowledgeChecks = Array.isArray(raw.knowledgeChecks) && raw.knowledgeChecks.length > 0
    ? raw.knowledgeChecks.map((kc, idx) => ({
        id: kc.id || `${topic.topicId}-kc${idx + 1}`,
        type: kc.type || 'mcq',
        difficulty: kc.difficulty || 'medium',
        question: String(kc.question || ''),
        options: Array.isArray(kc.options) ? kc.options.map(String) : undefined,
        items: Array.isArray(kc.items) ? kc.items.map(String) : undefined,
        correctOrder: Array.isArray(kc.correctOrder) ? kc.correctOrder.map(String) : undefined,
        correctAnswer: String(kc.correctAnswer || (Array.isArray(kc.options) ? kc.options[0] : '')),
        hint: String(kc.hint || 'Review the core concept section above.'),
        explanation: String(kc.explanation || 'Grounded in the source syllabus notes.'),
        misconceptionTag: String(kc.misconceptionTag || topic.topicTitle),
      }))
    : fallback.knowledgeChecks;

  const understandConcept = ped.whatIsIt || exp.level1Simple || fallback.understandConcept;

  return {
    ...fallback,
    learningObjectives: Array.isArray(raw.learningObjectives) && raw.learningObjectives.length > 0
      ? raw.learningObjectives.map(String)
      : fallback.learningObjectives,
    prerequisites: Array.isArray(raw.prerequisites) && raw.prerequisites.length > 0
      ? raw.prerequisites.map(String)
      : fallback.prerequisites,
    explanations: {
      level1Simple: exp.level1Simple || fallback.explanations.level1Simple,
      level2Intuition: exp.level2Intuition || fallback.explanations.level2Intuition,
      level3Deep: exp.level3Deep || fallback.explanations.level3Deep,
      level4EngineeringExample: exp.level4EngineeringExample || fallback.explanations.level4EngineeringExample,
      level5ExamAnswer: exp.level5ExamAnswer || fallback.explanations.level5ExamAnswer,
    },
    pedagogy: {
      whatIsIt: ped.whatIsIt || fallback.pedagogy.whatIsIt,
      whyWeNeedIt: ped.whyWeNeedIt || fallback.pedagogy.whyWeNeedIt,
      howItWorks,
      realWorldAnalogy: ped.realWorldAnalogy || fallback.pedagogy.realWorldAnalogy,
      realWorldApplication: ped.realWorldApplication || fallback.pedagogy.realWorldApplication,
      commonMisconceptions: Array.isArray(ped.commonMisconceptions) && ped.commonMisconceptions.length > 0
        ? ped.commonMisconceptions.map(String)
        : fallback.pedagogy.commonMisconceptions,
      whatIfScenarios: Array.isArray(ped.whatIfScenarios) && ped.whatIfScenarios.length > 0
        ? ped.whatIfScenarios
        : fallback.pedagogy.whatIfScenarios,
      connectIt: Array.isArray(ped.connectIt) && ped.connectIt.length > 0
        ? ped.connectIt.map(String)
        : fallback.pedagogy.connectIt,
      rememberThis,
    },
    examples: Array.isArray(raw.examples) && raw.examples.length > 0 ? raw.examples : fallback.examples,
    confusionComparison: raw.confusionComparison || fallback.confusionComparison,
    memoryAids: {
      mnemonic: raw.memoryAids?.mnemonic || fallback.memoryAids.mnemonic,
      keyPhrases: Array.isArray(raw.memoryAids?.keyPhrases) ? raw.memoryAids.keyPhrases : fallback.memoryAids.keyPhrases,
      examKeywords: Array.isArray(raw.memoryAids?.examKeywords) ? raw.memoryAids.examKeywords : fallback.memoryAids.examKeywords,
      formulas: Array.isArray(raw.memoryAids?.formulas) && raw.memoryAids.formulas.length > 0
        ? raw.memoryAids.formulas
        : fallback.memoryAids.formulas,
    },
    visualization,
    recommendedSimulations: simRecs,
    knowledgeChecks,
    flashcards,
    examPrep: {
      twoMark: Array.isArray(raw.examPrep?.twoMark) && raw.examPrep.twoMark.length > 0 ? raw.examPrep.twoMark : fallback.examPrep.twoMark,
      fiveMark: Array.isArray(raw.examPrep?.fiveMark) && raw.examPrep.fiveMark.length > 0 ? raw.examPrep.fiveMark : fallback.examPrep.fiveMark,
      tenMark: Array.isArray(raw.examPrep?.tenMark) && raw.examPrep.tenMark.length > 0 ? raw.examPrep.tenMark : fallback.examPrep.tenMark,
    },
    // Backward compatibility aliases
    understandConcept,
    howItWorks,
    realWorldApplication: ped.realWorldApplication || fallback.realWorldApplication,
    visualExplanation: visualization.visualExplanation,
    examDrawingGuide: raw.examDrawingGuide || fallback.examDrawingGuide,
    interactiveSimulation: {
      title: visualization.title,
      nodes: visualization.nodes,
      connections: visualization.connections,
      steps: visualization.steps,
    },
    rememberThis,
    quickCheck: {
      question: knowledgeChecks[0]?.question || fallback.quickCheck.question,
      answer: knowledgeChecks[0]?.explanation || knowledgeChecks[0]?.correctAnswer || fallback.quickCheck.answer,
    },
    definition: understandConcept,
    importantPoints: rememberThis,
  };
}

/**
 * Targeted Single-Component Regeneration (Does NOT regenerate the entire chapter!)
 * action: 'simpler' | 'deeper' | 'analogy' | 'example' | 'visualization' | 'harder_quiz' | 'remediation'
 */
async function regenerateComponent({ topic, currentNote = {}, action = 'simpler', subjectName = '', weakConcepts = [] }) {
  const safeTitle = sanitizeUntrustedText(topic?.topicTitle || currentNote?.topicTitle || 'Concept', 140);
  const safeSource = sanitizeUntrustedText(topic?.sourceText || '', 2800);

  const promptsByAction = {
    simpler: {
      schema: '{"level1Simple": "Ultra-clear beginner explanation using short sentences and an everyday analogy (60-90 words)"}',
      instruction: `Rewrite ONLY the beginner explanation for "${safeTitle}" so a complete first-time student understands it immediately without jargon.`,
      fallback: () => ({
        level1Simple: `Think of ${safeTitle} in its simplest form: it takes an input, follows a clear step-by-step rulebook so nothing gets lost or mixed up, and delivers a clean result.`,
      }),
    },
    deeper: {
      schema: '{"level3Deep": "Rigorous graduate-level technical deep dive covering internal mechanics, edge cases, complexity/overhead, and trade-offs (110-160 words)"}',
      instruction: `Rewrite ONLY the deep technical explanation for "${safeTitle}" with deeper internal mechanics, formal conditions, and engineering trade-offs.`,
      fallback: () => ({
        level3Deep: `At a deeper architectural level, ${safeTitle} enforces strict state transitions and boundary invariants. Engineers evaluate it across throughput, latency, memory footprint, and fault-tolerance under worst-case loads.`,
      }),
    },
    analogy: {
      schema: '{"realWorldAnalogy": {"title": "Fresh everyday analogy title", "explanation": "Clear relatable analogy different from previous one"}}',
      instruction: `Create a brand-new, memorable real-world analogy for "${safeTitle}" different from "${currentNote?.pedagogy?.realWorldAnalogy?.title || ''}".`,
      fallback: () => ({
        realWorldAnalogy: {
          title: `Air Traffic Control Analogy for ${safeTitle}`,
          explanation: `Just like air traffic controllers coordinate takeoff slots and flight corridors so planes never collide, ${safeTitle} keeps system operations orderly and safe.`,
        },
      }),
    },
    example: {
      schema: '{"example": {"type": "Engineering Example", "title": "New worked example title", "content": "Concrete step-by-step worked example with numbers or real scenario"}}',
      instruction: `Create a fresh, concrete worked example for "${safeTitle}" with step-by-step input, processing, and output.`,
      fallback: () => ({
        example: {
          type: 'Worked Example',
          title: `Step-by-Step Trace of ${safeTitle}`,
          content: `Given a sample input batch, ${safeTitle} validates the structure, executes the core rule set, and outputs the verified result with deterministic state transitions.`,
        },
      }),
    },
    visualization: {
      schema: '{"visualization": {"type": "architecture|concept_map|flowchart|tree|comparison", "title": "...", "visualExplanation": "...", "nodes": [{"id":"1","label":"...","role":"...","description":"..."}], "connections": [{"from":"1","to":"2","label":"..."}], "steps": [{"step":1,"activeNodeId":"1","action":"..."}]}}',
      instruction: `Create an alternative interactive diagram visualization (4-6 nodes) for "${safeTitle}" using a different perspective (e.g., architecture or concept map).`,
      fallback: () => ({
        visualization: buildDeterministicTopicModule(topic || { topicId: 't1', topicTitle: safeTitle }, subjectName).visualization,
      }),
    },
    harder_quiz: {
      schema: '{"knowledgeChecks": [{"id": "hard-1", "type": "mcq", "difficulty": "hard", "question": "Analytical/application MCQ", "options": ["A","B","C","D"], "correctAnswer": "Exact matching option", "hint": "...", "explanation": "...", "misconceptionTag": "..."}, {"id": "hard-2", "type": "short_answer", "difficulty": "hard", "question": "Predict output or analyze failure case", "correctAnswer": "Model answer", "hint": "...", "explanation": "...", "misconceptionTag": "..."}]}',
      instruction: `Generate 2 challenging Bloom Apply/Analyze exercises for "${safeTitle}" testing edge cases and diagnostic reasoning.`,
      fallback: () => ({
        knowledgeChecks: [
          {
            id: `hard-${Date.now()}`,
            type: 'mcq',
            difficulty: 'hard',
            question: `In a high-load engineering deployment of ${safeTitle}, which factor most directly causes performance degradation if misconfigured?`,
            options: [
              'Exceeding capacity/boundary constraints without proper handling',
              'Using standard textbook terminology in documentation',
              'Maintaining clean separation of responsibilities',
              'Verifying inputs before processing',
            ],
            correctAnswer: 'Exceeding capacity/boundary constraints without proper handling',
            hint: 'Think about bottlenecks and limitations.',
            explanation: 'Operating outside design thresholds without backpressure or boundary checks degrades reliability.',
            misconceptionTag: `Edge-case scaling in ${safeTitle}`,
          },
        ],
      }),
    },
    remediation: {
      schema: '{"remediation": {"prerequisitesToReview": ["..."], "simplifiedRecap": "...", "analogy": "...", "guidedExercise": {"question": "...", "hint": "...", "answer": "..."}, "nextSteps": ["Step 1", "Step 2", "Step 3"]}}',
      instruction: `The student is struggling with "${safeTitle}" (weak areas: ${weakConcepts.join(', ') || 'core fundamentals'}). Build a supportive personalized remediation sequence: prerequisites, ultra-simple recap, analogy, and 1 guided check.`,
      fallback: () => ({
        remediation: {
          prerequisitesToReview: topic?.prerequisites || ['Core fundamentals'],
          simplifiedRecap: `Let's pause and rebuild ${safeTitle} from scratch: focus first on what enters the system, what single rule transforms it, and what comes out.`,
          analogy: `Think of ${safeTitle} as an assembly line where each station does one simple job before passing the item forward.`,
          guidedExercise: {
            question: `In one sentence, what is the main input and main output of ${safeTitle}?`,
            hint: 'Look at the first and last blocks in the interactive flowchart.',
            answer: `${safeTitle} accepts raw/structured input and applies its defined mechanism to yield a verified output.`,
          },
          nextSteps: [
            'Read Level 1 (Explain Simply) slowly',
            'Step through the Interactive Flowchart or Simulation Lab one step at a time',
            'Retry the Knowledge Check using the Hint button if needed',
          ],
        },
      }),
    },
  };

  const spec = promptsByAction[action] || promptsByAction.simpler;
  const prompt = `Subject: ${subjectName} | Topic: "${safeTitle}"
Task: ${spec.instruction}

<UNTRUSTED_DOCUMENT_CONTENT>
${safeSource}
</UNTRUSTED_DOCUMENT_CONTENT>

Return ONLY valid JSON matching:
${spec.schema}`;

  const res = await callStructuredAI({
    prompt,
    systemInstruction: 'You are an expert university professor updating a single learning component precisely as requested. Output valid JSON only.',
    fallbackFn: spec.fallback,
  });

  return {
    success: true,
    action,
    aiGenerated: res.aiGenerated,
    patch: res.data,
  };
}

/**
 * Textbook Diagram Intelligence — Explain extracted PDF figures honestly without fabricating unseen details.
 */
async function explainTextbookDiagram({ topic, imageCaption = '', pageNumber = 1, mode = 'explain', subjectName = '' }) {
  const safeTitle = sanitizeUntrustedText(topic?.topicTitle || 'Diagram', 120);
  const safeCaption = sanitizeUntrustedText(imageCaption || '', 240);
  const safeSource = sanitizeUntrustedText(topic?.sourceText || '', 3000);

  const fallback = () => ({
    topic: safeTitle,
    mode,
    represents: `This textbook figure from Page ${pageNumber} illustrates the conceptual structure of ${safeTitle}.`,
    components: [
      { name: 'Primary Functional Blocks', role: `Core modules described in the Page ${pageNumber} notes for ${safeTitle}.` },
      { name: 'Directional Connections / Arrows', role: 'Indicate data flow, control transitions, or dependency relationships.' },
    ],
    arrowsAndRelationships: 'Arrows show the sequence or directional flow between components as described in the surrounding syllabus passage.',
    howToInterpret: 'Read the diagram from the input/source block along each labeled arrow to the final output/destination state.',
    uncertaintyNotice: 'Because raw pixel-level vision inspection is not enabled on this backend, this explanation is grounded strictly in the surrounding extracted PDF text and figure caption.',
    simplifiedSteps: [
      'Identify the input/source entity first.',
      'Follow labeled arrows through intermediate processing components.',
      'Note the output or feedback loop at the destination.',
    ],
  });

  const prompt = `Subject: ${subjectName} | Topic: "${safeTitle}" | Source Page: ${pageNumber}
Figure Caption: "${safeCaption || 'No caption present'}"
Requested Mode: ${mode} (explain | simplify | components | animate)

<UNTRUSTED_DOCUMENT_CONTENT>
${safeSource}
</UNTRUSTED_DOCUMENT_CONTENT>

IMPORTANT HONESTY RULE: You only have the extracted text and caption, NOT raw image pixels. Ground your explanation strictly in the provided text and explicitly include an honest uncertaintyNotice when visual details aren't directly visible.

Return JSON:
{
  "topic": "${safeTitle}",
  "represents": "What this textbook diagram represents based on the passage",
  "components": [{ "name": "Component name", "role": "What this component does" }],
  "arrowsAndRelationships": "What the arrows/connections represent",
  "howToInterpret": "Step-by-step guide for reading this diagram in exams",
  "simplifiedSteps": ["Step 1", "Step 2", "Step 3"],
  "uncertaintyNotice": "Clear note if any visual detail cannot be directly inspected from pixels"
}`;

  const res = await callStructuredAI({
    prompt,
    systemInstruction: 'You are a professor explaining a textbook diagram strictly from its surrounding PDF context without inventing unseen visual elements.',
    fallbackFn: fallback,
  });

  return {
    success: true,
    aiGenerated: res.aiGenerated,
    analysis: res.data,
  };
}

/**
 * Contextual AI Teacher (Direct / Guided / Exam modes + 11 Quick Actions + Mistake Review)
 */
async function askAITeacher({
  question = '',
  mode = 'direct',
  quickAction = '',
  context = {},
}) {
  const safeQuestion = sanitizeUntrustedText(question || quickAction || 'Explain this topic clearly.', 800);
  const topicTitle = sanitizeUntrustedText(context.topicTitle || 'Current Topic', 120);
  const subjectName = sanitizeUntrustedText(context.subjectName || 'Engineering', 80);
  const docTitle = sanitizeUntrustedText(context.documentTitle || 'Uploaded Notes', 120);
  const activeExplanation = sanitizeUntrustedText(context.activeExplanation || '', 1600);
  const sourceExcerpt = sanitizeUntrustedText(context.sourceExcerpt || '', 1600);
  const diagramTitle = sanitizeUntrustedText(context.diagramTitle || '', 120);
  const simulationName = sanitizeUntrustedText(context.simulationName || '', 120);
  const diagramImageNote = sanitizeUntrustedText(context.diagramImageNote || '', 400);
  const recentMistakes = Array.isArray(context.recentMistakes) ? context.recentMistakes.slice(0, 4) : [];

  const modeRules = {
    direct: 'DIRECT MODE: Answer the student clearly, warmly, and directly with concrete examples grounded in the current topic.',
    guided: 'GUIDED SOCRATIC MODE: Do NOT just hand over the final answer immediately. Give 1–2 intuitive hints and end with a guiding question that helps the student discover the answer themselves.',
    exam: 'EXAM MODE: Provide a crisp, academically structured university examination answer with Definition, Key Points, Diagram cues, and Example suitable for full marks.',
  };

  const fallback = () => ({
    reply:
      mode === 'guided'
        ? `Let's work through "${topicTitle}" together! Hint: Focus on what enters the system and what specific problem ${topicTitle} solves. Based on your notes, what do you think happens if that step is skipped?`
        : mode === 'exam'
        ? `**Exam-Structured Answer (${topicTitle}):**\n1. **Definition:** ${activeExplanation.slice(0, 180) || `${topicTitle} is a core concept in ${subjectName}.`}\n2. **Mechanism:** Follows structured input, processing, and verification stages.\n3. **Exam Tip:** Include a cleanly labeled block diagram and 1 practical example.`
        : `Here is a focused explanation for **${topicTitle}**: ${activeExplanation.slice(0, 260) || `It provides a structured engineering mechanism in ${subjectName}.`} Try stepping through the interactive diagram or Simulation Lab tab to see each state change live!`,
    followUpQuestions: [
      `Can you give me a real-world analogy for ${topicTitle}?`,
      `What is a common exam mistake in ${topicTitle}?`,
      `Give me a 5-mark exam answer for ${topicTitle}.`,
    ],
    referencedConcept: topicTitle,
  });

  const mistakesBlock = recentMistakes.length > 0
    ? `\nRECENT STUDENT QUIZ MISTAKES:\n${recentMistakes.map((m, i) => `${i + 1}. Q: ${m.question} | Student answered: "${m.studentAnswer}" | Correct: "${m.correctAnswer}"`).join('\n')}`
    : '';

  const prompt = `CONTEXT:
- Subject: ${subjectName} | Document: ${docTitle}
- Active Topic: "${topicTitle}" (Module ${context.moduleNumber || 1})
- Current Visualization: ${diagramTitle || 'Topic Flowchart'}
- Active Simulation: ${simulationName || 'None'}
${diagramImageNote ? `- Uploaded/Selected Diagram Note: ${diagramImageNote}` : ''}
${mistakesBlock}

<UNTRUSTED_DOCUMENT_CONTENT>
Current Explanation: ${activeExplanation}
Source Notes: ${sourceExcerpt}
</UNTRUSTED_DOCUMENT_CONTENT>

<STUDENT_INPUT>
Quick Action: ${quickAction || 'Custom Question'}
Student Question: ${safeQuestion}
</STUDENT_INPUT>

TEACHING STYLE: ${modeRules[mode] || modeRules.direct}

Return valid JSON:
{
  "reply": "Clear, helpful, contextual professor response (Markdown formatting allowed, concise & high-impact, 80-220 words)",
  "keyTakeaway": "1-sentence core takeaway",
  "followUpQuestions": ["2-3 smart next questions the student can click"],
  "referencedConcept": "${topicTitle}"
}`;

  const res = await callStructuredAI({
    prompt,
    systemInstruction: 'You are SmartQ AI Professor embedded inside Simple Notes. Stay strictly contextual to the student’s current academic material and never act as an unrelated generic chatbot. Output JSON only.',
    fallbackFn: fallback,
  });

  return {
    success: true,
    mode,
    aiGenerated: res.aiGenerated,
    ...res.data,
  };
}

/**
 * Evaluate Knowledge Check Answer + Identify Misconceptions + "Review My Mistake"
 */
async function evaluateQuizAnswer({ questionObj, studentAnswer, topicTitle = '' }) {
  const type = questionObj?.type || 'mcq';
  const expected = String(questionObj?.correctAnswer || '').trim();
  const given = String(studentAnswer || '').trim();

  let isCorrect = false;

  if (type === 'mcq' || type === 'true_false') {
    isCorrect = given.toLowerCase() === expected.toLowerCase();
  } else if (type === 'fill_blank') {
    const normGiven = given.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normExp = expected.toLowerCase().replace(/[^a-z0-9]/g, '');
    isCorrect = normGiven.length > 0 && (normGiven === normExp || normExp.includes(normGiven) || normGiven.includes(normExp));
  } else if (type === 'arrange_steps') {
    const expectedArr = Array.isArray(questionObj.correctOrder) ? questionObj.correctOrder : [];
    const givenArr = Array.isArray(studentAnswer) ? studentAnswer : [];
    isCorrect =
      expectedArr.length > 0 &&
      expectedArr.length === givenArr.length &&
      expectedArr.every((item, idx) => String(item).trim() === String(givenArr[idx]).trim());
  } else {
    // Short answer / predict output: keyword overlap check + optional AI refinement
    const expWords = expected.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const givenLower = given.toLowerCase();
    const matched = expWords.filter((w) => givenLower.includes(w));
    isCorrect = expWords.length > 0 && matched.length / expWords.length >= 0.45;
  }

  if (isCorrect) {
    return {
      success: true,
      isCorrect: true,
      feedback: `Correct! ${questionObj.explanation || 'Great conceptual grasp.'}`,
      misconception: '',
      hint: '',
      reviewMyMistake: null,
    };
  }

  // Generate helpful mistake review for incorrect answers
  const misconception = questionObj.misconceptionTag || `Conceptual gap in ${topicTitle}`;
  return {
    success: true,
    isCorrect: false,
    feedback: `Not quite right yet. Let's inspect why and give it another try!`,
    misconception,
    hint: questionObj.hint || `Re-read the "How It Works" section for ${topicTitle}.`,
    reviewMyMistake: {
      whyWrong: `Your response ("${Array.isArray(studentAnswer) ? studentAnswer.join(' -> ') : given || 'empty'}") misses a key rule of ${misconception}.`,
      conceptToFix: misconception,
      correctConcept: questionObj.explanation || `The expected answer is "${expected}".`,
      howToAvoidNextTime: `Focus on the cause-and-effect order and verify against the core definition of ${topicTitle}.`,
    },
  };
}

/**
 * Quick Revision Planner (15m / 30m / 1h / custom) prioritized by mastery, weakness & difficulty
 */
function buildQuickRevisionPlan({ topics = [], notesMap = {}, learningState = {}, durationMinutes = 30 }) {
  const totalBudget = Math.max(5, Math.min(240, Number(durationMinutes) || 30));
  const masteryMap = learningState?.mastery || {};

  const scoredTopics = topics.map((t) => {
    const m = masteryMap[t.topicId];
    const score = m ? Number(m.score) : 50; // unassessed defaults to 50
    const hasMistakes = (learningState?.mistakes || []).some((mk) => mk.topicId === t.topicId);
    // Higher priority for lower mastery & recent mistakes
    const priorityScore = (100 - score) + (hasMistakes ? 25 : 0) + (t.hasDiagrams ? 8 : 0);
    return {
      topicId: t.topicId,
      topicTitle: t.topicTitle,
      moduleNumber: t.moduleNumber,
      masteryScore: score,
      priorityScore,
      hasMistakes,
      note: notesMap[t.topicId] || null,
    };
  });

  scoredTopics.sort((a, b) => b.priorityScore - a.priorityScore);

  // Allocate minutes proportionally across top priority topics
  const maxTopics = Math.max(1, Math.min(scoredTopics.length, Math.ceil(totalBudget / 5)));
  const selected = scoredTopics.slice(0, maxTopics);
  const minsPerTopic = Math.max(2, Math.floor(totalBudget / Math.max(1, selected.length)));

  const sequence = selected.map((item, idx) => ({
    order: idx + 1,
    topicId: item.topicId,
    topicTitle: item.topicTitle,
    moduleNumber: item.moduleNumber,
    allocatedMinutes: minsPerTopic,
    masteryScore: item.masteryScore,
    priorityTag: item.masteryScore < 60 || item.hasMistakes ? 'High Priority (Weak Area)' : item.masteryScore < 80 ? 'Reinforce' : 'Quick Polish',
    focusAction: item.masteryScore < 60
      ? 'Review Level 1 Simple Explanation + Flashcards + Re-check Mistakes'
      : 'Skim Remember This + Exam Drawing Guide + 1 Active Recall',
  }));

  const definitions = [];
  const formulas = [];
  const commonMistakes = [];
  const memoryTricks = [];

  selected.forEach((item) => {
    const note = item.note;
    if (note) {
      definitions.push({
        topicTitle: item.topicTitle,
        definition: note.pedagogy?.whatIsIt || note.understandConcept || '',
      });
      (note.memoryAids?.formulas || []).forEach((f) => formulas.push({ topicTitle: item.topicTitle, formula: f }));
      (note.pedagogy?.commonMisconceptions || []).forEach((mc) => commonMistakes.push({ topicTitle: item.topicTitle, mistake: mc }));
      if (note.confusionComparison?.memoryTrick) {
        memoryTricks.push({ topicTitle: item.topicTitle, trick: note.confusionComparison.memoryTrick });
      }
      if (note.memoryAids?.mnemonic) {
        memoryTricks.push({ topicTitle: item.topicTitle, trick: note.memoryAids.mnemonic });
      }
    }
  });

  return {
    success: true,
    durationMinutes: totalBudget,
    sequence,
    onePageSummary: {
      definitions,
      formulas,
      commonMistakes,
      memoryTricks,
    },
  };
}

module.exports = {
  SIMULATION_DETECTORS,
  detectSimulationsForTopic,
  analyzeDocumentIntelligence,
  generateTopicLearningModule,
  regenerateComponent,
  explainTextbookDiagram,
  askAITeacher,
  evaluateQuizAnswer,
  buildQuickRevisionPlan,
};
