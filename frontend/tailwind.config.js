/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Geist', 'Manrope', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        merit: {
          bg: 'var(--bg-canvas)',
          surface: 'var(--bg-surface)',
          elevated: 'var(--bg-elevated)',
          hover: 'var(--bg-hover)',
          border: 'var(--border-subtle)',
          'border-strong': 'var(--border-strong)',
          text: 'var(--text-primary)',
          muted: 'var(--text-secondary)',
          subtle: 'var(--text-tertiary)',
          accent: 'var(--accent)',
          'accent-soft': 'var(--accent-soft)',
          'accent-hover': 'var(--accent-hover)',
          slate: 'var(--slate-tone)',
          gold: 'var(--rank-gold)',
          'gold-bg': 'var(--rank-gold-bg)',
          'gold-border': 'var(--rank-gold-border)',
          silver: 'var(--rank-silver)',
          'silver-bg': 'var(--rank-silver-bg)',
          'silver-border': 'var(--rank-silver-border)',
          bronze: 'var(--rank-bronze)',
          'bronze-bg': 'var(--rank-bronze-bg)',
          'bronze-border': 'var(--rank-bronze-border)',
        },
      },
      boxShadow: {
        soft: '0 1px 2px rgba(23, 25, 31, 0.04), 0 1px 3px rgba(23, 25, 31, 0.03)',
        panel: '0 4px 16px rgba(23, 25, 31, 0.06)',
        drawer: '-8px 0 32px rgba(23, 25, 31, 0.12)',
      },
    },
  },
  plugins: [],
};
