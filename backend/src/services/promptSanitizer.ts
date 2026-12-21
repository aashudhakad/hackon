/**
 * Sanitizes untrusted user text before interpolating it into LLM prompts.
 *
 * - Strips ASCII control characters (except spaces, converted below).
 * - Collapses newlines, carriage returns, and tabs to single spaces.
 * - Strips triple-quotes (`"""`) and backticks (`` ` ``) used to break out of delimiters.
 * - Collapses repeated whitespace, trims, and clamps to `maxLen`.
 */
export function sanitizePromptInput(raw: string, maxLen = 200): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/"""+/g, '')
    .replace(/`+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen).trim() : cleaned;
}

/** Validates that a URL uses an explicit http:// or https:// scheme (or empty string). */
export function sanitizeHttpUrl(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed.slice(0, 2048);
  }
  return '';
}
