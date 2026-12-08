/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Doctor dashboard: dark theme
        doc: {
          bg: '#0B1220',
          surface: '#0F1829',
          card: '#111C30',
          cardAlt: '#0A1426',
          border: '#1E2A40',
          accent: '#22D3EE',
          accentStrong: '#14C8D8',
          gradFrom: '#2DE1E8',
          gradTo: '#12B5C9',
          text: '#E6EDF7',
          muted: '#8A97AD',
          warn: '#F5A524',
          control: '#2A3446',
        },
        // Patient dashboard: light theme
        pat: {
          bg: '#F4F5F9',
          surface: '#FFFFFF',
          primary: '#4F46E5',
          primarySoft: '#EEF0FF',
          orange: '#F97362',
          sky: '#38BDF8',
          text: '#1E1B39',
          muted: '#6B6B85', // design used #9A9AB0 (2.7:1 contrast); darkened to pass WCAG AA
          border: '#EEEFF4',
        },
        primary: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
          950: '#052e16',
        },
        medical: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
          950: '#082f49',
        },
        alert: {
          50: '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        // Doctor (dark) and patient (light) dashboard themes
        doc: ['Poppins', 'system-ui', 'sans-serif'],
        pat: ['Urbanist', 'Poppins', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '20px',
        shell: '36px',
      },
      backgroundImage: {
        'doc-accent': 'linear-gradient(135deg, #2DE1E8 0%, #12B5C9 100%)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'pulse-soft': 'pulseSoft 2s infinite',
        'spin-slow': 'spin 3s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
      },
      boxShadow: {
        'medical': '0 4px 20px -2px rgba(14, 165, 233, 0.15), 0 2px 8px -2px rgba(14, 165, 233, 0.1)',
        'medical-lg': '0 10px 40px -4px rgba(14, 165, 233, 0.2), 0 4px 16px -4px rgba(14, 165, 233, 0.1)',
        'card': '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)',
        'card-hover': '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 4px 10px -2px rgba(0, 0, 0, 0.05)',
        // 'card' is already used by every existing card/button, so the new soft shadow is 'soft'
        'soft': '0 8px 30px rgba(17, 24, 39, 0.06)',
        'glow': '0 0 24px rgba(34, 211, 238, 0.55)',
      },
    },
  },
  plugins: [],
}