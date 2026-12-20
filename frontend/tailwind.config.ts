import type { Config } from 'tailwindcss';

/**
 * ClickOn design system.
 *
 * Theme tokens come in two flavors:
 *  - `accent.*`  -> CSS-variable driven (`var(--accent)`), so utilities like
 *    `bg-accent` / `text-accent` follow the active mode
 *    (Quick = deep teal #0F766E, Flash = burnt orange #EA580C).
 *    See globals.css `.theme-quick` / `.theme-flash`.
 *  - `flash.*` / `quick.*` -> fixed palettes for cases that stay a specific
 *    color regardless of the active theme.
 *
 * Red (#DC2626) is reserved strictly for errors, destructive actions,
 * cart badges, and active microphone recording.
 */
const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        // Mode-aware accent (driven by CSS variables in globals.css).
        accent: {
          DEFAULT: 'var(--accent)',
          hover: 'var(--accent-hover)',
          strong: 'var(--accent-hover)',
          soft: 'var(--accent-soft)',
          border: 'var(--accent-border)',
          fg: 'var(--accent-fg)',
        },
        // Flash mode palette: crisp burnt orange (distinct from error red).
        flash: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
          700: '#c2410c',
          800: '#9a3412',
          900: '#7c2d12',
        },
        // Quick mode palette: deep teal.
        quick: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0f766e',
          700: '#115e59',
          800: '#134e4a',
          900: '#042f2e',
        },
      },
      maxWidth: {
        '8xl': '88rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.04)',
        'card-hover': '0 6px 16px -4px rgba(15, 23, 42, 0.08), 0 2px 6px -2px rgba(15, 23, 42, 0.04)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out',
      },
    },
  },
  plugins: [],
};

export default config;
