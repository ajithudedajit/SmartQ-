/**
 * simpleNotesService.js — Backend Simple Notes Generation Service
 *
 * Implements:
 *   - Offline topic identification from module normalization results (Zero AI tokens used for topic extraction)
 *   - Rigorous academic topic validation & fuzzy deduplication (filters out subject titles, module headers, noise)
 *   - Preservation and association of embedded professor notes images
 *   - Grounded source text retrieval with token-conscious budgeting (~4,000–6,000 chars per topic)
 *   - Batch processing (max 2-3 topics per AI call) for optimal Groq ITPM compliance
 *   - Concise (~100–180 words) high-impact study notes with Dual Visuals (Exam Drawing Guide + Interactive Simulation)
 *   - Direct visual explanations for every diagram/figure
 *   - Strict JSON validation & sanitization
 */

'use strict';

const crypto = require('crypto');
const groqService = require('./groqService');

const PROMPT_VERSION = 'v2.0';

/**
 * Compute a deterministic hash of the document for persistent caching.
 */
function computeDocHash(normalizedDoc) {
  if (!normalizedDoc) return 'empty_doc';
  const basis = (normalizedDoc.documentId || '') +
    (normalizedDoc.documentTitle || '') +
    (normalizedDoc.totalPages || 0) +
    (normalizedDoc.modules || []).map(m => `${m.moduleNumber}-${(m.sections || []).length}`).join(':');
  return crypto.createHash('sha256').update(basis).digest('hex').slice(0, 16);
}

/**
 * Normalize a topic title to a canonical key for near-duplicate deduplication.
 * E.g., "The OSI Reference Model" -> "osi reference model",
 *       "1.1 Data Communication"  -> "data communication"
 */
