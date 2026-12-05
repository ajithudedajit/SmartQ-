/**
 * QuestionGenerationStudio.jsx
 * SmartQ — Academic Assessment Configuration Workspace
 *
 * Implements:
 * - Module-wise Practice (1 module, Q1 a,b,c with separate topic selection per part)
 * - IA-1:
 *     CASE 1: Modules 1 & 2 -> Q1/Q2 Module 1, Q3/Q4 Module 2 (Fixed)
 *     CASE 2: Modules 1, 2 & 3 -> Q1/Q2 Module 1; Q3/Q4 Mode A (Module 2 Only) OR Mode B (Combination of Module 2 and Module 3 with independent subpart choice)
 * - IA-2:
 *     CASE 1: Modules 4 & 5 -> Q1/Q2 Module 4, Q3/Q4 Module 5 (Fixed)
 *     CASE 2: Modules 3, 4 & 5 -> Q1/Q2 Mode A (Module 4 Only) OR Mode B (Combination of Module 3 and Module 4 with independent subpart choice); Q3/Q4 Module 5 ONLY
 * - Full VTU Semester Examination (100 Marks, Modules 1 to 5)
 * - MCQ Generation Studio
 * - STEP 8: Pre-Generation Review showing Question Part, Selected Module, and Selected Topics before execution
 */

import { useState, useMemo, useEffect } from 'react';
import {
  Sparkles,
  Loader2,
  AlertTriangle,
  GraduationCap,
  Check,
  Lock,
  X,
  Sliders,
  Layers,
  HelpCircle,
  BookOpen,
} from 'lucide-react';

function cleanTopicsList(rawTopics = []) {
  const seen = new Set();
  const cleaned = [];
  for (const item of rawTopics) {
    if (!item || typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (/^[([{}].*[)\]}]$/.test(trimmed)) continue;
    if (/\b(?:module|unit|chapter)\s*[-–:]?\s*[1-5IVX]+\b/i.test(trimmed)) continue;
    if (/^(?:vtu|syllabus|notes|lecture notes|department)\b/i.test(trimmed)) continue;
    const lowerKey = trimmed.toLowerCase();
    if (!seen.has(lowerKey)) {
      seen.add(lowerKey);
      cleaned.push(trimmed);
    }
  }
  return cleaned;
}

function getTopicsForModule(doc, modNum) {
  const modData = doc?.modules?.find((m) => Number(m.moduleNumber) === Number(modNum));
  if (!modData) return [];
  const raw = (modData.topics && modData.topics.length > 0)
    ? modData.topics
    : (modData.sections || []).map((s) => s.heading);
  return cleanTopicsList(raw);
}

