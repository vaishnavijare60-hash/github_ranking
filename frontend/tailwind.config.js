/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Barlow Condensed"', 'Impact', 'Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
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
          yellow: 'var(--accent-yellow)',
          'yellow-soft': 'var(--accent-yellow-soft)',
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
        soft: '0 4px 20px rgba(4, 6, 16, 0.25)',
        panel: '0 10px 36px rgba(4, 6, 16, 0.42)',
        pink: '0 0 28px rgba(255, 46, 126, 0.28)',
      },
    },
  },
  plugins: [],
};
