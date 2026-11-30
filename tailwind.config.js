/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#09090B',
        limebrand: '#DFF77B',
        bluebrand: '#3981A8',
        danger: '#EF4444',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Arabic"',
          '"IBM Plex Sans Arabic"',
          'system-ui',
          'sans-serif',
        ],
      },
      borderRadius: {
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      boxShadow: {
        glass: 'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 12px 32px rgba(0, 0, 0, 0.45)',
        'glass-sm': 'inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 6px 18px rgba(0, 0, 0, 0.32)',
        limeglow: '0 0 28px rgba(223, 247, 123, 0.22)',
        blueglow: '0 0 24px rgba(57, 129, 168, 0.24)',
      },
    },
  },
  plugins: [],
};
