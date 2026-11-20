/**
 * QuestionPaperConfig.jsx
 * Step 3: Comprehensive Examination Configuration Interface.
 * Implements:
 * 1. Internal Assessment (IA) - Exactly 50 Marks Total, Q1/Q2 fixed Module 1, Q3/Q4 teacher-mapped per subquestion.
 * 2. Final Examination - Exactly 100 Marks Total, requires all 5 modules, 20 marks each, Set A & Set B alternatives.
 * 3. Modular Practice Set - For targeted module study.
 */
import { useState } from 'react';
import {
  GraduationCap,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Calculator,
  ShieldAlert,
} from 'lucide-react';

export default function QuestionPaperConfig({
  normalizedDoc,
  onGenerate,
  isGenerating,
  onBack,
}) {
  const availableModules = normalizedDoc?.availableModules || [];
  const missingModules = normalizedDoc?.missingModules || [];
  const allModulesPresent = missingModules.length === 0 && availableModules.length === 5;

  // Modes: 'ia' | 'full_exam' | 'practice'
  const [mode, setMode] = useState('ia');

  // IA Subquestion Mapping: Q1 & Q2 fixed to Mod 1; Q3 & Q4 configurable
  const defaultSubMod = availableModules.includes(2) ? 2 : (availableModules[0] || 1);
  const [questionModuleMapping, setQuestionModuleMapping] = useState({
    '3a': defaultSubMod,
    '3b': defaultSubMod,
    '3c': availableModules.includes(3) ? 3 : defaultSubMod,
    '4a': defaultSubMod,
    '4b': defaultSubMod,
    '4c': availableModules.includes(3) ? 3 : defaultSubMod,
  });

  // IA Marks Configuration (default: 8, 8, 9 for Q1/Q2 and 8, 8, 9 for Q3/Q4 => attempted 50)
  const [subMarks, setSubMarks] = useState({
    '1a': 8, '1b': 8, '1c': 9,
    '2a': 8, '2b': 8, '2c': 9,
    '3a': 8, '3b': 8, '3c': 9,
    '4a': 8, '4b': 8, '4c': 9,
  });

  // Modular Practice Selection
  const [selectedPracticeModules, setSelectedPracticeModules] = useState(
    availableModules.length > 0 ? availableModules : [1]
  );

  const [subjectCode, setSubjectCode] = useState(
    normalizedDoc?.detectedSubjectCode || 'BCS502'
  );
  const [subjectName, setSubjectName] = useState(
    normalizedDoc?.detectedSubjectName || 'Computer Networks'
  );
  const [allowOfflineFallback] = useState(false);

  // Calculate live IA marks
  const q1Sum = (Number(subMarks['1a']) || 0) + (Number(subMarks['1b']) || 0) + (Number(subMarks['1c']) || 0);
  const q2Sum = (Number(subMarks['2a']) || 0) + (Number(subMarks['2b']) || 0) + (Number(subMarks['2c']) || 0);
  const q3Sum = (Number(subMarks['3a']) || 0) + (Number(subMarks['3b']) || 0) + (Number(subMarks['3c']) || 0);
  const q4Sum = (Number(subMarks['4a']) || 0) + (Number(subMarks['4b']) || 0) + (Number(subMarks['4c']) || 0);
  const iaAttemptedTotal = Math.max(q1Sum, q2Sum) + Math.max(q3Sum, q4Sum);
  const isIaMarksValid = iaAttemptedTotal === 50 && q1Sum === 25 && q2Sum === 25 && q3Sum === 25 && q4Sum === 25;

  // Check if any mapped module in IA is missing notes
  const missingIaModules = Object.entries(questionModuleMapping)
    .filter(([, modNum]) => !availableModules.includes(Number(modNum)))
    .map(([part, modNum]) => `Subpart ${part} -> Module ${modNum}`);

  function handleSubMarkChange(key, val) {
    const num = parseInt(val, 10) || 0;
    setSubMarks(prev => ({ ...prev, [key]: num }));
  }

  function handleSubModChange(key, modNum) {
    setQuestionModuleMapping(prev => ({ ...prev, [key]: Number(modNum) }));
  }

  function handlePracticeModuleToggle(m) {
    if (selectedPracticeModules.includes(m)) {
      if (selectedPracticeModules.length > 1) {
        setSelectedPracticeModules(selectedPracticeModules.filter(x => x !== m));
      }
    } else {
      setSelectedPracticeModules([...selectedPracticeModules, m].sort((a, b) => a - b));
    }
  }

  function handleSubmit(e) {
    e.preventDefault();

    if (mode === 'ia') {
      if (!isIaMarksValid) {
        alert(`IA marks validation failed: Paper total is ${iaAttemptedTotal} Marks. Exactly 50 Marks required (25 for Q1/Q2, 25 for Q3/Q4).`);
        return;
      }
      if (missingIaModules.length > 0) {
        alert(`Missing notes for mapped modules: ${missingIaModules.join(', ')}.`);
        return;
      }

      onGenerate({
        mode: 'ia',
        questionModuleMapping,
        marksConfig: {
          subquestionMarks: subMarks,
          totalMarks: 50,
        },
        subjectCode,
        subjectName,
        allowOfflineFallback,
      });
      return;
    }

    if (mode === 'full_exam') {
      if (!allModulesPresent) {
        alert(`Final examination requires complete notes for all 5 modules. Missing: Module ${missingModules.join(', ')}.`);
        return;
      }
      onGenerate({
        mode: 'full_exam',
        selectedModules: [1, 2, 3, 4, 5],
        subjectCode,
        subjectName,
        allowOfflineFallback,
      });
      return;
    }

    // Practice mode
    onGenerate({
      mode: 'module_practice',
      selectedModules: selectedPracticeModules,
      subjectCode,
      subjectName,
      allowOfflineFallback,
    });
  }

  return (
    <div className="rounded-xl border border-zinc-800 bg-[#121215] p-6 sm:p-8 shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between pb-5 border-b border-zinc-800 gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
              Configure Examination Paper
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Teacher-Controlled IA Allocation · VTU Final Examination · Modular Practice
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="text-xs px-3.5 py-2 border border-zinc-700 bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Change Assessment Target</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {/* Mode Selector */}
        <div>
          <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-2.5">
            Examination Format &amp; Scheme
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Mode 1: Internal Assessment (50 Marks) */}
            <div
              onClick={() => setMode('ia')}
              className={`p-5 rounded-xl border-2 transition-all relative cursor-pointer ${
                mode === 'ia'
                  ? 'border-zinc-200 bg-zinc-800/80 shadow-md ring-1 ring-zinc-300/30'
                  : 'border-zinc-800 hover:border-zinc-700 bg-zinc-900/50'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-sm text-zinc-100">
                  Internal Assessment (IA)
                </span>
                {mode === 'ia' && (
                  <span className="text-[11px] font-bold text-zinc-950 bg-zinc-100 px-2 py-0.5 rounded-md">
                    50 Marks
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Q1 &amp; Q2 compulsory Module 1. Q3 &amp; Q4 teacher-mapped per subquestion. Exactly 50 marks total.
              </p>
              <div className="mt-3 text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>Teacher-controlled allocation</span>
              </div>
            </div>

            {/* Mode 2: Final Examination (100 Marks) */}
            <div
              onClick={() => setMode('full_exam')}
              className={`p-5 rounded-xl border-2 transition-all relative cursor-pointer ${
                mode === 'full_exam'
                  ? 'border-zinc-200 bg-zinc-800/80 shadow-md ring-1 ring-zinc-300/30'
                  : 'border-zinc-800 hover:border-zinc-700 bg-zinc-900/50'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-sm text-zinc-100">
                  Final Examination
                </span>
                {mode === 'full_exam' && (
                  <span className="text-[11px] font-bold text-zinc-950 bg-zinc-100 px-2 py-0.5 rounded-md">
                    100 Marks
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                All 5 modules required. 20 marks each. 10 questions total (Set A &amp; Set B alternatives).
              </p>
              {!allModulesPresent ? (
                <div className="mt-2 text-[11px] text-amber-400 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-amber-400" />
                  <span>Missing Modules: {missingModules.join(', ')}</span>
                </div>
              ) : (
                <div className="mt-3 text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  <span>All 5 modules available</span>
                </div>
              )}
            </div>

            {/* Mode 3: Practice Set */}
            <div
              onClick={() => setMode('practice')}
              className={`p-5 rounded-xl border-2 transition-all relative cursor-pointer ${
                mode === 'practice'
                  ? 'border-zinc-200 bg-zinc-800/80 shadow-md ring-1 ring-zinc-300/30'
                  : 'border-zinc-800 hover:border-zinc-700 bg-zinc-900/50'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-sm text-zinc-100">
                  Module Practice Set
                </span>
                {mode === 'practice' && (
                  <span className="text-[11px] font-bold text-zinc-950 bg-zinc-100 px-2 py-0.5 rounded-md">
                    Practice
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                2 questions per selected module. Authentic VTU 20-mark practice pairs.
              </p>
              <div className="mt-3 text-[11px] text-zinc-400 flex items-center gap-1">
                <span>{selectedPracticeModules.length} module(s) chosen</span>
              </div>
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* IA CONFIGURATION PANEL                                        */}
        {/* ------------------------------------------------------------- */}
        {mode === 'ia' && (
          <div className="space-y-5 p-5 rounded-xl border border-zinc-700 bg-zinc-900/70">
            <div className="flex flex-wrap items-center justify-between pb-3 border-b border-zinc-800 gap-2">
              <div>
                <h4 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-zinc-400" />
                  Internal Assessment (IA) Allocation &amp; Marks Editor
                </h4>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Questions 1 &amp; 2 compulsory Module 1. Independently assign source modules for Questions 3 &amp; 4 subparts.
                </p>
              </div>

              {/* Live Marks Indicator Badge */}
              <div className={`px-3 py-1 rounded-md text-xs font-bold border ${
                isIaMarksValid
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                  : 'bg-rose-950/80 text-rose-300 border-rose-800'
              }`}>
                {isIaMarksValid ? (
                  <span>Attempted Total: 50 / 50 Marks (Valid)</span>
                ) : (
                  <span>Attempted Total: {iaAttemptedTotal} / 50 Marks (Must equal 50)</span>
                )}
              </div>
            </div>

            {/* Questions Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Question 1: Module 1 (Fixed) */}
              <div className="p-4 rounded-lg border border-zinc-700 bg-zinc-900 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-100">Question 1 (Compulsory)</span>
                  <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/80 border border-emerald-800 px-2 py-0.5 rounded">
                    Fixed: Module 1
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {['a', 'b', 'c'].map((part) => (
                    <div key={`1${part}`} className="p-2 rounded bg-zinc-950 border border-zinc-800">
                      <div className="flex justify-between items-center text-[11px] text-zinc-400 mb-1">
                        <span className="font-bold">1({part})</span>
                        <span>Mod 1</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-zinc-500 font-mono">M:</span>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={subMarks[`1${part}`]}
                          onChange={(e) => handleSubMarkChange(`1${part}`, e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-xs text-center font-bold text-zinc-100"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="text-[11px] text-zinc-400 text-right">
                  Q1 Total: <strong className="text-zinc-200">{q1Sum} Marks</strong>
                </div>
              </div>

              {/* Question 2: Module 1 (Fixed Alternative) */}
              <div className="p-4 rounded-lg border border-zinc-700 bg-zinc-900 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-100">Question 2 (Alternative to Q1)</span>
                  <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/80 border border-emerald-800 px-2 py-0.5 rounded">
                    Fixed: Module 1
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {['a', 'b', 'c'].map((part) => (
                    <div key={`2${part}`} className="p-2 rounded bg-zinc-950 border border-zinc-800">
                      <div className="flex justify-between items-center text-[11px] text-zinc-400 mb-1">
                        <span className="font-bold">2({part})</span>
                        <span>Mod 1</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-zinc-500 font-mono">M:</span>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={subMarks[`2${part}`]}
                          onChange={(e) => handleSubMarkChange(`2${part}`, e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-xs text-center font-bold text-zinc-100"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="text-[11px] text-zinc-400 text-right">
                  Q2 Total: <strong className="text-zinc-200">{q2Sum} Marks</strong>
                </div>
              </div>

              {/* Question 3: Teacher-Configurable Subquestions */}
              <div className="p-4 rounded-lg border border-zinc-700 bg-zinc-900 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-100">Question 3 (Teacher-Configured)</span>
                  <span className="text-[10px] font-semibold text-zinc-300 bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded">
                    Subpart Allocation
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {['a', 'b', 'c'].map((part) => (
                    <div key={`3${part}`} className="p-2 rounded bg-zinc-950 border border-zinc-800 space-y-1.5">
                      <div className="flex justify-between items-center text-[11px] text-zinc-400">
                        <span className="font-bold">3({part})</span>
                      </div>
                      <select
                        value={questionModuleMapping[`3${part}`]}
                        onChange={(e) => handleSubModChange(`3${part}`, e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded px-1 py-0.5 text-[11px] text-zinc-200"
                      >
                        {availableModules.map((m) => (
                          <option key={m} value={m}>
                            Module {m}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-zinc-500 font-mono">M:</span>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={subMarks[`3${part}`]}
                          onChange={(e) => handleSubMarkChange(`3${part}`, e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-xs text-center font-bold text-zinc-100"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="text-[11px] text-zinc-400 text-right">
                  Q3 Total: <strong className="text-zinc-200">{q3Sum} Marks</strong>
                </div>
              </div>

              {/* Question 4: Teacher-Configurable Subquestions (Alternative to Q3) */}
              <div className="p-4 rounded-lg border border-zinc-700 bg-zinc-900 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-100">Question 4 (Alternative to Q3)</span>
                  <span className="text-[10px] font-semibold text-zinc-300 bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded">
                    Subpart Allocation
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {['a', 'b', 'c'].map((part) => (
                    <div key={`4${part}`} className="p-2 rounded bg-zinc-950 border border-zinc-800 space-y-1.5">
                      <div className="flex justify-between items-center text-[11px] text-zinc-400">
                        <span className="font-bold">4({part})</span>
                      </div>
                      <select
                        value={questionModuleMapping[`4${part}`]}
                        onChange={(e) => handleSubModChange(`4${part}`, e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded px-1 py-0.5 text-[11px] text-zinc-200"
                      >
                        {availableModules.map((m) => (
                          <option key={m} value={m}>
                            Module {m}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-zinc-500 font-mono">M:</span>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={subMarks[`4${part}`]}
                          onChange={(e) => handleSubMarkChange(`4${part}`, e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-xs text-center font-bold text-zinc-100"
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="text-[11px] text-zinc-400 text-right">
                  Q4 Total: <strong className="text-zinc-200">{q4Sum} Marks</strong>
                </div>
              </div>
            </div>

            {/* Validation warning if marks don't total 50 */}
            {!isIaMarksValid && (
              <div className="p-3 bg-rose-950/40 border border-rose-800 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  <strong>Marks Total Discrepancy:</strong> The paper currently totals {iaAttemptedTotal} marks. Internal Assessment requires exactly 50 marks (Q1/Q2 = 25 marks, Q3/Q4 = 25 marks).
                </span>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* FINAL EXAMINATION PANEL                                       */}
        {/* ------------------------------------------------------------- */}
        {mode === 'full_exam' && (
          <div className="space-y-4 p-5 rounded-xl border border-zinc-700 bg-zinc-900/70">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h4 className="text-sm font-bold text-zinc-100">
                VTU 100-Mark Final Examination Overview
              </h4>
              <span className="text-xs font-bold text-zinc-100 bg-zinc-800 px-3 py-1 rounded border border-zinc-700">
                Total: 100 Marks Attempted (200 Printed)
              </span>
            </div>

            {!allModulesPresent ? (
              <div className="p-4 rounded-lg bg-rose-950/40 border border-rose-800 text-xs text-rose-300 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold text-rose-200">
                    Final Examination Generation Blocked: Missing Notes
                  </strong>
                  <p className="mt-1 leading-relaxed">
                    The final examination requires complete syllabus notes for all 5 modules. Currently, Module(s) <strong>{missingModules.join(', ')}</strong> have not been uploaded.
                  </p>
                  <p className="mt-2 text-rose-400 font-semibold">
                    Please upload the missing module notes or choose Internal Assessment / Practice Set mode.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
                {[1, 2, 3, 4, 5].map((m) => (
                  <div key={m} className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-center space-y-1">
                    <span className="font-bold text-zinc-100 block">Module {m}</span>
                    <span className="text-[11px] text-zinc-400 block">Q.{m * 2 - 1} OR Q.{m * 2}</span>
                    <span className="text-[10px] font-bold text-emerald-400 block">20 Marks</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* MODULAR PRACTICE PANEL                                        */}
        {/* ------------------------------------------------------------- */}
        {mode === 'practice' && (
          <div>
            <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-2">
              Select Modules for Practice Question Paper
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[1, 2, 3, 4, 5].map((m) => {
                const isAvail = availableModules.includes(m);
                const isSelected = selectedPracticeModules.includes(m);

                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handlePracticeModuleToggle(m)}
                    className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                      isSelected
                        ? 'border-zinc-200 bg-zinc-800 text-zinc-100 ring-1 ring-zinc-300/30'
                        : isAvail
                        ? 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                        : 'border-zinc-800/40 bg-zinc-950/30 text-zinc-600'
                    }`}
                  >
                    <span className="font-bold text-sm">Module {m}</span>
                    <span className="text-[10px]">
                      {isAvail ? 'In Notes' : 'Missing'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Metadata Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Subject Code
            </label>
            <input
              type="text"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              className="w-full text-xs p-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-200 focus:outline-hidden focus:border-zinc-500 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
              Subject Title
            </label>
            <input
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              className="w-full text-xs p-2.5 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-200 focus:outline-hidden focus:border-zinc-500"
            />
          </div>
        </div>

        {/* Submit Button */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-zinc-800">
          <div className="text-xs text-zinc-400">
            {mode === 'ia' && <span>Configured: 4 full questions · Total: 50 Marks</span>}
            {mode === 'full_exam' && <span>Configured: 10 full questions across 5 modules · Total: 100 Marks</span>}
            {mode === 'practice' && <span>Configured: 2 questions per selected module</span>}
          </div>

          <button
            type="submit"
            disabled={
              isGenerating ||
              (mode === 'ia' && (!isIaMarksValid || missingIaModules.length > 0)) ||
              (mode === 'full_exam' && !allModulesPresent)
            }
            className="w-full sm:w-auto px-6 py-3 bg-zinc-100 hover:bg-white text-zinc-950 font-bold text-xs rounded-lg transition-all shadow-md disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-zinc-950" />
                <span>Generating Examination Questions...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-zinc-950" />
                <span>
                  {mode === 'ia'
                    ? 'Generate IA Paper (50 Marks)'
                    : mode === 'full_exam'
                    ? 'Generate Final Exam (100 Marks)'
                    : 'Generate Practice Set'}
                </span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
