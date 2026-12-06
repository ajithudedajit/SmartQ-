import { uploadAndExtract } from './apiClient';
import { compareExtractionPages } from './documentAnalysis';

export async function extractDocument(file, mode, options, onProgress) {
  const browser = async (progress) => {
    const { extractPdfBrowser } = await import('./browserExtractor');
    return extractPdfBrowser(file, progress, options);
  };
  if (mode === 'browser') return browser(onProgress);

  const runBackend = () => uploadAndExtract(file, onProgress, options);
  if (mode === 'compare') {
    const [backend, client] = await Promise.allSettled([runBackend(), browser()]);
    if (backend.status === 'fulfilled' && client.status === 'fulfilled' && client.value.success) {
      return {
        ...backend.value,
        comparison: compareExtractionPages(backend.value.pages, client.value.pages),
      };
    }
    if (backend.status === 'fulfilled') {
      return { ...backend.value, extractionNotice: 'Browser extraction failed. The results below are from the Python extractor.' };
    }
    if (client.status === 'fulfilled' && client.value.success && backend.reason?.fallbackToBrowser) {
      return { ...client.value, extractionNotice: 'Python extraction and scan OCR are unavailable. Only browser text extraction finished.' };
    }
    throw backend.reason;
  }

  try {
    return await runBackend();
  } catch (error) {
    if (!error.fallbackToBrowser) throw error;
    onProgress?.(3, 'Switching to browser PDF extraction…');
    return {
      ...(await browser(onProgress)),
      extractionNotice: 'Python extraction and scan OCR are unavailable. Showing any embedded text the browser could read.',
    };
  }
}
