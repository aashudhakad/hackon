'use client';

import { SnapButton } from './SnapButton';
import { MicButton } from './MicButton';
import { Button } from './ui/Button';

const MAX_CHARS = 200;

interface IntentBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  disabled?: boolean;
  /** Slots rendered inside the bar for snap/mic controls. */
  onVisionStart: () => void;
  onVisionFile: (file: File) => void;
  onRecognized: (text: string) => void;
  onError: (message: string) => void;
}

/**
 * Main search/goal bar with voice and camera triggers.
 * Caps input at 200 chars, trims on submit, disables submit on whitespace.
 */
export function IntentBar({
  value,
  onChange,
  onSubmit,
  disabled,
  onVisionStart,
  onVisionFile,
  onRecognized,
  onError,
}: IntentBarProps) {
  const canSubmit = value.trim().length > 0 && !disabled;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit(value.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <label
        htmlFor="intent"
        className="mb-2 block px-2 text-center text-sm font-medium text-slate-600 sm:text-base"
      >
        Search by dish, plan, or item
      </label>

      <div
        data-tour="intent-bar"
        className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm transition-all duration-200 hover:border-slate-300 focus-within:border-[var(--accent)] focus-within:shadow-card focus-within:ring-2 focus-within:ring-[var(--accent-ring)] sm:gap-2 sm:p-2"
      >
        <input
          id="intent"
          type="text"
          value={value}
          maxLength={MAX_CHARS}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value.slice(0, MAX_CHARS))}
          placeholder='Try "paneer bhurji", "movie snacks", or "morning coffee"'
          className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none disabled:opacity-60 sm:px-3 sm:py-2.5 sm:text-base"
          aria-label="Search by dish, plan, or item"
        />

        <MicButton onRecognized={onRecognized} onError={onError} disabled={disabled} />
        <SnapButton onStart={onVisionStart} onFile={onVisionFile} onError={onError} disabled={disabled} />

        <Button
          type="submit"
          size="md"
          disabled={!canSubmit}
          className="shrink-0 rounded-xl transition-all duration-200 sm:h-11 sm:px-5"
        >
          Go
        </Button>
      </div>

      <div className="mt-1 px-2 text-right text-[11px] tabular-nums text-slate-500">
        {value.length}/{MAX_CHARS}
      </div>
    </form>
  );
}
