/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        space: {
          950: '#050816',
          900: '#0b1126',
          800: '#131d3b',
          700: '#1d2b53',
        },
      },
      boxShadow: {
        neon: '0 0 20px rgba(56, 189, 248, 0.35)',
        gold: '0 0 18px rgba(250, 204, 21, 0.3)',
      },
    },
  },
  plugins: [],
};
