/**
 * ExtractionPanel.jsx
 * Production-grade Extraction Control Center.
 * Monochromatic, high-contrast, executive layout following modern academic guidelines.
 */
import {
  Zap,
  Globe,
  GitCompare,
  Sliders,
  AlertTriangle,
  Loader2,
  Server,
  FileText,
} from 'lucide-react';

export default function ExtractionPanel({
  backendStatus,
  extracting,
  extractionMode,
  onModeChange,
  onExtract,
  progress,
  progressMessage,
  maxPages,
  onMaxPagesChange,
  skipOcr,
  onSkipOcrChange,
  error,
}) {
  const modes = [
    {
      id: 'backend',
      label: 'Smart Hybrid Extraction',
      badge: 'Recommended',
      badgeColor: 'bg-[#06110C] text-[#10B981] border-[#14281f]',
      description: 'Native PyMuPDF (~8ms/pg) + Scanned RapidOCR fallback',
      icon: Zap,
      always: false,
    },
    {
      id: 'browser',
      label: 'Client Browser Only',
      badge: 'Zero Server',
      badgeColor: 'bg-[#111111] text-[#A1A1AA] border-[#292929]',
      description: 'PDF.js runs directly in browser memory without upload',
      icon: Globe,
      always: true,
    },
    {
      id: 'both',
      label: 'Dual Extraction & Compare',
      badge: 'Verification',
      badgeColor: 'bg-[#111111] text-[#A1A1AA] border-[#292929]',
      description: 'Parallel run with CER/WER word-divergence inspection',
      icon: GitCompare,
      always: false,
    },
  ];

  return (
    <div className="sq-card p-6 flex flex-col gap-5 bg-[#171717]">
      {/* Engine Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#292929]">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded bg-[#1f1f1f] border border-[#292929] text-white">
            <Server className="w-4 h-4 text-[#A31C1B]" />
          </div>
          <div>
            <span className="text-xs font-semibold text-white">Extraction Engine:</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  backendStatus === 'ready'
                    ? 'bg-[#10B981]'
                    : backendStatus === 'checking'
                    ? 'bg-[#F59E0B] animate-pulse'
                    : 'bg-[#A31C1B]'
                }`}
              />
              <span
                className={`text-xs font-medium ${
                  backendStatus === 'ready'
                    ? 'text-[#10B981]'
                    : backendStatus === 'checking'
                    ? 'text-[#F59E0B]'
                    : 'text-[#A31C1B]'
                }`}
              >
                {backendStatus === 'ready'
                  ? 'Python Backend Online'
                  : backendStatus === 'checking'
                  ? 'Verifying Engine...'
                  : 'Backend Offline (Client Browser Engine Active)'}
              </span>
            </div>
          </div>
        </div>

        <div className="text-[11px] text-[#A1A1AA] bg-[#111111] px-3 py-1.5 rounded border border-[#292929] hidden sm:block font-mono">
          PyMuPDF 1.25 · RapidOCR · PDF.js
        </div>
      </div>

      {/* Mode Selection Cards */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-[#A1A1AA] uppercase tracking-wider">
          Extraction Mode
        </label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {modes.map(({ id, label, badge, badgeColor, description, icon: Icon, always }) => {
            const isSelected = extractionMode === id;
            const isDisabled = (!always && backendStatus !== 'ready') || extracting;

            return (
              <button
                key={id}
                type="button"
                onClick={() => onModeChange(id)}
                disabled={isDisabled}
                className={`
                  relative flex flex-col p-4 rounded-lg border text-left transition-all cursor-pointer
                  disabled:opacity-40 disabled:cursor-not-allowed group
                  ${
                    isSelected
                      ? 'border-[#A31C1B] bg-[#1f1f1f] shadow-md ring-1 ring-[#A31C1B]/30'
                      : 'border-[#292929] bg-[#111111] hover:border-[#383838] hover:bg-[#191919]'
                  }
                `}
              >
                <div className="flex items-center justify-between w-full mb-2.5">
                  <div
                    className={`p-2 rounded ${
                      isSelected
                        ? 'bg-[#A31C1B] text-white'
                        : 'bg-[#1f1f1f] text-[#A1A1AA] group-hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${badgeColor}`}
                  >
                    {badge}
                  </span>
                </div>

                <div className="font-semibold text-sm text-white">
                  {label}
                </div>

                <p className="text-xs text-[#A1A1AA] mt-1 leading-relaxed">
                  {description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Tuning Controls */}
      {extractionMode !== 'browser' && (
        <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 rounded bg-[#111111] border border-[#292929] text-xs text-[#A1A1AA]">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-[#A1A1AA] shrink-0" />
            <label htmlFor="maxPagesSelect" className="font-medium text-white">
              Page Range:
            </label>
            <select
              id="maxPagesSelect"
              value={maxPages || 'all'}
              onChange={(e) => onMaxPagesChange(e.target.value === 'all' ? '' : e.target.value)}
              disabled={extracting}
              className="rounded border border-[#292929] bg-[#171717] px-2.5 py-1 text-xs text-white focus:outline-hidden focus:border-[#A31C1B] cursor-pointer"
            >
              <option value="all">All Pages (Lossless Full Document)</option>
              <option value="10">First 10 pages</option>
              <option value="25">First 25 pages</option>
              <option value="50">First 50 pages</option>
            </select>
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={skipOcr}
              onChange={(e) => onSkipOcrChange(e.target.checked)}
              disabled={extracting}
              className="w-4 h-4 rounded border-[#292929] bg-[#171717] text-[#A31C1B] focus:ring-[#A31C1B] cursor-pointer"
            />
            <span className="text-[#A1A1AA]">
              Fast Mode: Skip OCR for scanned pages (digital text only)
            </span>
          </label>
        </div>
      )}

      {/* Progress feedback */}
      {extracting && (
        <div className="space-y-2 p-4 rounded bg-[#111111] border border-[#292929]">
          <div className="flex justify-between items-center text-xs">
            <span className="font-medium text-white flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A31C1B]" />
              {progressMessage || 'Processing PDF document...'}
            </span>
            <span className="font-mono font-bold text-white">
              {progress !== null ? `${Math.round(progress)}%` : '...'}
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-[#171717] overflow-hidden">
            <div
              className="h-full bg-[#A31C1B] rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progress !== null ? Math.max(progress, 5) : 10}%` }}
            />
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="flex items-start gap-3 p-4 rounded bg-[#661211]/30 border border-[#A31C1B]/50 text-xs text-red-200">
          <AlertTriangle className="w-4 h-4 text-[#A31C1B] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <strong className="font-bold text-white">Extraction Notice:</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* Primary Action Button */}
      <button
        type="button"
        onClick={onExtract}
        disabled={extracting}
        className="sq-btn-red w-full text-xs py-3 font-semibold shadow-md cursor-pointer disabled:opacity-40"
      >
        {extracting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Extracting High-Accuracy Text...</span>
          </>
        ) : (
          <>
            <FileText className="w-4 h-4" />
            <span>Begin Lossless Text Extraction</span>
          </>
        )}
      </button>
    </div>
  );
}