function normalizeTopicKey(title = '') {
  return String(title || '')
    .toLowerCase()
    .replace(/^[\(\[\{]+|[\)\]\}]+$/g, '')
    .replace(/^(?:the|a|an)\s+/i, '')
    .replace(/^(?:\d+\.)+\d*\s*/, '') // Strip leading section numbering
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validate whether a heading is a legitimate academic topic candidate.
 * Strictly rejects:
 *   - Subject names (e.g. "Computer Networks")
 *   - Module headers (e.g. "Module 1", "Module 1 Overview")
 *   - Bracketed headers (e.g. "(Computer Network Module 1)")
 *   - University headers (e.g. "VTU Syllabus", "Lecture Notes")
 *   - Page numbers or trivial fragments
 */
function isValidTopicCandidate(rawHeading, subjectName = '', modNum = 1) {
  if (!rawHeading || typeof rawHeading !== 'string') return false;
  const trimmed = rawHeading.trim();
  if (trimmed.length < 3 || trimmed.length > 85) return false;

  // Reject bracketed or parenthetical headers
  if (/^[\(\[\{].*[\)\]\}]$/.test(trimmed)) return false;

  // Reject pure module/unit/chapter mentions
  if (/^(?:module|unit|chapter)\s*[-–:]?\s*[1-5IVX]+$/i.test(trimmed)) return false;
  if (/^(?:module|unit|chapter)\s*[-–:]?\s*[1-5IVX]+\s*[:–-]?\s*(?:overview|notes|contents|syllabus)$/i.test(trimmed)) return false;

  // Reject administrative / syllabus keywords
  if (/^(?:vtu|syllabus|lecture\s*notes|notes|department|dept\.?|program|course)\b/i.test(trimmed)) return false;
  if (/^page\s*\d+\s*(?:of\s*\d+)?$/i.test(trimmed)) return false;

  // Reject subject name match or subject + module combination
  const norm = normalizeTopicKey(trimmed);
  const normSub = normalizeTopicKey(subjectName);
  if (norm === normSub) return false;
  if (norm.includes(normSub) && (norm.includes('module') || trimmed.length < 38)) return false;

  return true;
}

/**
 * Extract clean, well-bounded topics from normalizedDoc modules.
 * Strictly uses local text processing — NEVER calls AI to identify topics.
 */
function extractTopicsFromDocument(normalizedDoc) {
  if (!normalizedDoc || !Array.isArray(normalizedDoc.modules) || normalizedDoc.modules.length === 0) {
    return {
      success: false,
      docHash: 'empty',
      subjectCode: normalizedDoc?.subjectCode || 'BCS502',
      subjectName: normalizedDoc?.subjectName || 'Computer Networks',
      topics: [],
      totalTopics: 0,
    };
  }

  const docHash = computeDocHash(normalizedDoc);
  const subjectCode = normalizedDoc.subjectCode || 'BCS502';
  const subjectName = normalizedDoc.subjectName || 'Computer Networks';
  const allTopics = [];

  for (const mod of normalizedDoc.modules) {
    const modNum = mod.moduleNumber || 1;
    const modTitle = mod.moduleTitle || mod.title || `Module ${modNum}`;
    const sections = Array.isArray(mod.sections) ? mod.sections : [];
    const modImages = Array.isArray(mod.images) ? mod.images : [];

    if (sections.length === 0) {
      // Fallback: If no sections identified, use module title as a single topic
      const combinedText = (mod.content || '').slice(0, 6000);
      const sourcePages = mod.sourcePages || mod.pageNumbers || [1];
      const matchedImages = modImages.filter(img => sourcePages.includes(img.pageNumber));

      allTopics.push({
        topicId: `m${modNum}-t1`,
        moduleNumber: modNum,
        moduleTitle: modTitle,
        topicTitle: modTitle,
        sourcePages,
        sourceText: combinedText,
        charCount: combinedText.length,
        images: matchedImages.slice(0, 3),
      });
      continue;
    }

    let topicIndex = 1;
    const topicMapByNormKey = new Map(); // normKey -> topic object

    for (const sec of sections) {
      let rawHeading = (sec.heading || '').trim();

      // Clean leading markdown or module prefixes
      rawHeading = rawHeading.replace(/^#+\s*/, '').trim();
      rawHeading = rawHeading.replace(/^(?:module|unit|chapter)\s*[-–:]?\s*\d+\s*[-–:]?\s*/i, '').trim();

      // Validate academic topic candidate
      if (!isValidTopicCandidate(rawHeading, subjectName, modNum)) {
        continue;
      }

      const normKey = normalizeTopicKey(rawHeading);
      if (!normKey) continue;

      const secContent = (sec.content || sec.sourceText || '').trim();
      const sourcePages = Array.isArray(sec.sourcePages) && sec.sourcePages.length > 0
        ? sec.sourcePages
        : (sec.pageNumbers || mod.sourcePages || [1]);

      // Collect professor figures for this section
      const secImages = Array.isArray(sec.images) ? sec.images : [];
      const candidateImages = [...secImages, ...modImages.filter(img => sourcePages.includes(img.pageNumber))];
      const uniqueImages = [];
      for (const img of candidateImages) {
        if (img?.dataUrl && !uniqueImages.some(u => u.dataUrl === img.dataUrl)) {
          uniqueImages.push(img);
        }
      }

      // Budget source text to ~4,000–6,000 chars without chopping words
      let budgetedText = secContent;
      if (budgetedText.length > 6000) {
        budgetedText = budgetedText.slice(0, 6000);
        const lastPeriod = budgetedText.lastIndexOf('.');
        if (lastPeriod > 4000) {
          budgetedText = budgetedText.slice(0, lastPeriod + 1);
        }
      }

      // Deduplicate near-duplicates: merge sourcePages and sourceText if already seen
      if (topicMapByNormKey.has(normKey)) {
        const existing = topicMapByNormKey.get(normKey);
        // Merge pages
        const mergedPages = Array.from(new Set([...existing.sourcePages, ...sourcePages])).sort((a, b) => a - b);
        existing.sourcePages = mergedPages;
        // Append text if under limit
        if (existing.sourceText.length < 5000 && budgetedText.length > 0) {
          existing.sourceText += '\n\n' + budgetedText;
          if (existing.sourceText.length > 6000) {
            existing.sourceText = existing.sourceText.slice(0, 6000);
          }
          existing.charCount = existing.sourceText.length;
        }
        // Merge images
        for (const img of uniqueImages) {
          if (!existing.images.some(e => e.dataUrl === img.dataUrl)) {
            existing.images.push(img);
          }
        }
        continue;
      }

      const newTopic = {
        topicId: `m${modNum}-t${topicIndex}`,
        moduleNumber: modNum,
        moduleTitle: modTitle,
        topicTitle: rawHeading,
        sourcePages,
        sourceText: budgetedText,
        charCount: budgetedText.length,
        images: uniqueImages.slice(0, 3),
      };

      topicMapByNormKey.set(normKey, newTopic);
      topicIndex++;
    }

    // If all section headings were filtered out, provide fallback module topic
    if (topicMapByNormKey.size === 0) {
      const combinedText = sections.map(s => s.content || '').join('\n\n').slice(0, 6000);
      const sourcePages = mod.sourcePages || mod.pageNumbers || [1];
      allTopics.push({
        topicId: `m${modNum}-t1`,
        moduleNumber: modNum,
        moduleTitle: modTitle,
        topicTitle: modTitle,
        sourcePages,
        sourceText: combinedText,
        charCount: combinedText.length,
        images: modImages.slice(0, 3),
      });
    } else {
      allTopics.push(...topicMapByNormKey.values());
    }
  }

  return {
    success: true,
    docHash,
    promptVersion: PROMPT_VERSION,
    subjectCode,
    subjectName,
    topics: allTopics,
    totalTopics: allTopics.length,
  };
}

/**
 * System instruction for concise, textbook-style conceptual notes with dual visuals.
 * Reduced content (~100–180 words per topic) with practical real-world usages and exam clarity.
 */
const SYSTEM_INSTRUCTION = `You are a distinguished university professor and academic author creating visual, concise, easy-to-understand study notes for engineering students.
GOAL:
Transform complex technical syllabus notes into simple, high-yield digital study notes (~100–180 words per topic).
Prioritize crystal-clear understanding and practical relevance over walls of textbook text.

STRICT WRITING RULES:
1. WORD COUNT: Keep total explanatory text between 100 and 180 words per topic. Never output verbose walls of text.
2. UNDERSTAND THE CONCEPT: 1-2 concise, clear sentences in plain English (20-35 words).
3. HOW IT WORKS: Exactly 3 to 4 short, numbered or bulleted steps explaining the core mechanism (30-50 words).
4. REAL-WORLD APPLICATION: 1 practical, relatable everyday technology example (e.g., Netflix video buffering, WhatsApp messaging, home Wi-Fi router) (25-45 words).
5. DUAL VISUALS:
   a) EXAM DRAWING GUIDE: Clear instructions and a reproducible schematic specification formatted for university written examinations (what to draw, key components to label for marks, drawing tips).
   b) INTERACTIVE SIMULATION: A clean state/node diagram with 3-5 nodes, connections, and interactive step descriptions.
6. VISUAL EXPLANATION: Direct narrative explanation of what the visual illustrates and how it connects to the concept (25-40 words).
7. REMEMBER THIS: Exactly 2 to 3 high-yield exam takeaways.
8. QUICK CHECK: Exactly 1 scenario or conceptual check question with a crisp answer.
9. OUTPUT ONLY valid JSON adhering to the specified schema.`;

/**
 * Validate and sanitize generated note object.
 */
function sanitizeNoteObject(rawNote, topicFallback) {
  const note = rawNote || {};

  const understandConcept = typeof note.understandConcept === 'string' && note.understandConcept.trim()
    ? note.understandConcept.trim()
    : (typeof note.definition === 'string' && note.definition.trim() ? note.definition.trim() : `Core academic concept for ${topicFallback.topicTitle}.`);

  const howItWorks = Array.isArray(note.howItWorks) && note.howItWorks.length > 0
    ? note.howItWorks.filter(Boolean).map(String)
    : (typeof note.explanation === 'string' && note.explanation.trim()
        ? note.explanation.split(/(?<=\.)\s+/).filter(s => s.length > 10).slice(0, 4)
        : ['Transmits signals across physical transmission channels.', 'Applies framing and error verification protocols.', 'Delivers payload to destination application.']);

  const realWorldApplication = typeof note.realWorldApplication === 'string' && note.realWorldApplication.trim()
    ? note.realWorldApplication.trim()
    : (typeof note.realLifeExample === 'string' && note.realLifeExample.trim() ? note.realLifeExample.trim() : `Used in everyday consumer networking and cloud communication systems.`);

  const visualExplanation = typeof note.visualExplanation === 'string' && note.visualExplanation.trim()
    ? note.visualExplanation.trim()
    : `This diagram illustrates the directional flow of signals and the functional interaction between core components during operation.`;

  // Exam Drawing Guide
  const rawGuide = note.examDrawingGuide || {};
  const examDrawingGuide = {
    title: typeof rawGuide.title === 'string' && rawGuide.title.trim()
      ? rawGuide.title.trim()
      : `Exam Schematic: ${topicFallback.topicTitle}`,
    whatToDraw: typeof rawGuide.whatToDraw === 'string' && rawGuide.whatToDraw.trim()
      ? rawGuide.whatToDraw.trim()
      : 'Draw clean rectangular blocks for the primary entities connected with directional arrows showing signal flow.',
    componentsToLabel: Array.isArray(rawGuide.componentsToLabel) && rawGuide.componentsToLabel.length > 0
      ? rawGuide.componentsToLabel.filter(Boolean).map(String)
      : ['Sender / Source', 'Transmission Channel', 'Receiver / Sink', 'Protocol Rules'],
    drawingTips: typeof rawGuide.drawingTips === 'string' && rawGuide.drawingTips.trim()
      ? rawGuide.drawingTips.trim()
      : 'Use neat ruled lines, write label names clearly inside boxes, and indicate arrow directions clearly for full exam marks.',
  };

  // Interactive Simulation / Diagram
  const rawSim = note.interactiveSimulation || note.diagram || {};
  const rawNodes = Array.isArray(rawSim.nodes) ? rawSim.nodes : [];
  const nodes = rawNodes.length > 0
    ? rawNodes.slice(0, 6).map((n, i) => ({
        id: String(n.id || i + 1),
        label: String(n.label || `Node ${i + 1}`).slice(0, 40),
        role: String(n.role || n.description || 'Component').slice(0, 50),
        description: String(n.description || '').slice(0, 90),
      }))
    : [
        { id: '1', label: 'Sender', role: 'Source Node', description: 'Originates data stream' },
        { id: '2', label: 'Medium', role: 'Physical Path', description: 'Carries raw electromagnetic signals' },
        { id: '3', label: 'Receiver', role: 'Destination Node', description: 'Decodes payload and sends ACK' },
      ];

  const rawConnections = Array.isArray(rawSim.connections) ? rawSim.connections : [];
  const connections = rawConnections.length > 0
    ? rawConnections.slice(0, 8).map(c => ({
        from: String(c.from),
        to: String(c.to),
        label: String(c.label || '').slice(0, 30),
      }))
    : [
        { from: '1', to: '2', label: 'Transmit' },
        { from: '2', to: '3', label: 'Receive' },
      ];

  const rawSteps = Array.isArray(rawSim.steps) ? rawSim.steps : [];
  const steps = rawSteps.length > 0
    ? rawSteps.slice(0, 5).map((s, idx) => ({
        step: Number(s.step || idx + 1),
        activeNodeId: String(s.activeNodeId || '1'),
        action: String(s.action || s.title || `Step ${idx + 1} processing`).slice(0, 110),
      }))
    : [
        { step: 1, activeNodeId: '1', action: 'Sender prepares and frames data packet' },
        { step: 2, activeNodeId: '2', action: 'Signals propagate through the medium' },
        { step: 3, activeNodeId: '3', action: 'Receiver accepts and acknowledges arrival' },
      ];

  const interactiveSimulation = {
    title: String(rawSim.title || topicFallback.topicTitle).slice(0, 60),
    nodes,
    connections,
    steps,
  };

  const rememberThis = Array.isArray(note.rememberThis) && note.rememberThis.length > 0
    ? note.rememberThis.filter(Boolean).map(String)
    : (Array.isArray(note.importantPoints) && note.importantPoints.length > 0
        ? note.importantPoints.filter(Boolean).map(String)
        : ['Key principle verified in university examination standards.', 'Always label boundary conditions and protocol rules.']);

  const rawCheck = note.quickCheck || {};
  const quickCheck = {
    question: typeof rawCheck.question === 'string' && rawCheck.question.trim()
      ? rawCheck.question.trim()
      : `Why is this mechanism critical in real-world networking?`,
    answer: typeof rawCheck.answer === 'string' && rawCheck.answer.trim()
      ? rawCheck.answer.trim()
      : `It guarantees reliable, synchronized communication across disparate computing environments.`,
  };

  return {
    topicId: note.topicId || topicFallback.topicId,
    topicTitle: note.topicTitle || topicFallback.topicTitle,
    moduleNumber: note.moduleNumber || topicFallback.moduleNumber || 1,
    sourcePages: Array.isArray(note.sourcePages) && note.sourcePages.length > 0
      ? note.sourcePages
      : (topicFallback.sourcePages || [1]),
    images: Array.isArray(topicFallback.images) ? topicFallback.images : [],

    // Core Concise Sections (~100–180 words total)
    understandConcept,
    howItWorks,
    realWorldApplication,
    visualExplanation,
    examDrawingGuide,
    interactiveSimulation,
    rememberThis,
    quickCheck,

    // Backward-Compatibility Aliases
    definition: understandConcept,
    explanation: howItWorks.join(' '),
    realLifeExample: realWorldApplication,
    diagram: {
      type: 'flowchart',
      title: interactiveSimulation.title,
      nodes: interactiveSimulation.nodes,
      connections: interactiveSimulation.connections,
    },
    importantPoints: rememberThis,
    quickRevision: visualExplanation,
    typesOrClassification: Array.isArray(note.typesOrClassification) ? note.typesOrClassification : [],
    workingOrProcess: howItWorks.map((desc, idx) => ({ step: idx + 1, title: `Step ${idx + 1}`, description: desc })),
    advantagesAndDisadvantages: {
      advantages: Array.isArray(note.advantagesAndDisadvantages?.advantages) ? note.advantagesAndDisadvantages.advantages : [],
      disadvantages: Array.isArray(note.advantagesAndDisadvantages?.disadvantages) ? note.advantagesAndDisadvantages.disadvantages : [],
    },
  };
}

/**
 * Generate notes for a batch of 1 to 3 topics using Groq AI.
 * Keeps input bounded to satisfy free-tier rate limits and prevent 413 errors.
 */
async function generateNotesBatch({ topics = [], subjectCode = '', subjectName = '' }) {
  if (!Array.isArray(topics) || topics.length === 0) {
    return { success: true, notes: [] };
  }

  // Strictly enforce max 3 topics per AI call
  const batch = topics.slice(0, 3);

  const topicsPromptBlock = batch.map((t, idx) => {
    return `--- TOPIC ${idx + 1} OF ${batch.length} ---
TOPIC ID: "${t.topicId}"
MODULE: Module ${t.moduleNumber || 1}
TOPIC TITLE: "${t.topicTitle}"
SOURCE PAGES: [${(t.sourcePages || [1]).join(', ')}]
RELEVANT EXTRACTED SOURCE TEXT:
${t.sourceText || '(Brief syllabus notes)'}
`;
  }).join('\n\n');

  const prompt = `Course: ${subjectName} (${subjectCode})
Generate concise, visual, high-yield study notes (~100–180 words per topic) with Dual Visuals (Exam Drawing Guide + Interactive Simulation) for the following ${batch.length} topic(s).

${topicsPromptBlock}

REQUIRED JSON OUTPUT FORMAT:
{
  "notes": [
    {
      "topicId": "exact topic ID from above",
      "topicTitle": "exact topic title",
      "moduleNumber": 1,
      "sourcePages": [1, 2],
      "understandConcept": "Crystal-clear plain English definition/meaning in 1-2 concise sentences (20-35 words).",
      "howItWorks": [
        "Step 1: Concise description of first phase or component mechanism.",
        "Step 2: Concise description of transmission or processing mechanism.",
        "Step 3: Concise description of receiver handling or validation."
      ],
      "realWorldApplication": "Everyday relatable practical tech usage (e.g. Netflix video streaming or WhatsApp chat) (25-40 words).",
      "visualExplanation": "Direct simple explanation of what the diagram/visual illustrates and how it relates to the concept (25-40 words).",
      "examDrawingGuide": {
        "title": "Exact Schematic Title for University Examination",
        "whatToDraw": "Clear, direct drawing steps for students using pen/pencil in exam.",
        "componentsToLabel": ["Sender", "Receiver", "Transmission Medium", "Protocol Rules"],
        "drawingTips": "High-marks tip (e.g. Draw neat labeled rectangles and show directional signal arrows)."
      },
      "interactiveSimulation": {
        "title": "Simulation Title",
        "nodes": [
          { "id": "1", "label": "Sender", "role": "Source", "description": "Creates message frame" },
          { "id": "2", "label": "Transmission Path", "role": "Medium", "description": "Transmits raw signal" },
          { "id": "3", "label": "Receiver", "role": "Destination", "description": "Decodes payload" }
        ],
        "connections": [
          { "from": "1", "to": "2", "label": "Sends Signal" },
          { "from": "2", "to": "3", "label": "Delivers" }
        ],
        "steps": [
          { "step": 1, "activeNodeId": "1", "action": "Sender formats and buffers the payload" },
          { "step": 2, "activeNodeId": "2", "action": "Signal propagates across the channel" },
          { "step": 3, "activeNodeId": "3", "action": "Receiver performs checksum validation" }
        ]
      },
      "rememberThis": [
        "High-yield exam takeaway 1",
        "High-yield exam takeaway 2"
      ],
      "quickCheck": {
        "question": "Quick 1-line concept check question",
        "answer": "Direct, clear answer explaining why"
      }
    }
  ]
}`;

  const rawJson = await groqService.callGroq(prompt, SYSTEM_INSTRUCTION);
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    throw new Error(`Failed to parse Groq notes JSON response: ${err.message}. Raw output snippet: ${rawJson.slice(0, 150)}`);
  }

  const rawNotesList = Array.isArray(parsed?.notes) ? parsed.notes : (Array.isArray(parsed) ? parsed : [parsed]);

  const sanitizedNotes = batch.map(topic => {
    const matched = rawNotesList.find(n => n?.topicId === topic.topicId) ||
      rawNotesList.find(n => n?.topicTitle?.toLowerCase() === topic.topicTitle.toLowerCase()) ||
      rawNotesList[0];
    return sanitizeNoteObject(matched, topic);
  });

  return {
    success: true,
    notes: sanitizedNotes,
  };
}

module.exports = {
  PROMPT_VERSION,
  computeDocHash,
  normalizeTopicKey,
  isValidTopicCandidate,
  extractTopicsFromDocument,
  generateNotesBatch,
  sanitizeNoteObject,
};
