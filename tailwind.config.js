/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./Frontend/index.html",
    "./Frontend/src/**/*.{js,ts,jsx,tsx}",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        xs: '480px',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['Inter', '"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        serif: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: 'rgb(var(--rgb-canvas) / <alpha-value>)',
        surface: 'rgb(var(--rgb-surface) / <alpha-value>)',
        'surface-soft': 'rgb(var(--rgb-surface-soft) / <alpha-value>)',
        ink: 'rgb(var(--rgb-ink) / <alpha-value>)',
        'ink-secondary': 'rgb(var(--rgb-ink-secondary) / <alpha-value>)',
        'ink-muted': 'rgb(var(--rgb-ink-muted) / <alpha-value>)',
        hairline: 'rgb(var(--rgb-hairline) / <alpha-value>)',
        brand: 'rgb(var(--rgb-brand) / <alpha-value>)',
        'brand-hover': 'rgb(var(--rgb-brand-hover) / <alpha-value>)',
        'brand-ink': 'rgb(var(--rgb-brand-ink) / <alpha-value>)',
        'powder-blue': 'rgb(var(--rgb-powder-blue) / <alpha-value>)',
        lavender: 'rgb(var(--rgb-lavender) / <alpha-value>)',
        peach: 'rgb(var(--rgb-peach) / <alpha-value>)',
        'peach-soft': 'rgb(var(--rgb-peach-soft) / <alpha-value>)',
        'peach-ink': 'rgb(var(--rgb-peach-ink) / <alpha-value>)',
        'emerald-accent': 'rgb(var(--rgb-emerald-accent) / <alpha-value>)',
      },
    },
  },
  plugins: [],
}

