import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#003876', 50: '#EEF4FB', 100: '#D6E4F5', 600: '#003876', 700: '#002B5C' },
        canvas: '#F8FAFC',
        line: '#E2E8F0',
        ink: { DEFAULT: '#0F172A', sub: '#64748B', mute: '#94A3B8' },
        save: '#2563EB',
        over: '#DC2626',
      },
      fontFamily: {
        sans: ['"Pretendard Variable"', 'Pretendard', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: { card: '0 1px 2px rgb(15 23 42 / .04)' },
      keyframes: {
        shake: { '0%,100%': { transform: 'translateX(0)' }, '20%,60%': { transform: 'translateX(-6px)' }, '40%,80%': { transform: 'translateX(6px)' } },
      },
      animation: { shake: 'shake .35s ease-in-out' },
    },
  },
  plugins: [],
};
export default config;
