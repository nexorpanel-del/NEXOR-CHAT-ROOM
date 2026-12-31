/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        nexor: { bg: '#080812', panel: '#111122', line: '#292947', purple: '#845BFF', blue: '#3D9BFF' }
      },
      boxShadow: {
        neon: '0 0 32px rgba(132, 91, 255, .22)'
      }
    }
  },
  plugins: []
};