/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F6F2',
        ink: '#171717',
        muted: '#777777',
        violet: {
          brand: '#6755E8',
          soft: '#E8E2FF',
        },
        lime: {
          brand: '#D7FF75',
        },
        line: '#E4E4DE',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Manrope', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        brutal: '3px 3px 0px #171717',
        'brutal-sm': '2px 2px 0px #171717',
        'brutal-violet': '3px 3px 0px #6755E8',
      },
    },
  },
  plugins: [],
}
