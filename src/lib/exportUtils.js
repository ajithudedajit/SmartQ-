/**
 * exportUtils.js
 * Download helpers for TXT and JSON export of extraction results.
 */

/**
 * Download all extracted text as a single .txt file.
 */
export function downloadAsTxt(pages, filename = 'extracted.txt') {
  const lines = pages.map((p) => {
    const header = `=== Page ${p.pageNumber} [${p.method || 'unknown'}] ===`;
    const warnings = p.warnings?.length
      ? p.warnings.map((w) => `[WARNING] ${w}`).join('\n') + '\n'
      : '';
    return `${header}\n${warnings}${p.text || '(no text extracted)'}`;
  });
  const blob = new Blob([lines.join('\n\n')], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, filename);
}

/**
 * Download the full structured result as a .json file.
 */
export function downloadAsJson(result, filename = 'extracted.json') {
  const blob = new Blob([JSON.stringify(result, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, filename);
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Download a generated question paper as formatted TXT.
 */
export function downloadPaperTxt(paper, filename = 'vtu_question_paper.txt') {
  const isPractice = paper.mode === 'practice' || paper.isPractice;
  const lines = [
    '================================================================================',
    '                   VISVESVARAYA TECHNOLOGICAL UNIVERSITY, BELAGAVI',
    ...[paper.paperMeta?.institutionName, paper.paperMeta?.institutionLocation].filter(Boolean),
    `                 ${paper.subjectName || 'Computer Networks'} (${paper.subjectCode || 'BCS502'})`,
    '================================================================================',
    `Time: 3 Hours                                  Max Marks: ${isPractice ? `${paper.attemptMarks || 20} (Practice)` : '100'}`,
  ];

  if (isPractice) {
    lines.push('');
    lines.push('*** MODULE-WISE PRACTICE SET - NOT A COMPLETE 100-MARK EXAM ***');
  }

  lines.push('');
  lines.push('Note: Answer any FIVE full questions, choosing ONE full question from each module.');
  lines.push('--------------------------------------------------------------------------------');

  const questions = paper.questions || [];
  const modulesMap = {};
  for (const q of questions) {
    const m = q.moduleNumber || 1;
    if (!modulesMap[m]) modulesMap[m] = [];
    modulesMap[m].push(q);
  }

  for (const m of Object.keys(modulesMap).sort((a, b) => Number(a) - Number(b))) {
    lines.push('');
    lines.push(`                              MODULE ${m}`);
    lines.push('');

    const modQuestions = modulesMap[m];
    modQuestions.forEach((q, idx) => {
      if (idx === 1) {
        lines.push('');
        lines.push('                                     OR');
        lines.push('');
      }

      lines.push(`Q${q.questionNumber}:`);
      for (const p of q.subquestions || []) {
        lines.push(`  (${p.partLabel}) ${p.text}`);
        lines.push(`      [Marks: ${p.marks} | Bloom: ${p.bloomLevel || 'L2'} | CO: ${p.co || 'CO1'} | PO: ${p.po || 'PO1'}]`);
        if (p.evidenceSnippet) {
          lines.push(`      [Evidence: "${p.evidenceSnippet.slice(0, 100)}..."]`);
        }
      }
      lines.push('');
    });
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, filename);
}

/**
 * Download an MCQ set as formatted TXT.
 */
export function downloadMCQsTxt(mcqSet, filename = 'smartq_mcqs.txt') {
  const lines = [
    '================================================================================',
    '                           SMARTQ - MCQ QUIZ SET',
    '================================================================================',
    `Total Questions: ${mcqSet.mcqs?.length || 0}`,
    '--------------------------------------------------------------------------------',
    '',
  ];

  (mcqSet.mcqs || []).forEach((m, idx) => {
    lines.push(`Q${idx + 1}. [Module ${m.moduleNumber || 1}] ${m.question}`);
    if (m.options) {
      lines.push(`   A. ${m.options.A}`);
      lines.push(`   B. ${m.options.B}`);
      lines.push(`   C. ${m.options.C}`);
      lines.push(`   D. ${m.options.D}`);
    }
    lines.push(`   Correct Answer: Option ${m.correctAnswer}`);
    if (m.explanation) lines.push(`   Explanation: ${m.explanation}`);
    if (m.evidenceSnippet) lines.push(`   Notes Evidence: "${m.evidenceSnippet}"`);
    lines.push(`   Mapping: CO: ${m.co || 'CO1'} | PO: ${m.po || 'PO1'} | Marks: 1`);
    lines.push('');
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, filename);
}

/**
 * Compute basic word-error-rate estimate between two strings.
 * Returns { wer, cer } as ratios (0–1).
 * Note: This is a simple Levenshtein-based estimate, not a certified WER tool.
 */
export function computeErrorRates(reference, hypothesis) {
  if (!reference || !hypothesis) return { wer: null, cer: null };

  const refWords = reference.trim().split(/\s+/);
  const hypWords = hypothesis.trim().split(/\s+/);
  const wer = levenshteinDistance(refWords, hypWords) / Math.max(refWords.length, 1);

  const refChars = reference.replace(/\s+/g, ' ').split('');
  const hypChars = hypothesis.replace(/\s+/g, ' ').split('');
  const cer = levenshteinDistance(refChars, hypChars) / Math.max(refChars.length, 1);

  return { wer: Math.min(wer, 1), cer: Math.min(cer, 1) };
}

function levenshteinDistance(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) dp[i][j] = dp[i - 1][j - 1];
      else dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}