function getTopicsForAllowedModules(doc, allowedModules = []) {
  const result = [];
  const seen = new Set();
  for (const m of allowedModules) {
    const list = getTopicsForModule(doc, m);
    for (const t of list) {
      const key = `${m}:::${t.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push({
          topic: t,
          moduleNumber: Number(m),
          badge: `[M${m}]`,
        });
      }
    }
  }
  return result;
}

function getQuestionsStructure(
  scheme,
  availableMods,
  selectedMod,
  defaultM = 8,
  iaScheme = '10_10_5',
  ia1Mode = 'module_2_only',
  ia2Mode = 'module_4_only'
) {
  if (scheme === 'practice') {
    let m1 = defaultM, m2 = defaultM, m3 = Math.max(1, 25 - (defaultM * 2));
    return [
      {
        questionNumber: 1,
        title: `QUESTION 1 – MODULE ${selectedMod} (25 MARKS)`,
        description: `Configure topic selection separately for each question subpart`,
        allowedModules: [selectedMod],
        fixedModule: selectedMod,
        selectableModules: [selectedMod],
        parts: [
          { partKey: '1a', label: 'a', marks: m1, allowedModules: [selectedMod], fixedModule: selectedMod, selectableModules: [selectedMod], bloomLevel: 'L1' },
          { partKey: '1b', label: 'b', marks: m2, allowedModules: [selectedMod], fixedModule: selectedMod, selectableModules: [selectedMod], bloomLevel: 'L2' },
          { partKey: '1c', label: 'c', marks: m3, allowedModules: [selectedMod], fixedModule: selectedMod, selectableModules: [selectedMod], bloomLevel: 'L3' },
        ],
      },
    ];
  }

  if (scheme === 'ia1' || scheme === 'ia') {
    let m1 = 10, m2 = 10, m3 = 5;
    if (iaScheme === '8_8_9') { m1 = 8; m2 = 8; m3 = 9; }
    else if (iaScheme === '12_8_5') { m1 = 12; m2 = 8; m3 = 5; }

    const hasM3 = availableMods.includes(3);
    const isCombination = hasM3 && ia1Mode === 'combination_2_3';
    const q3q4Allowed = isCombination ? [2, 3] : [2];
    const q3q4Fixed = isCombination ? null : 2;
    const q3q4TitleSuffix = isCombination ? 'MODULE 2 OR MODULE 3' : 'MODULE 2 ONLY';

    return [
      {
        questionNumber: 1,
        title: 'QUESTION 1 – MODULE 1 (25 MARKS)',
        description: 'Topics derived strictly from Module 1',
        allowedModules: [1],
        fixedModule: 1,
        selectableModules: [1],
        parts: [
          { partKey: '1a', label: 'a', marks: m1, allowedModules: [1], fixedModule: 1, selectableModules: [1], bloomLevel: 'L1' },
          { partKey: '1b', label: 'b', marks: m2, allowedModules: [1], fixedModule: 1, selectableModules: [1], bloomLevel: 'L2' },
          { partKey: '1c', label: 'c', marks: m3, allowedModules: [1], fixedModule: 1, selectableModules: [1], bloomLevel: 'L3' },
        ],
      },
      {
        questionNumber: 2,
        title: 'QUESTION 2 [OR] – MODULE 1 (25 MARKS)',
        description: 'Alternative OR question for Section 1 · Topics derived strictly from Module 1',
        allowedModules: [1],
        fixedModule: 1,
        selectableModules: [1],
        parts: [
          { partKey: '2a', label: 'a', marks: m1, allowedModules: [1], fixedModule: 1, selectableModules: [1], bloomLevel: 'L1' },
          { partKey: '2b', label: 'b', marks: m2, allowedModules: [1], fixedModule: 1, selectableModules: [1], bloomLevel: 'L2' },
          { partKey: '2c', label: 'c', marks: m3, allowedModules: [1], fixedModule: 1, selectableModules: [1], bloomLevel: 'L3' },
        ],
      },
      {
        questionNumber: 3,
        title: `QUESTION 3 – ${q3q4TitleSuffix} (25 MARKS)`,
        description: isCombination
          ? 'Each sub-question independently chooses Module 2 or Module 3'
          : 'Topics derived strictly from Module 2',
        allowedModules: q3q4Allowed,
        fixedModule: q3q4Fixed,
        selectableModules: q3q4Allowed,
        parts: [
          { partKey: '3a', label: 'a', marks: m1, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L1' },
          { partKey: '3b', label: 'b', marks: m2, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L2' },
          { partKey: '3c', label: 'c', marks: m3, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L3' },
        ],
      },
      {
        questionNumber: 4,
        title: `QUESTION 4 [OR] – ${q3q4TitleSuffix} (25 MARKS)`,
        description: isCombination
          ? 'Alternative OR question for Section 2 · Each sub-question independently chooses Module 2 or Module 3'
          : 'Alternative OR question for Section 2 · Topics derived strictly from Module 2',
        allowedModules: q3q4Allowed,
        fixedModule: q3q4Fixed,
        selectableModules: q3q4Allowed,
        parts: [
          { partKey: '4a', label: 'a', marks: m1, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L1' },
          { partKey: '4b', label: 'b', marks: m2, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L2' },
          { partKey: '4c', label: 'c', marks: m3, allowedModules: q3q4Allowed, fixedModule: q3q4Fixed, selectableModules: q3q4Allowed, bloomLevel: 'L3' },
        ],
      },
    ];
  }

  if (scheme === 'ia2') {
    let m1 = 10, m2 = 10, m3 = 5;
    if (iaScheme === '8_8_9') { m1 = 8; m2 = 8; m3 = 9; }
    else if (iaScheme === '12_8_5') { m1 = 12; m2 = 8; m3 = 5; }

    const hasM3 = availableMods.includes(3);
    const isCombination = hasM3 && ia2Mode === 'combination_3_4';
    const q1q2Allowed = isCombination ? [3, 4] : [4];
    const q1q2Fixed = isCombination ? null : 4;
    const q1q2TitleSuffix = isCombination ? 'MODULE 3 OR MODULE 4' : 'MODULE 4 ONLY';

    return [
      {
        questionNumber: 1,
        title: `QUESTION 1 – ${q1q2TitleSuffix} (25 MARKS)`,
        description: isCombination
          ? 'Each sub-question independently chooses Module 3 or Module 4'
          : 'Topics derived strictly from Module 4',
        allowedModules: q1q2Allowed,
        fixedModule: q1q2Fixed,
        selectableModules: q1q2Allowed,
        parts: [
          { partKey: '1a', label: 'a', marks: m1, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L1' },
          { partKey: '1b', label: 'b', marks: m2, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L2' },
          { partKey: '1c', label: 'c', marks: m3, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L3' },
        ],
      },
      {
        questionNumber: 2,
        title: `QUESTION 2 [OR] – ${q1q2TitleSuffix} (25 MARKS)`,
        description: isCombination
          ? 'Alternative OR question for Section 1 · Each sub-question independently chooses Module 3 or Module 4'
          : 'Alternative OR question for Section 1 · Topics derived strictly from Module 4',
        allowedModules: q1q2Allowed,
        fixedModule: q1q2Fixed,
        selectableModules: q1q2Allowed,
        parts: [
          { partKey: '2a', label: 'a', marks: m1, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L1' },
          { partKey: '2b', label: 'b', marks: m2, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L2' },
          { partKey: '2c', label: 'c', marks: m3, allowedModules: q1q2Allowed, fixedModule: q1q2Fixed, selectableModules: q1q2Allowed, bloomLevel: 'L3' },
        ],
      },
      {
        questionNumber: 3,
        title: 'QUESTION 3 – MODULE 5 ONLY (25 MARKS)',
        description: 'Topics derived strictly from Module 5',
        allowedModules: [5],
        fixedModule: 5,
        selectableModules: [5],
        parts: [
          { partKey: '3a', label: 'a', marks: m1, allowedModules: [5], fixedModule: 5, selectableModules: [5], bloomLevel: 'L1' },
          { partKey: '3b', label: 'b', marks: m2, allowedModules: [5], fixedModule: 5, selectableModules: [5], bloomLevel: 'L2' },
          { partKey: '3c', label: 'c', marks: m3, allowedModules: [5], fixedModule: 5, selectableModules: [5], bloomLevel: 'L3' },
        ],
      },
      {
        questionNumber: 4,
        title: 'QUESTION 4 [OR] – MODULE 5 ONLY (25 MARKS)',
        description: 'Alternative OR question for Section 2 · Topics derived strictly from Module 5',
        allowedModules: [5],
        fixedModule: 5,
        selectableModules: [5],
        parts: [
          { partKey: '4a', label: 'a', marks: m1, allowedModules: [5], fixedModule: 5, selectableModules: [5], bloomLevel: 'L1' },
          { partKey: '4b', label: 'b', marks: m2, allowedModules: [5], fixedModule: 5, selectableModules: [5], bloomLevel: 'L2' },
          { partKey: '4c', label: 'c', marks: m3, allowedModules: [5], fixedModule: 5, selectableModules: [5], bloomLevel: 'L3' },
        ],
      },
    ];
  }

  if (scheme === 'full_exam') {
    return [1, 2, 3, 4, 5].map((m) => ({
      questionNumber: m,
      title: `MODULE ${m} (QUESTION PAIR Q.${m * 2 - 1} / Q.${m * 2})`,
      description: `Topics for Module ${m} (20 Marks attempted)`,
      allowedModules: [m],
      fixedModule: m,
      selectableModules: [m],
      parts: [
        { partKey: `${m}a`, label: 'a', marks: 8, allowedModules: [m], fixedModule: m, selectableModules: [m], bloomLevel: 'L1' },
        { partKey: `${m}b`, label: 'b', marks: 8, allowedModules: [m], fixedModule: m, selectableModules: [m], bloomLevel: 'L2' },
        { partKey: `${m}c`, label: 'c', marks: 4, allowedModules: [m], fixedModule: m, selectableModules: [m], bloomLevel: 'L3' },
      ],
    }));
  }

  return [];
}

export default function QuestionGenerationStudio({
  normalizedDoc,
  onGeneratePaper,
  onGenerateMCQs,
  isGenerating,
  generationError,
}) {
  const availableModules = useMemo(
    () => (normalizedDoc?.availableModules && normalizedDoc.availableModules.length > 0)
      ? Array.from(new Set(normalizedDoc.availableModules.map(Number))).sort((a, b) => a - b)
      : [1],
    [normalizedDoc?.availableModules]
  );

  const isFullExamAllowed = availableModules.length === 5;
  const isIA1Allowed = availableModules.includes(1) && availableModules.includes(2);
  const isIA1HasM3 = availableModules.includes(1) && availableModules.includes(2) && availableModules.includes(3);
  const isIA2Allowed = availableModules.includes(4) && availableModules.includes(5);
  const isIA2HasM3 = availableModules.includes(3) && availableModules.includes(4) && availableModules.includes(5);

  // Subject and Course Code
  const [userSubjectName, setUserSubjectName] = useState(null);
  const subjectName = userSubjectName ?? (normalizedDoc?.detectedSubjectName || 'Computer Networks');

  const [userSubjectCode, setUserSubjectCode] = useState(null);
  const subjectCode = userSubjectCode ?? (normalizedDoc?.detectedSubjectCode || 'BCS502');

  // Upfront Modal State
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmCourse, setConfirmCourse] = useState(null);
  const [confirmCode, setConfirmCode] = useState(null);
  const [confirmSemester, setConfirmSemester] = useState('5th [A,B]');
  const [confirmDate, setConfirmDate] = useState(() => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}/${d.getFullYear()}`;
  });
  const [confirmCoordinator, setConfirmCoordinator] = useState('Prof. Vijayalaxmi N');
  const [confirmIaScheme, setConfirmIaScheme] = useState('10_10_5');

  const activeCourse = confirmCourse ?? subjectName;
  const activeCode = confirmCode ?? subjectCode;

  // Selected Scheme
  const [chosenScheme, setChosenScheme] = useState('practice');
  const examScheme = useMemo(() => {
    if (chosenScheme === 'full_exam' && !isFullExamAllowed) return 'practice';
    if (chosenScheme === 'ia2' && !isIA2Allowed) return isIA1Allowed ? 'ia1' : 'practice';
    if (chosenScheme === 'ia1' && !isIA1Allowed) return 'practice';
    return chosenScheme;
  }, [chosenScheme, isFullExamAllowed, isIA1Allowed, isIA2Allowed]);

  // Selected module for practice/MCQ
  const [selectedModule, setSelectedModule] = useState(availableModules[0] || 1);

  // IA-1 and IA-2 Allocation Modes
  const [ia1Mode, setIa1Mode] = useState('module_2_only');
  const [ia2Mode, setIa2Mode] = useState('module_4_only');

  // Independent Sub-Question Module Selection: Map of partKey -> assignedModuleNumber
  const [subpartModuleChoice, setSubpartModuleChoice] = useState({});

  // Difficulty & Blooms
  const [difficulty, setDifficulty] = useState('intermediate');
  const [selectedBlooms, setSelectedBlooms] = useState(['L2', 'L3']);

  // Question counts & marks
  const [numQuestions, setNumQuestions] = useState(5);
  const [defaultMarks, setDefaultMarks] = useState(8);

  // Active Questions Structure
  const activeQuestions = useMemo(() => {
    return getQuestionsStructure(
      examScheme,
      availableModules,
      selectedModule,
      defaultMarks,
      confirmIaScheme,
      ia1Mode,
      ia2Mode
    );
  }, [examScheme, availableModules, selectedModule, defaultMarks, confirmIaScheme, ia1Mode, ia2Mode]);

  // Per-Question Part Selected Topics State: Map of partKey -> Array of { topic, moduleNumber }
  const [partSelectedTopics, setPartSelectedTopics] = useState({});

  // Helper to resolve currently assigned module for a subpart
  function getAssignedModuleForPart(p) {
    if (p.fixedModule) return p.fixedModule;
    if (subpartModuleChoice[p.partKey] && p.allowedModules.includes(subpartModuleChoice[p.partKey])) {
      return subpartModuleChoice[p.partKey];
    }
    return p.allowedModules[0];
  }

  // Auto-initialize default topics when activeQuestions or subpart module choices change
  useEffect(() => {
    if (examScheme === 'mcq') return;

    setPartSelectedTopics((prev) => {
      const next = { ...prev };
      let updated = false;

      activeQuestions.forEach((q) => {
        q.parts.forEach((p) => {
          const assignedMod = getAssignedModuleForPart(p);
          const currentList = next[p.partKey] || [];

          // Verify existing topics belong strictly to assignedMod
          const validList = currentList.filter(
            (t) => Number(t.moduleNumber || assignedMod) === Number(assignedMod)
          );

          if (validList.length === 0) {
            const avail = getTopicsForAllowedModules(normalizedDoc, [assignedMod]);
            if (avail.length > 0) {
              next[p.partKey] = avail.slice(0, Math.min(2, avail.length));
              updated = true;
            } else {
              next[p.partKey] = [];
            }
          } else if (validList.length !== currentList.length) {
            next[p.partKey] = validList;
            updated = true;
          }
        });
      });

      return updated ? next : prev;
    });
  }, [activeQuestions, examScheme, normalizedDoc, subpartModuleChoice]);

  // Global MCQ topics state
  const mcqDetectedTopics = useMemo(() => {
    const list = getTopicsForModule(normalizedDoc, selectedModule);
    return list.length > 0
      ? list
      : [
          'Data Communications & Components',
          'Networks & Physical Topologies',
          'Transmission Media & Modes',
          'Protocol Standards & Architecture',
        ];
  }, [normalizedDoc, selectedModule]);

  const [mcqSelectedTopics, setMcqSelectedTopics] = useState(null);
  const selectedMcqTopics = useMemo(() => {
    if (mcqSelectedTopics !== null) return mcqSelectedTopics;
    return mcqDetectedTopics.slice(0, Math.min(2, mcqDetectedTopics.length));
  }, [mcqSelectedTopics, mcqDetectedTopics]);

  function handleModuleChange(m) {
    setSelectedModule(m);
    setMcqSelectedTopics(null);
    setPartSelectedTopics({});
    setSubpartModuleChoice({});
  }

  // Handle Mode Change for IA-1 (Clears incompatible previous module and topic selections)
  function handleIA1ModeChange(newMode) {
    setIa1Mode(newMode);
    // Clear selections for Questions 3 and 4
    setSubpartModuleChoice((prev) => {
      const next = { ...prev };
      ['3a', '3b', '3c', '4a', '4b', '4c'].forEach((k) => delete next[k]);
      return next;
    });
    setPartSelectedTopics((prev) => {
      const next = { ...prev };
      ['3a', '3b', '3c', '4a', '4b', '4c'].forEach((k) => {
        const defaultMod = 2;
        const avail = getTopicsForAllowedModules(normalizedDoc, [defaultMod]);
        next[k] = avail.slice(0, Math.min(2, avail.length));
      });
      return next;
    });
  }

  // Handle Mode Change for IA-2 (Clears incompatible previous module and topic selections)
  function handleIA2ModeChange(newMode) {
    setIa2Mode(newMode);
    // Clear selections for Questions 1 and 2
    setSubpartModuleChoice((prev) => {
      const next = { ...prev };
      ['1a', '1b', '1c', '2a', '2b', '2c'].forEach((k) => delete next[k]);
      return next;
    });
    setPartSelectedTopics((prev) => {
      const next = { ...prev };
      ['1a', '1b', '1c', '2a', '2b', '2c'].forEach((k) => {
        const defaultMod = 4;
        const avail = getTopicsForAllowedModules(normalizedDoc, [defaultMod]);
        next[k] = avail.slice(0, Math.min(2, avail.length));
      });
      return next;
    });
  }

  // Handle Independent Sub-Question Module Selection
  function handleSubpartModuleChange(partKey, newModule) {
    setSubpartModuleChoice((prev) => ({
      ...prev,
      [partKey]: newModule,
    }));
    // Dynamically reset topics for this part to topics belonging ONLY to that selected module
    const newModTopics = getTopicsForAllowedModules(normalizedDoc, [newModule]);
    setPartSelectedTopics((prev) => ({
      ...prev,
      [partKey]: newModTopics.slice(0, Math.min(2, newModTopics.length)),
    }));
  }

  function toggleTopicForPart(partKey, topicItem) {
    setPartSelectedTopics((prev) => {
      const current = prev[partKey] || [];
      const exists = current.some((t) => (t.topic || t) === (topicItem.topic || topicItem));
      const nextList = exists
        ? current.filter((t) => (t.topic || t) !== (topicItem.topic || topicItem))
        : [...current, topicItem];
      return {
        ...prev,
        [partKey]: nextList,
      };
    });
  }

  function selectAllTopicsForPart(partKey, allTopics) {
    setPartSelectedTopics((prev) => ({
      ...prev,
      [partKey]: [...allTopics],
    }));
  }

  function clearTopicsForPart(partKey) {
    setPartSelectedTopics((prev) => ({
      ...prev,
      [partKey]: [],
    }));
  }

  function toggleBloom(level) {
    if (selectedBlooms.includes(level)) {
      if (selectedBlooms.length > 1) {
        setSelectedBlooms(selectedBlooms.filter((l) => l !== level));
      }
    } else {
      setSelectedBlooms([...selectedBlooms, level]);
    }
  }

  // Validation: Ensure every required question part has at least 1 selected topic and valid module
  const validationStatus = useMemo(() => {
    if (examScheme === 'mcq') {
      const valid = selectedMcqTopics.length > 0;
      return {
        valid,
        message: valid ? null : 'Please select at least 1 topic for MCQ generation.',
        unconfiguredPart: null,
      };
    }

    for (const q of activeQuestions) {
      for (const p of q.parts) {
        const assignedMod = getAssignedModuleForPart(p);
        if (!assignedMod) {
          return {
            valid: false,
            message: `Please select a source module for Question ${q.questionNumber}(${p.label}).`,
            unconfiguredPart: p.partKey,
          };
        }
        const sel = partSelectedTopics[p.partKey] || [];
        if (sel.length === 0) {
          return {
            valid: false,
            message: `Please select at least 1 topic for Question ${q.questionNumber}(${p.label}).`,
            unconfiguredPart: p.partKey,
          };
        }
      }
    }

    return { valid: true, message: null, unconfiguredPart: null };
  }, [examScheme, selectedMcqTopics, activeQuestions, partSelectedTopics, subpartModuleChoice]);

  function handleTriggerGenerate() {
    if (!validationStatus.valid) return;

    if (examScheme === 'mcq') {
      onGenerateMCQs({
        count: numQuestions || 10,
        selectedModules: [selectedModule],
        taughtPortions: {
          all: selectedMcqTopics.length === mcqDetectedTopics.length,
          selectedTopics: selectedMcqTopics,
        },
        difficulty,
        bloomLevels: selectedBlooms,
        allowOfflineFallback: false,
      });
    } else {
      setIsConfirmModalOpen(true);
    }
  }

  function handleConfirmAndExecute() {
    setIsConfirmModalOpen(false);

    const isIA2 = examScheme === 'ia2';
    const isIA1 = examScheme === 'ia1' || examScheme === 'ia';
    const isFull = examScheme === 'full_exam';
    const isPractice = examScheme === 'practice';

    const assessmentType = isIA2 ? 'ia2' : isIA1 ? 'ia1' : isPractice ? 'practice' : 'full_exam';
    const modeKey = (isIA1 || isIA2) ? 'ia' : isFull ? 'full_exam' : 'practice';
    const currentAllocMode = isIA1 ? ia1Mode : isIA2 ? ia2Mode : null;

    const selectedMods = isFull
      ? [1, 2, 3, 4, 5]
      : isIA2
      ? [4, 5, ...(availableModules.includes(3) ? [3] : [])]
      : isIA1
      ? [1, 2, ...(availableModules.includes(3) ? [3] : [])]
      : [selectedModule];

    const questionPartsPayload = activeQuestions.flatMap((q) =>
      q.parts.map((p) => {
        const rawSelected = partSelectedTopics[p.partKey] || [];
        const topicNames = rawSelected.map((t) => (typeof t === 'string' ? t : t.topic));
        const assignedMod = getAssignedModuleForPart(p);

        return {
          questionId: p.partKey,
          questionNumber: q.questionNumber,
          partLabel: p.label,
          selectedTopics: topicNames,
          moduleNumber: assignedMod,
          module: assignedMod,
          allowedModules: p.selectableModules || [assignedMod],
          marks: p.marks,
          bloomLevel: p.bloomLevel,
        };
      })
    );

    const questionModuleMapping = {};
    const subquestionMarks = {};
    questionPartsPayload.forEach((p) => {
      questionModuleMapping[p.questionId] = p.moduleNumber;
      subquestionMarks[p.questionId] = p.marks;
    });

    const totalExamMarks = isFull ? 100 : (isIA1 || isIA2) ? 50 : 25;
    const durationStr = isFull ? '3 Hours' : (isIA1 || isIA2) ? '1 Hour 30 Min' : '1 Hour';
    const evalTitle = isFull
      ? 'VTU SEMESTER EXAMINATION'
      : isIA2
      ? 'CONTINUOUS INTERNAL EVALUATION-II'
      : isIA1
      ? 'CONTINUOUS INTERNAL EVALUATION-I'
      : 'MODULE PRACTICE EVALUATION';

    // Taught portions grouped strictly by module
    const taughtPortions = {};
    questionPartsPayload.forEach((p) => {
      const m = p.moduleNumber;
      if (!taughtPortions[m]) {
        taughtPortions[m] = { all: false, selectedTopics: [] };
      }
      p.selectedTopics.forEach((t) => {
        if (!taughtPortions[m].selectedTopics.includes(t)) {
          taughtPortions[m].selectedTopics.push(t);
        }
      });
    });

    onGeneratePaper({
      mode: modeKey,
      assessmentType,
      allocationMode: currentAllocMode,
      questionParts: questionPartsPayload,
      selectedModules: selectedMods,
      questionModuleMapping,
      marksConfig: {
        subquestionMarks,
        totalMarks: totalExamMarks,
      },
      taughtPortions,
      subjectCode: activeCode,
      subjectName: activeCourse,
      paperMeta: {
        subjectCode: activeCode,
        subjectName: activeCourse,
        semester: confirmSemester,
        examDate: confirmDate,
        courseCoordinator: confirmCoordinator,
        duration: durationStr,
        maxMarks: totalExamMarks,
        evaluationTitle: evalTitle,
      },
      difficulty,
      bloomLevels: selectedBlooms,
      patternId: 'vtu_pattern_BCS502_2022_corrected',
      allowOfflineFallback: false,
    });
  }

  const examSchemes = [
    {
      id: 'practice',
      title: 'Module-wise Practice',
      marks: '25 Marks',
      desc: 'Targeted subquestions for specific module revisions with individual topic choices',
      disabled: false,
    },
    {
      id: 'ia1',
      title: 'Internal Assessment - I',
      marks: '50 Marks',
      desc: isIA1HasM3
        ? 'CIE-I (M1, 2, 3): Q1/Q2 M1; Q3/Q4 choose M2 only or M2 & M3 combination'
        : 'CIE-I (M1, 2): Q1/Q2 strictly Module 1; Q3/Q4 strictly Module 2',
      disabled: !isIA1Allowed,
      disabledReason: 'Requires notes for Module 1 and Module 2',
    },
    {
      id: 'ia2',
      title: 'Internal Assessment - II',
      marks: '50 Marks',
      desc: isIA2HasM3
        ? 'CIE-II (M3, 4, 5): Q1/Q2 choose M4 only or M3 & M4 combination; Q3/Q4 Module 5 only'
        : 'CIE-II (M4, 5): Q1/Q2 strictly Module 4; Q3/Q4 strictly Module 5',
      disabled: !isIA2Allowed,
      disabledReason: 'Requires notes for Module 4 and Module 5 (or Modules 3, 4, and 5)',
    },
    {
      id: 'full_exam',
      title: 'Full VTU Semester Exam',
      marks: '100 Marks',
      desc: 'Modules 1 to 5 paired (Q1 OR Q2.. Q9 OR Q10)',
      disabled: !isFullExamAllowed,
      disabledReason: `Requires all 5 modules (${availableModules.length}/5 uploaded)`,
    },
    {
      id: 'mcq',
      title: 'MCQ Generation Studio',
      marks: 'Quiz & Paper',
      desc: 'Four-choice conceptual items with downloadable paper',
      disabled: false,
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto select-none">
      {/* Page Header */}
      <div className="pb-4 border-b border-[#292929]">
        <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1AA] uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-[#A31C1B]" />
          <span>VTU Scheme 2022 Compliant · Strict Topic Allocation · Bloom&apos;s Taxonomy L1–L4</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5">
          Question Generation Studio
        </h2>
        <p className="text-xs sm:text-sm text-[#A1A1AA] mt-1">
          Select assessment format, assign topics to question subparts with module tags, and enforce grounded academic synthesis.
        </p>
      </div>

      {generationError && (
        <div className="p-4 bg-[#661211]/30 border border-[#A31C1B]/50 rounded-lg text-xs text-red-200 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-[#A31C1B] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <strong className="block font-bold text-white">Generation Error Notice:</strong>
            <p>{generationError}</p>
          </div>
        </div>
      )}

      {/* 1. Assessment Scheme Selection */}
      <div className="space-y-2.5">
        <label className="block text-xs font-semibold text-[#A1A1AA] uppercase tracking-wider">
          Assessment Scheme
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {examSchemes.map((scheme) => {
            const isSelected = examScheme === scheme.id;
            const isDisabled = scheme.disabled;
            return (
              <button
                key={scheme.id}
                type="button"
                disabled={isDisabled}
                onClick={() => {
                  if (!isDisabled) setChosenScheme(scheme.id);
                }}
                className={`p-3.5 rounded-lg text-left transition-all border flex flex-col justify-between ${
                  isDisabled
                    ? 'opacity-40 cursor-not-allowed bg-[#111111] border-[#222222]'
                    : isSelected
                    ? 'bg-[#1f1f1f] border-[#A31C1B] shadow-md cursor-pointer'
                    : 'bg-[#171717] border-[#292929] hover:border-[#383838] cursor-pointer'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                        isSelected
                          ? 'bg-[#A31C1B] text-white font-bold'
                          : 'bg-[#111111] text-[#A1A1AA] border border-[#292929]'
                      }`}
                    >
                      {scheme.marks}
                    </span>
                    {isDisabled ? (
                      <span className="flex items-center gap-1 text-[10px] text-zinc-500 font-mono">
                        <Lock className="w-3 h-3 text-zinc-500" />
                        <span>Locked</span>
                      </span>
                    ) : isSelected ? (
                      <span className="w-2 h-2 rounded-full bg-[#A31C1B]" />
                    ) : null}
                  </div>
                  <div className="text-xs font-bold text-white">{scheme.title}</div>
                  <p className="text-[11px] text-[#A1A1AA] mt-1 leading-snug">{scheme.desc}</p>
                </div>
                {isDisabled && scheme.disabledReason && (
                  <div className="mt-2 text-[10px] text-[#A31C1B] font-mono leading-tight">
                    {scheme.disabledReason}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Main Studio Configuration Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Form Controls & Question Part Topic Selectors (8 cols) */}
        <div className="lg:col-span-8 sq-card p-6 sm:p-7 space-y-6">
          {/* Subject & Course Code Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-[#292929]">
            <div>
              <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                Subject Title
              </label>
              <input
                type="text"
                value={subjectName}
                onChange={(e) => setUserSubjectName(e.target.value)}
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-2 text-xs text-white outline-none focus:border-[#A31C1B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                Course Code
              </label>
              <input
                type="text"
                value={subjectCode}
                onChange={(e) => setUserSubjectCode(e.target.value)}
                className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-2 text-xs text-white font-mono outline-none focus:border-[#A31C1B]"
              />
            </div>
          </div>

          {/* Module Selector (Only for Practice or MCQ) */}
          {(examScheme === 'practice' || examScheme === 'mcq') && (
            <div className="space-y-2.5 pb-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#A1A1AA] uppercase tracking-wider">
                  Target Module
                </label>
                <span className="text-[11px] text-[#71717A]">
                  Active: Module {selectedModule}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((m) => {
                  const isSelected = selectedModule === m;
                  const isAvail = availableModules.includes(m);

                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={!isAvail}
                      onClick={() => handleModuleChange(m)}
                      className={`text-xs px-4 py-2 rounded font-medium transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-[#A31C1B] text-white border-[#A31C1B] shadow-sm'
                          : isAvail
                          ? 'bg-[#1f1f1f] text-white border-[#292929] hover:border-[#383838]'
                          : 'opacity-40 cursor-not-allowed bg-[#111111] text-[#71717A] border-[#292929]/40'
                      }`}
                    >
                      Module {m} {!isAvail && '(No Notes)'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: ALLOCATION MODE SELECTOR FOR COMBINATION CASES */}
          {examScheme === 'ia1' && isIA1HasM3 && (
            <div className="p-4 rounded-lg bg-[#141414] border border-[#2e2e2e] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#A31C1B]" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Questions 3 &amp; 4 Allocation Mode
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[#EF3445]">
                  Questions 1 &amp; 2: Module 1 (Fixed)
                </span>
              </div>
              <p className="text-[11px] text-[#A1A1AA]">
                Modules 1, 2, and 3 are uploaded. Choose how Questions 3 and 4 should allocate content:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleIA1ModeChange('module_2_only')}
                  className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                    ia1Mode === 'module_2_only'
                      ? 'bg-[#1f1f1f] border-[#A31C1B] text-white shadow-xs'
                      : 'bg-[#111111] border-[#292929] text-[#A1A1AA] hover:border-[#383838]'
                  }`}
                >
                  <div className="text-xs font-bold text-white">Mode A: Module 2 Only</div>
                  <p className="text-[11px] text-[#A1A1AA] mt-1 leading-snug">
                    Questions 3 and 4 derived strictly from Module 2 notes.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleIA1ModeChange('combination_2_3')}
                  className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                    ia1Mode === 'combination_2_3'
                      ? 'bg-[#1f1f1f] border-[#A31C1B] text-white shadow-xs'
                      : 'bg-[#111111] border-[#292929] text-[#A1A1AA] hover:border-[#383838]'
                  }`}
                >
                  <div className="text-xs font-bold text-white">Mode B: Combination of Module 2 &amp; Module 3</div>
                  <p className="text-[11px] text-[#A1A1AA] mt-1 leading-snug">
                    Independently select Module 2 or Module 3 for each individual subpart in Q3 &amp; Q4.
                  </p>
                </button>
              </div>
            </div>
          )}

          {examScheme === 'ia2' && isIA2HasM3 && (
            <div className="p-4 rounded-lg bg-[#141414] border border-[#2e2e2e] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#A31C1B]" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Questions 1 &amp; 2 Allocation Mode
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[#EF3445]">
                  Questions 3 &amp; 4: Module 5 Only (Fixed)
                </span>
              </div>
              <p className="text-[11px] text-[#A1A1AA]">
                Modules 3, 4, and 5 are uploaded. Choose how Questions 1 and 2 should allocate content:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleIA2ModeChange('module_4_only')}
                  className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                    ia2Mode === 'module_4_only'
                      ? 'bg-[#1f1f1f] border-[#A31C1B] text-white shadow-xs'
                      : 'bg-[#111111] border-[#292929] text-[#A1A1AA] hover:border-[#383838]'
                  }`}
                >
                  <div className="text-xs font-bold text-white">Mode A: Module 4 Only</div>
                  <p className="text-[11px] text-[#A1A1AA] mt-1 leading-snug">
                    Questions 1 and 2 derived strictly from Module 4 notes.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleIA2ModeChange('combination_3_4')}
                  className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                    ia2Mode === 'combination_3_4'
                      ? 'bg-[#1f1f1f] border-[#A31C1B] text-white shadow-xs'
                      : 'bg-[#111111] border-[#292929] text-[#A1A1AA] hover:border-[#383838]'
                  }`}
                >
                  <div className="text-xs font-bold text-white">Mode B: Combination of Module 3 &amp; Module 4</div>
                  <p className="text-[11px] text-[#A1A1AA] mt-1 leading-snug">
                    Independently select Module 3 or Module 4 for each individual subpart in Q1 &amp; Q2.
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* QUESTION PART TOPIC SELECTION (Core VTU Allocation & Topic Enforcement) */}
          {examScheme !== 'mcq' ? (
            <div className="space-y-6 pt-2">
              <div className="flex items-center justify-between border-b border-[#292929] pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#A31C1B]" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Question Subpart Topic Allocation
                  </span>
                </div>
                <span className="text-[11px] text-[#A1A1AA]">
                  Select topics separately for each subpart · Grounded in Permitted Modules
                </span>
              </div>

              {activeQuestions.map((q) => (
                <div key={q.questionNumber} className="p-4 sm:p-5 rounded-lg bg-[#141414] border border-[#292929] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 border-b border-[#222222]">
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                        <span>{q.title}</span>
                      </h4>
                      <p className="text-[11px] text-[#A1A1AA] mt-0.5">{q.description}</p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1f1f1f] border border-[#333333] text-zinc-300 shrink-0 self-start sm:self-auto">
                      Permitted Modules: {q.allowedModules.map(m => `M${m}`).join(', ')}
                    </span>
                  </div>

                  <div className="space-y-4">
                    {q.parts.map((p) => {
                      const assignedMod = getAssignedModuleForPart(p);
                      const availableTopics = getTopicsForAllowedModules(normalizedDoc, [assignedMod]);
                      const currentSelected = partSelectedTopics[p.partKey] || [];
                      const selectedCount = currentSelected.length;
                      const isPartEmpty = selectedCount === 0;

                      return (
                        <div
                          key={p.partKey}
                          className={`p-3.5 rounded-lg border transition-all ${
                            isPartEmpty
                              ? 'bg-[#181212] border-red-900/60'
                              : 'bg-[#191919] border-[#292929]'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-white uppercase font-mono bg-[#242424] px-2 py-0.5 rounded border border-[#383838]">
                                Q{q.questionNumber}({p.label})
                              </span>
                              <span className="text-xs text-[#A1A1AA]">
                                ({p.marks} Marks · {p.bloomLevel})
                              </span>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#A31C1B]/20 text-[#EF3445] border border-[#A31C1B]/40 font-bold">
                                Module {assignedMod}
                              </span>
                              {isPartEmpty && (
                                <span className="text-[10px] text-red-400 font-mono">
                                  * Required: Select at least 1 topic
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-[11px]">
                              <span className="text-[#A1A1AA] font-mono">
                                {selectedCount}/{availableTopics.length} selected
                              </span>
                              <span className="text-zinc-600">·</span>
                              <button
                                type="button"
                                onClick={() => selectAllTopicsForPart(p.partKey, availableTopics)}
                                className="text-[#A1A1AA] hover:text-white underline cursor-pointer"
                              >
                                All
                              </button>
                              <span className="text-zinc-600">·</span>
                              <button
                                type="button"
                                onClick={() => clearTopicsForPart(p.partKey)}
                                className="text-[#A1A1AA] hover:text-white underline cursor-pointer"
                              >
                                Clear
                              </button>
                            </div>
                          </div>

                          {/* STEP 5: INDEPENDENT SUB-QUESTION MODULE SELECTOR */}
                          {p.selectableModules && p.selectableModules.length > 1 && (
                            <div className="flex items-center gap-2 mb-2.5 pb-2 border-b border-[#242424]">
                              <span className="text-[11px] text-[#A1A1AA] font-medium">
                                Source Module:
                              </span>
                              <div className="flex items-center gap-1.5">
                                {p.selectableModules.map((mNum) => {
                                  const isCurrent = assignedMod === mNum;
                                  return (
                                    <button
                                      key={mNum}
                                      type="button"
                                      onClick={() => handleSubpartModuleChange(p.partKey, mNum)}
                                      className={`text-xs px-2.5 py-1 rounded font-mono font-medium transition-all cursor-pointer border ${
                                        isCurrent
                                          ? 'bg-[#A31C1B] text-white border-[#A31C1B] shadow-xs'
                                          : 'bg-[#121212] text-[#A1A1AA] border-[#2c2c2c] hover:border-[#444444]'
                                      }`}
                                    >
                                      Module {mNum}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {availableTopics.length === 0 ? (
                            <p className="text-[11px] text-zinc-500 italic py-1">
                              No discrete topic headings detected in notes for Module {assignedMod}.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                              {availableTopics.map((topObj, tIdx) => {
                                const isChecked = currentSelected.some(
                                  (t) => (t.topic || t) === topObj.topic
                                );
                                return (
                                  <div
                                    key={tIdx}
                                    onClick={() => toggleTopicForPart(p.partKey, topObj)}
                                    className={`p-2 rounded border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                      isChecked
                                        ? 'bg-[#222222] border-[#444444] text-white'
                                        : 'bg-[#121212] border-[#252525] text-[#71717A] hover:border-[#333333]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <div
                                        className={`w-3.5 h-3.5 rounded-xs border flex items-center justify-center shrink-0 ${
                                          isChecked
                                            ? 'bg-[#A31C1B] border-[#A31C1B] text-white'
                                            : 'border-[#383838] bg-[#171717]'
                                        }`}
                                      >
                                        {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                      </div>
                                      <span className="truncate text-[11px]">{topObj.topic}</span>
                                    </div>
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#292929] text-[#EF3445] shrink-0 font-bold">
                                      {topObj.badge}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* MCQ Topics Checklist */
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#A1A1AA]">
                  Module {selectedModule} MCQ Topic Scope ({selectedMcqTopics.length}/{mcqDetectedTopics.length} selected)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMcqSelectedTopics([...mcqDetectedTopics])}
                    className="text-[11px] text-[#A1A1AA] hover:text-white underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-zinc-600">·</span>
                  <button
                    type="button"
                    onClick={() => setMcqSelectedTopics([])}
                    className="text-[11px] text-[#A1A1AA] hover:text-white underline cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                {mcqDetectedTopics.map((topic, idx) => {
                  const isChecked = selectedMcqTopics.includes(topic);
                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        const curr = selectedMcqTopics;
                        if (curr.includes(topic)) {
                          setMcqSelectedTopics(curr.filter((t) => t !== topic));
                        } else {
                          setMcqSelectedTopics([...curr, topic]);
                        }
                      }}
                      className={`p-2.5 rounded border text-xs flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-[#1f1f1f] border-[#383838] text-white'
                          : 'bg-[#111111] border-[#292929] text-[#71717A]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-4 h-4 rounded-xs border flex items-center justify-center shrink-0 ${
                            isChecked
                              ? 'bg-[#A31C1B] border-[#A31C1B] text-white'
                              : 'border-[#383838] bg-[#171717]'
                          }`}
                        >
                          {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <span className="truncate">{topic}</span>
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#292929] text-[#EF3445] shrink-0 font-bold">
                        [M{selectedModule}]
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bloom's Taxonomy & Difficulty Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#A1A1AA]">
                Bloom&apos;s Taxonomy Level
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { id: 'L1', label: 'Remember' },
                  { id: 'L2', label: 'Understand' },
                  { id: 'L3', label: 'Apply' },
                  { id: 'L4', label: 'Analyze' },
                ].map(({ id, label }) => {
                  const isChecked = selectedBlooms.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleBloom(id)}
                      className={`p-2 rounded border text-center transition-all cursor-pointer ${
                        isChecked
                          ? 'bg-[#1f1f1f] border-[#A31C1B] text-white'
                          : 'bg-[#111111] border-[#292929] text-[#71717A]'
                      }`}
                    >
                      <div className="text-xs font-bold font-mono">{id}</div>
                      <div className="text-[9px] truncate">{label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#A1A1AA]">
                Academic Rigor &amp; Style
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'foundation', label: 'Standard' },
                  { id: 'intermediate', label: 'Rigorous' },
                  { id: 'advanced', label: 'Analytical' },
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDifficulty(id)}
                    className={`py-2 px-1 rounded border text-xs font-medium text-center transition-all cursor-pointer ${
                      difficulty === id
                        ? 'bg-[#1f1f1f] border-[#A31C1B] text-white'
                        : 'bg-[#111111] border-[#292929] text-[#71717A]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Marks Scheme & Count Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#292929]">
            {examScheme === 'mcq' ? (
              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs font-semibold text-[#A1A1AA]">
                  Number of MCQs to Generate
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[5, 10, 15, 20, 25, 30].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setNumQuestions(cnt)}
                      className={`px-3 py-1.5 rounded text-xs font-mono font-bold transition-all cursor-pointer border ${
                        numQuestions === cnt
                          ? 'bg-[#A31C1B] text-white border-[#A31C1B]'
                          : 'bg-[#111111] text-[#A1A1AA] border-[#292929] hover:border-[#383838]'
                      }`}
                    >
                      {cnt} MCQs
                    </button>
                  ))}
                </div>
              </div>
            ) : examScheme === 'ia1' || examScheme === 'ia2' ? (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                  IA Question Subpart Marks Split (25M per Question)
                </label>
                <select
                  value={confirmIaScheme}
                  onChange={(e) => setConfirmIaScheme(e.target.value)}
                  className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-2 text-xs text-white outline-none focus:border-[#A31C1B]"
                >
                  <option value="10_10_5">10 + 10 + 5 = 25M (Standard VTU CIE Pattern)</option>
                  <option value="8_8_9">8 + 8 + 9 = 25M (Balanced Marks Distribution)</option>
                  <option value="12_8_5">12 + 8 + 5 = 25M (In-depth Analytical Split)</option>
                </select>
              </div>
            ) : examScheme === 'practice' ? (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                  Practice Subquestion Marks Basis
                </label>
                <select
                  value={defaultMarks}
                  onChange={(e) => setDefaultMarks(Number(e.target.value))}
                  className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-2 text-xs text-white outline-none focus:border-[#A31C1B]"
                >
                  <option value={8}>8 + 8 + 9 = 25 Marks (Standard Practice Evaluation)</option>
                  <option value={10}>10 + 10 + 5 = 25 Marks (CIE Format Practice)</option>
                  <option value={5}>5 + 5 + 15 = 25 Marks (Rapid Revision)</option>
                </select>
              </div>
            ) : (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
                  Semester Marks Scheme
                </label>
                <div className="p-2.5 rounded bg-[#111111] border border-[#292929] text-xs text-[#A1A1AA]">
                  <span className="text-white font-semibold">8 + 8 + 4 = 20M per Module</span> · 5 Full Questions Attempted = 100 Marks Total
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Engine Status & Synthesis Trigger (4 cols) */}
        <div className="lg:col-span-4 sq-card p-6 flex flex-col justify-between items-center text-center relative overflow-hidden bg-[#171717]">
          <div className="absolute w-56 h-56 rounded-full bg-[#A31C1B]/15 blur-[80px] pointer-events-none" />

          <div className="w-full">
            <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center justify-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-[#A31C1B]" />
              <span>Synthesis Controller</span>
            </div>
            <p className="text-[11px] text-[#A1A1AA]">
              Groq LLaMA 3.3 70B · 100% Grounded in Chosen Topics
            </p>
          </div>

          {/* Luminous Dark Sphere */}
          <div className="my-8 relative w-48 h-48 flex items-center justify-center">
            <svg
              className={`w-44 h-44 transition-transform duration-1000 ${
                isGenerating ? 'animate-spin' : ''
              }`}
              viewBox="0 0 200 200"
            >
              <circle
                cx="100"
                cy="100"
                r="88"
                fill="none"
                stroke="#292929"
                strokeWidth="1"
              />
              <circle
                cx="100"
                cy="100"
                r="76"
                fill="none"
                stroke="#A31C1B"
                strokeWidth="1.5"
                strokeDasharray="16 24 8 16"
                opacity="0.8"
              />
              <circle
                cx="100"
                cy="100"
                r="64"
                fill="none"
                stroke="#06110C"
                strokeWidth="2"
              />
            </svg>

            <div className="absolute w-28 h-28 rounded-full bg-[#111111] border border-[#A31C1B]/40 shadow-2xl flex flex-col items-center justify-center p-3">
              {isGenerating ? (
                <>
                  <Loader2 className="w-6 h-6 text-[#A31C1B] animate-spin mb-1" />
                  <span className="text-[10px] font-bold text-white tracking-wider uppercase">
                    Synthesizing
                  </span>
                </>
              ) : (
                <>
                  <GraduationCap className="w-6 h-6 text-[#A31C1B] mb-1" />
                  <span className="text-[10px] font-bold text-white tracking-wider uppercase">
                    Ready
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Status & Trigger */}
          <div className="w-full space-y-3">
            <div className="p-3 rounded bg-[#111111] border border-[#292929] text-[11px] text-[#A1A1AA] text-left space-y-1.5">
              <div className="flex justify-between">
                <span>Assessment:</span>
                <span className="text-white font-medium uppercase font-mono">{examScheme}</span>
              </div>
              <div className="flex justify-between">
                <span>Total Marks:</span>
                <span className="text-white font-medium">
                  {examScheme === 'full_exam' ? '100 Marks' : (examScheme === 'ia1' || examScheme === 'ia2') ? '50 Marks' : '25 Marks'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Topic Validation:</span>
                <span className={validationStatus.valid ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                  {validationStatus.valid ? '✓ Ready' : 'Incomplete'}
                </span>
              </div>
              <div className="flex justify-between items-center pt-1.5 border-t border-[#222222]">
                <span className="truncate max-w-[140px] text-[10px] text-[#71717A]">{confirmCoordinator}</span>
                <button
                  type="button"
                  onClick={() => setIsConfirmModalOpen(true)}
                  className="text-[10px] text-[#EF3445] hover:underline cursor-pointer font-medium"
                >
                  Edit Header Details
                </button>
              </div>
            </div>

            {!validationStatus.valid && (
              <div className="text-[11px] text-red-400 bg-red-950/30 border border-red-900/50 rounded p-2 text-left leading-tight">
                {validationStatus.message}
              </div>
            )}

            <button
              type="button"
              onClick={handleTriggerGenerate}
              disabled={isGenerating || !validationStatus.valid}
              className="sq-btn-red w-full text-xs py-3 font-semibold shadow-xl shadow-[#A31C1B]/25 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Synthesizing Academic Paper...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Review &amp; Generate Examination</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* STEP 8: CONFIRMATION & PRE-GENERATION ALLOCATION REVIEW MODAL */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="sq-card max-w-2xl w-full p-4 sm:p-6 bg-[#171717] border border-[#A31C1B]/60 shadow-2xl space-y-4 sm:space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#292929]">
              <div className="flex items-center gap-2.5">
                <Sliders className="w-5 h-5 text-[#A31C1B]" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Confirm Header &amp; Allocation Review
                  </h3>
                  <p className="text-[11px] text-[#A1A1AA]">
                    Review the institutional details and verified topic allocation before generation
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="p-1 rounded text-[#A1A1AA] hover:text-white hover:bg-[#292929] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Header Form Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pb-3 border-b border-[#292929]">
              <div>
                <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                  Course Title (Subject)
                </label>
                <input
                  type="text"
                  value={activeCourse}
                  onChange={(e) => setConfirmCourse(e.target.value)}
                  className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs text-white outline-none focus:border-[#A31C1B]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                  Course Code
                </label>
                <input
                  type="text"
                  value={activeCode}
                  onChange={(e) => setConfirmCode(e.target.value)}
                  className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs font-mono text-white outline-none focus:border-[#A31C1B]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                  Semester &amp; Section
                </label>
                <input
                  type="text"
                  value={confirmSemester}
                  onChange={(e) => setConfirmSemester(e.target.value)}
                  className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs text-white outline-none focus:border-[#A31C1B]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                  Examination Date (DD/MM/YYYY)
                </label>
                <input
                  type="text"
                  value={confirmDate}
                  onChange={(e) => setConfirmDate(e.target.value)}
                  className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs font-mono text-white outline-none focus:border-[#A31C1B]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                  Course Coordinator
                </label>
                <input
                  type="text"
                  value={confirmCoordinator}
                  onChange={(e) => setConfirmCoordinator(e.target.value)}
                  className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs text-white outline-none focus:border-[#A31C1B]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#A1A1AA] mb-1">
                  Evaluation Scheme
                </label>
                <div className="bg-[#111111] border border-[#292929] rounded px-3 py-1.5 text-xs text-white font-mono">
                  {examScheme === 'ia2'
                    ? 'CIE-II (50 Marks)'
                    : examScheme === 'ia1'
                    ? 'CIE-I (50 Marks)'
                    : examScheme === 'full_exam'
                    ? 'VTU SEMESTER EXAM (100 Marks)'
                    : 'MODULE PRACTICE (25 Marks)'}
                </div>
              </div>
            </div>

            {/* STEP 8: PRE-GENERATION ALLOCATION AUDIT TABLE */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Pre-Generation Topic Allocation Review</span>
                </span>
                <span className="text-[10px] font-mono text-[#A1A1AA]">
                  {activeQuestions.flatMap(q => q.parts).length} Subparts Configured
                </span>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-2 pr-1 border border-[#292929] rounded-lg p-3 bg-[#111111]">
                {activeQuestions.map((q) => (
                  <div key={q.questionNumber} className="space-y-1.5 pb-2 border-b border-[#222222] last:border-b-0 last:pb-0">
                    <div className="text-[11px] font-bold text-[#A1A1AA] uppercase">
                      Question {q.questionNumber}
                    </div>
                    {q.parts.map((p) => {
                      const assignedMod = getAssignedModuleForPart(p);
                      const currentSelected = partSelectedTopics[p.partKey] || [];
                      const isPartEmpty = currentSelected.length === 0;

                      return (
                        <div
                          key={p.partKey}
                          className="flex items-start justify-between gap-3 text-xs p-1.5 rounded bg-[#171717]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-white px-1.5 py-0.5 rounded bg-[#252525] text-[10px]">
                              Q{q.questionNumber}({p.label})
                            </span>
                            <span className="font-mono text-[10px] font-bold text-[#EF3445] px-1.5 py-0.5 rounded bg-[#292929]">
                              Module {assignedMod}
                            </span>
                            <span className="text-[10px] text-zinc-500 font-mono">
                              {p.marks}M
                            </span>
                          </div>

                          <div className="text-right flex-1 min-w-0">
                            {isPartEmpty ? (
                              <span className="text-[10px] text-red-400 font-bold font-mono">
                                Missing Topic Selection
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1 justify-end">
                                {currentSelected.map((t, idx) => (
                                  <span
                                    key={idx}
                                    className="text-[10px] px-1.5 py-0.5 rounded bg-[#222222] text-zinc-300 truncate max-w-[160px]"
                                  >
                                    {t.topic || t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#292929]">
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="sq-btn-ghost text-xs py-2 px-4 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleConfirmAndExecute}
                disabled={!validationStatus.valid}
                className="sq-btn-red text-xs py-2 px-6 font-semibold shadow-md shadow-[#A31C1B]/25 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Execute &amp; Synthesize Paper
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
