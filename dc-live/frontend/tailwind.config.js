/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#050814',
          900: '#090E23',
          800: '#111836',
          700: '#1B254B',
          600: '#273469',
        },
        brand: {
          purple: '#7C3AED',
          violet: '#8B5CF6',
          blue: '#2563EB',
          electric: '#38BDF8',
          live: '#22C55E',
        },
      },
      animation: {
        'pulse-slow': 'pulse 2.2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};
