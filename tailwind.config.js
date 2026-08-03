/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        audiophile: {
          50: '#faf8f5',
          100: '#f5f0e8',
          200: '#e9e0d0',
          300: '#d6c7af',
          400: '#bfa685',
          500: '#a88560',
          600: '#966d4e',
          700: '#7d5740',
          800: '#684838',
          900: '#563d30',
          950: '#2f1f19',
        },
        waveform: {
          peak: '#22c55e',
          rms: '#16a34a',
          background: '#1f2937',
        },
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};
