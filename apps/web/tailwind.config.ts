import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Rojo HemoCore
        brand: {
          50: '#FEF2F4',
          100: '#FEE2E6',
          200: '#FECACF',
          300: '#FCA5AD',
          400: '#F87985',
          500: '#E63946',
          600: '#C8102E',
          700: '#A8071A',
          800: '#8A0617',
          900: '#6B0512',
        },
        // Azul núcleo
        accent: {
          50: '#EEF4FB',
          100: '#D9E7F4',
          200: '#B6CFE9',
          300: '#84AEDA',
          400: '#4D8AC7',
          500: '#1E5BA8',
          600: '#0B5394',
          700: '#094178',
          800: '#073363',
          900: '#05264A',
        },
        // Estados clínicos
        clinical: {
          critical: '#C8102E',
          warning: '#B45309',
          success: '#065F46',
          info: '#0B5394',
        },
        // Neutros tipográficos
        ink: {
          900: '#1A1A1A',
          700: '#374151',
          500: '#6B7280',
          300: '#D1D5DB',
          200: '#E5E7EB',
          100: '#F3F4F6',
          50: '#F9FAFB',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        'display-2xl': ['4rem', { lineHeight: '1.05', fontWeight: '800', letterSpacing: '-2.5px' }],
        'display-xl': ['3rem', { lineHeight: '1.1', fontWeight: '800', letterSpacing: '-1.5px' }],
        'display-lg': ['2rem', { lineHeight: '1.15', fontWeight: '700', letterSpacing: '-1px' }],
        'display-md': ['1.5rem', { lineHeight: '1.2', fontWeight: '700', letterSpacing: '-0.5px' }],
        'display-sm': ['1.125rem', { lineHeight: '1.3', fontWeight: '600', letterSpacing: '-0.3px' }],
        'body-lg': ['1.125rem', { lineHeight: '1.5', fontWeight: '400' }],
        body: ['0.875rem', { lineHeight: '1.6', fontWeight: '400' }],
        'body-sm': ['0.8125rem', { lineHeight: '1.5', fontWeight: '400' }],
        eyebrow: ['0.6875rem', { lineHeight: '1.4', fontWeight: '600', letterSpacing: '2px' }],
        meta: ['0.625rem', { lineHeight: '1.4', fontWeight: '500', letterSpacing: '1px' }],
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,.04)',
        'card-hover': '0 4px 12px rgba(0,0,0,.06)',
        modal: '0 20px 40px rgba(0,0,0,.08)',
      },
    },
  },
  plugins: [],
};

export default config;
