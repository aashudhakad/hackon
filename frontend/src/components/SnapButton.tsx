'use client';

import { useRef } from 'react';

const SUPPORTED = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/avif',
];
const SUPPORTED_EXT_RE = /\.(jpe?g|png|webp|heic|heif|avif)$/i;
const MAX_BYTES = 5 * 1024 * 1024;

interface SnapButtonProps {
  onStart: () => void;
  onFile: (file: File) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
}

/**
 * SnapButton opens a file picker restricted to supported image formats
 * (matching backend magic-byte checks) and validates the 5 MB limit client-side.
 */
export function SnapButton({ onStart, onFile, onError, disabled }: SnapButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;

    const typeOk = SUPPORTED.includes(file.type) || (!file.type && SUPPORTED_EXT_RE.test(file.name));
    if (!typeOk) {
      onError?.('Supported image formats are JPEG, PNG, WebP, HEIC, HEIF, and AVIF (max 5 MB).');
      return;
    }
    if (file.size > MAX_BYTES) {
      onError?.('File size exceeds 5 MB. Please upload a smaller image.');
      return;
    }
    onStart();
    onFile(file);
  };

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        title="Upload a photo"
        aria-label="Upload a photo"
        className="rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 sm:p-3"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
        capture="environment"
        className="hidden"
        onChange={handleChange}
      />
    </>
  );
}
