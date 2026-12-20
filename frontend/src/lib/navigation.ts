/**
 * Sanitizes post-auth redirect targets to prevent open redirects.
 *
 * Allows only same-origin relative paths starting with a single `/`.
 * Rejects protocol-relative URLs (`//...`), backslashes (`/\...`),
 * schemes (`https:...`, `javascript:...`), and control characters.
 */
export function sanitizeCallbackUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return '/';
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return '/';
  if (/[:\\\u0000-\u001F\u007F]/.test(trimmed)) return '/';
  return trimmed;
}
