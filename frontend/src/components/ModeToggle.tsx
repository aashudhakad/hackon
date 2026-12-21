'use client';

import { BoltIcon } from './icons';

export type Mode = 'quick' | 'flash';

interface ModeToggleProps {
  mode: Mode;
  onChange: (mode: Mode) => void;
}

/**
 * Quick / Flash mode switcher with a smooth CSS sliding active pill indicator.
 * Quick = deep teal (#0F766E), Flash = crisp burnt orange (#EA580C).
 */
export function ModeToggle({ mode, onChange }: ModeToggleProps) {
  const isFlash = mode === 'flash';

  return (
    <div
      data-tour="mode-toggle"
      className="relative inline-grid grid-cols-2 items-center rounded-full border border-slate-200 bg-white p-1 shadow-sm transition-colors duration-200 motion-reduce:transition-none"
      role="group"
      aria-label="Shopping mode"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none ${
          isFlash ? 'translate-x-full bg-flash-600' : 'translate-x-0 bg-quick-600'
        }`}
      />
      <button
        type="button"
        aria-pressed={!isFlash}
        onClick={() => onChange('quick')}
        className={`relative z-10 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-quick-300 active:scale-[0.98] motion-reduce:transition-none ${
          !isFlash ? 'text-white' : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        Quick
      </button>
      <button
        type="button"
        aria-pressed={isFlash}
        onClick={() => onChange('flash')}
        className={`relative z-10 flex items-center justify-center gap-1 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-flash-300 active:scale-[0.98] motion-reduce:transition-none ${
          isFlash ? 'text-white' : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <BoltIcon className={`h-3.5 w-3.5 ${isFlash ? 'flash-bolt' : ''}`} />
        Flash
      </button>
    </div>
  );
}
