import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    container: { center: true, padding: '1rem', screens: { '2xl': '1400px' } },
    extend: {
      colors: {
        // ── Brand: Azul Navy original — refinado ───────────────────────
        brand: {
          50:  '#eef4fa',
          100: '#d4e3f1',
          200: '#a9c7e3',
          300: '#7aabd5',
          400: '#4d8ec6',
          500: '#1a3c5e', // Azul principal — header, nav
          600: '#163553',
          700: '#122c44',
          800: '#0e2335',
          900: '#0a1a28',
        },
        // ── Accent: Verde confiança — mais vibrante ────────────────────
        accent: {
          50:  '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#16a34a', // Verde CTA — botões principais
          600: '#15803d',
          700: '#166534',
          800: '#14532d',
          900: '#052e16',
        },
        // ── Success / Disponível ───────────────────────────────────────
        success: {
          50:  '#ecfdf5',
          100: '#d1fae5',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '4xl': '2rem',
      },
      boxShadow: {
        'card':    '0 1px 3px 0 rgb(0 0 0 / .06), 0 1px 2px -1px rgb(0 0 0 / .06)',
        'card-md': '0 4px 16px -2px rgb(0 0 0 / .10), 0 2px 6px -2px rgb(0 0 0 / .06)',
        'card-lg': '0 12px 32px -4px rgb(0 0 0 / .14), 0 4px 12px -4px rgb(0 0 0 / .08)',
        'green':   '0 4px 14px 0 rgb(22 163 74 / .30)',
        'navy':    '0 4px 14px 0 rgb(26 60 94 / .25)',
      },
      animation: {
        'fade-in':  'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
      },
      keyframes: {
        fadeIn:  { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: {
          '0%':   { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)',    opacity: '1' },
        },
      },
    },
  },
  plugins: [require('tailwindcss-animate'), require('@tailwindcss/typography')],
};

export default config;
