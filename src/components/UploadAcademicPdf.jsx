import UploadPDFHero from './upload/UploadPDFHero';
import PDFUploadZone from './upload/PDFUploadZone';
import ExtractionEngineParameters from './upload/ExtractionEngineParameters';
import VTUIngestionProtocol from './upload/VTUIngestionProtocol';

/**
 * UploadAcademicPdf.jsx
 * Rebuilt to match the Approved SmartQ Upload PDFs specification:
 * - Color Authority: Charcoal Black (#090808), Dark Reddish Surface (#120B0C / #140E0F),
 *                    Crimson Red (#C91F32), Bright Crimson (#EF3445), Warm Ivory (#F1E7D8).
 * - Hero: "Upload Study PDFs" with crimson highlight + signature glowing red PDF wave artwork.
 * - Left Column: Drag & Drop zone with dashed crimson border, PDF upload icon, Browse PDF button.
 * - Bottom Left: VTU Ingestion Protocol card with circular info icon and academic normalization details.
 * - Right Column: Extraction Engine Parameters card (Pipeline Mode, Page Range, Skip OCR, Execute Extraction).
 * - User-facing "Python Service: Client Mode Only" badge has been completely eliminated.
 * - 100% real state, API handlers, OCR config, and validation preserved.
 */
export default function UploadAcademicPdf({
  file,
  onFile,
  onExtract,
  extracting,
  progress,
  progressMessage,
  error,
  result,
  backendStatus,
  extractionMode = 'backend',
  onModeChange,
  maxPages,
  onMaxPagesChange,
  skipOcr,
  onSkipOcrChange,
}) {
  return (
    <div className="w-full min-h-full bg-[#090808] text-white px-3.5 sm:px-6 lg:px-8 py-4 lg:py-6 max-w-[1600px] mx-auto space-y-5 sm:space-y-6 select-none font-sans">
      {/* 1. Hero Section */}
      <UploadPDFHero />

      {/* 2. Main Two-Column Working Cockpit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (Approx 64-67% width = 8 cols): Dropzone + VTU Ingestion Protocol */}
        <div className="lg:col-span-8 flex flex-col space-y-6">
          {/* Main PDF Ingestion Dropzone */}
          <PDFUploadZone
            file={file}
            onFile={onFile}
            onExtract={onExtract}
            extracting={extracting}
            progress={progress}
            progressMessage={progressMessage}
            error={error}
            result={result}
          />

          {/* VTU Ingestion Protocol Information Card */}
          <VTUIngestionProtocol />
        </div>

        {/* Right Column (Approx 33-36% width = 4 cols): Extraction Engine Parameters */}
        <div className="lg:col-span-4">
          {extractionMode !== 'browser' && (backendStatus === 'offline' || backendStatus === 'browser') && (
            <p role="status" className="mb-3 rounded-xl border border-amber-800 p-3 text-xs text-amber-100">
              Python OCR is unavailable. Browser extraction can read embedded text only.
            </p>
          )}
          {extractionMode !== 'browser' && backendStatus === 'text-only' && (
            <p role="status" className="mb-3 rounded-xl border border-amber-800 p-3 text-xs text-amber-100">
              Python can extract embedded text, but scan OCR is unavailable.
            </p>
          )}
          <ExtractionEngineParameters
            file={file}
            extracting={extracting}
            extractionMode={extractionMode}
            onModeChange={onModeChange}
            maxPages={maxPages}
            onMaxPagesChange={onMaxPagesChange}
            skipOcr={skipOcr}
            onSkipOcrChange={onSkipOcrChange}
            onExtract={onExtract}
          />
        </div>
      </div>
    </div>
  );
}
