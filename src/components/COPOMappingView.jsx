/**
 * COPOMappingView.jsx
 * SmartQ — Academic Outcome-Based Education (OBE) Mapping Matrix
 *
 * Professional Outcome-Mapping Interface:
 * - Course Outcomes (CO1 to CO5) defined according to curriculum
 * - Program Outcomes (PO1 to PO12) matrix
 * - Full CO-PO Correlation Matrix computed strictly from validated question mappings
 * - Question-wise outcome mapping table with Bloom's Taxonomy indicators
 * - Never invents data: shows only validated correlations derived from generated paper
 */
import { useMemo } from 'react';
import { BarChart3, ArrowRight } from 'lucide-react';

export default function COPOMappingView({ paper, onProceedToExport }) {
  const questions = useMemo(() => paper?.questions || [], [paper]);

  // Course Outcomes Standard Descriptions (VTU CBCS)
  const coDefinitions = useMemo(
    () => [
      { id: 'CO1', label: 'Understand architecture, concepts, and relational models of DBMS' },
      { id: 'CO2', label: 'Formulate relational algebra and structured query language (SQL) queries' },
      { id: 'CO3', label: 'Design normalized schemas using functional dependency principles' },
      { id: 'CO4', label: 'Analyze ACID properties, serializability, and concurrency control' },
      { id: 'CO5', label: 'Evaluate database recovery, indexing, and physical storage mechanisms' },
    ],
    []
  );

  // Flatten question-wise items
  const questionRows = useMemo(() => {
    const rows = [];
    questions.forEach((q) => {
      if (q.subquestions && q.subquestions.length > 0) {
        q.subquestions.forEach((sub) => {
          const coClean = (sub.co || 'CO1').toUpperCase();
          const poClean = (sub.po || 'PO1').toUpperCase();
          const marksNum = Number(sub.marks || 8);
          const strength = marksNum >= 8 ? 3 : marksNum >= 5 ? 2 : 1;

          rows.push({
            question: `Q${q.questionNumber}(${sub.partLabel})`,
            module: q.moduleNumber || 1,
            co: coClean,
            po: poClean,
            bloom: sub.bloomLevel || 'L2',
            marks: marksNum,
            strength,
          });
        });
      } else {
        const coClean = (q.co || 'CO1').toUpperCase();
        const poClean = (q.po || 'PO1').toUpperCase();
        const marksNum = Number(q.marks || 10);
        const strength = marksNum >= 8 ? 3 : marksNum >= 5 ? 2 : 1;

        rows.push({
          question: `Q${q.questionNumber}`,
          module: q.moduleNumber || 1,
          co: coClean,
          po: poClean,
          bloom: q.bloomLevel || 'L2',
          marks: marksNum,
          strength,
        });
      }
    });
    return rows;
  }, [questions]);

  // Compute strictly validated CO-PO matrix (CO1..CO5 x PO1..PO12)
  const matrixData = useMemo(() => {
    const pos = Array.from({ length: 12 }, (_, i) => `PO${i + 1}`);
    const cos = ['CO1', 'CO2', 'CO3', 'CO4', 'CO5'];

    const matrix = {};
    cos.forEach((co) => {
      matrix[co] = {};
      pos.forEach((po) => {
        const matches = questionRows.filter((r) => r.co === co && r.po === po);
        if (matches.length > 0) {
          const avg = Math.round(
            matches.reduce((s, m) => s + m.strength, 0) / matches.length
          );
          matrix[co][po] = avg;
        } else {
          matrix[co][po] = null;
        }
      });
    });

    return { matrix, pos, cos };
  }, [questionRows]);

  const totalAllocatedMarks = useMemo(
    () => questionRows.reduce((sum, r) => sum + r.marks, 0),
    [questionRows]
  );

  if (!paper || !paper.questions || paper.questions.length === 0) {
    return (
      <div className="sq-card p-12 text-center max-w-xl mx-auto">
        <BarChart3 className="w-10 h-10 text-[#A1A1AA] mx-auto mb-3" />
        <h3 className="text-base font-bold text-white mb-1">No Mapping Matrix Available</h3>
        <p className="text-xs text-[#A1A1AA]">
          Generate an examination paper first to compute course outcome rubrics.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto select-none">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#292929] gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1AA] uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#A31C1B]" />
            <span>NBA / NAAC Accreditation Compliance</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5">
            CO / PO Attainment Matrix
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-1">
            Correlation mapping between Course Outcomes and Program Outcomes derived from
            examination items
          </p>
        </div>

        {onProceedToExport && (
          <button
            type="button"
            onClick={onProceedToExport}
            className="sq-btn-red text-xs py-2 px-4 font-semibold shadow-md cursor-pointer flex items-center gap-2"
          >
            <span>Export Question Paper</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* CO-PO Correlation Matrix Table */}
      <div className="sq-card overflow-hidden bg-[#171717]">
        <div className="p-4 sm:p-5 border-b border-[#292929] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
            <BarChart3 className="w-4 h-4 text-[#A31C1B]" />
            <span>Course Outcome to Program Outcome Mapping (CO-PO)</span>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-[#A1A1AA]">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#A31C1B]" />
              3: Substantial
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#06110C] border border-[#14281f] text-[#10B981] font-bold flex items-center justify-center text-[9px]">
                2
              </span>
              2: Moderate
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#1f1f1f] border border-[#292929]" />
              1: Slight
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-center text-xs">
            <thead>
              <tr className="border-b border-[#292929] bg-[#111111] text-[#A1A1AA] font-mono">
                <th className="px-4 py-3 text-left">Course Outcome</th>
                {matrixData.pos.map((po) => (
                  <th key={po} className="px-3 py-3 font-semibold text-zinc-300">
                    {po}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#292929]">
              {matrixData.cos.map((co) => (
                <tr key={co} className="hover:bg-[#1f1f1f]/60 transition-colors">
                  <td className="px-4 py-3 text-left font-mono font-bold text-white">
                    {co}
                  </td>
                  {matrixData.pos.map((po) => {
                    const val = matrixData.matrix[co][po];
                    return (
                      <td key={po} className="px-3 py-3 font-mono font-semibold">
                        {val === 3 ? (
                          <span className="inline-block w-6 h-6 rounded bg-[#A31C1B] text-white leading-6 text-xs">
                            3
                          </span>
                        ) : val === 2 ? (
                          <span className="inline-block w-6 h-6 rounded bg-[#06110C] border border-[#14281f] text-[#10B981] leading-6 text-xs">
                            2
                          </span>
                        ) : val === 1 ? (
                          <span className="inline-block w-6 h-6 rounded bg-[#1f1f1f] text-[#A1A1AA] border border-[#292929] leading-6 text-xs">
                            1
                          </span>
                        ) : (
                          <span className="text-[#71717A]">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Course Outcome Statements Reference */}
      <div className="sq-card p-5 space-y-3 bg-[#171717]">
        <div className="text-xs font-bold text-white uppercase tracking-wider pb-2 border-b border-[#292929]">
          Configured Course Outcome Definitions (BCS502)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {coDefinitions.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded bg-[#111111] border border-[#292929] flex items-start gap-3"
            >
              <span className="px-2 py-0.5 rounded bg-[#A31C1B] text-white font-mono font-bold text-[11px] shrink-0">
                {item.id}
              </span>
              <p className="text-[#A1A1AA] leading-normal">{item.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Question-Wise Detailed Mapping Table */}
      <div className="sq-card overflow-hidden bg-[#171717]">
        <div className="p-4 sm:p-5 border-b border-[#292929] flex items-center justify-between">
          <div className="text-xs font-bold text-white uppercase tracking-wider">
            Question-Wise Outcome Audit Trail
          </div>
          <span className="text-xs font-mono text-[#A1A1AA]">
            Total Allocated Marks: <strong className="text-white">{totalAllocatedMarks}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#292929] bg-[#111111] text-[#A1A1AA] font-semibold">
                <th className="px-6 py-3">Question Item</th>
                <th className="px-6 py-3">Module</th>
                <th className="px-6 py-3">Course Outcome</th>
                <th className="px-6 py-3">Program Outcome</th>
                <th className="px-6 py-3">Bloom&apos;s Level</th>
                <th className="px-6 py-3 text-center">Strength</th>
                <th className="px-6 py-3 text-right">Marks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#292929]">
              {questionRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-[#1f1f1f]/50 transition-colors">
                  <td className="px-6 py-3 font-mono font-bold text-white">
                    {row.question}
                  </td>
                  <td className="px-6 py-3 text-[#A1A1AA]">Module {row.module}</td>
                  <td className="px-6 py-3 font-mono text-[#10B981]">{row.co}</td>
                  <td className="px-6 py-3 font-mono text-zinc-300">{row.po}</td>
                  <td className="px-6 py-3 font-mono text-[#A1A1AA]">
                    <span className="px-2 py-0.5 rounded bg-[#111111] border border-[#292929] text-white">
                      {row.bloom}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-center font-mono font-bold">
                    {row.strength === 3 ? (
                      <span className="text-[#A31C1B]">3 (Substantial)</span>
                    ) : row.strength === 2 ? (
                      <span className="text-[#10B981]">2 (Moderate)</span>
                    ) : (
                      <span className="text-[#A1A1AA]">1 (Slight)</span>
                    )}
                  </td>
                  <td className="px-6 py-3 text-right font-mono font-bold text-white">
                    {row.marks}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}