/** @type {import('tailwindcss').Config} */
export default {
  content: ['./sidepanel.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#111113',
        surface: '#1B1B20',
        'surface-elevated': '#23232A',
        ink: '#F5F5F2',
        muted: '#A2A2AA',
        violet: {
          brand: '#7965F5',
        },
        lime: {
          brand: '#D7FF75',
        },
        line: '#33333B',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Manrope', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'brutal-dark': '2px 2px 0px #000000',
        'brutal-lime': '2px 2px 0px #D7FF75',
        'brutal-violet': '2px 2px 0px #7965F5',
      },
    },
  },
  plugins: [],
}
