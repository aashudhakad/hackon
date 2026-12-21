'use client';

import { BoltIcon } from './icons';

export type Mode = 'quick' | 'flash';

interface ModeToggleProps {
  mode: Mode;
  onChange: (mode: Mode) => void;
}

/**
 * Quick / Flash mode switcher.
 * Quick = deep teal (#0F766E), Flash = crisp burnt orange (#EA580C).
 */
export function ModeToggle({ mode, onChange }: ModeToggleProps) {
  return (
    <div
      data-tour="mode-toggle"
      className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 shadow-sm transition-colors duration-200"
      role="group"
      aria-label="Shopping mode"
    >
      <button
        type="button"
        aria-pressed={mode === 'quick'}
        onClick={() => onChange('quick')}
        className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-quick-300 ${
          mode === 'quick'
            ? 'bg-quick-600 text-white shadow-sm'
            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        Quick
      </button>
      <button
        type="button"
        aria-pressed={mode === 'flash'}
        onClick={() => onChange('flash')}
        className={`flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-flash-300 ${
          mode === 'flash'
            ? 'bg-flash-600 text-white shadow-sm'
            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        <BoltIcon className={`h-3.5 w-3.5 ${mode === 'flash' ? 'flash-bolt' : ''}`} />
        Flash
      </button>
    </div>
  );
}
