/**
 * Validate a File object before attempting extraction.
 * Returns { valid: boolean, error?: string }
 */
export function validatePdfFile(file) {
  if (!file) return { valid: false, error: 'No file selected.' };
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    return { valid: false, error: 'File is not a PDF.' };
  }
  const MAX_MB = 50;
  if (file.size > MAX_MB * 1024 * 1024) {
    return { valid: false, error: `File exceeds ${MAX_MB} MB limit.` };
  }
  if (file.size === 0) {
    return { valid: false, error: 'File is empty (0 bytes).' };
  }
  return { valid: true };
}
