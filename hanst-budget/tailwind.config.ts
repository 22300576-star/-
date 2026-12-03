import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* 2027 HanST 표지: 밤하늘 남색 · 연분홍 · 분홍 구름 · 남보라 외곽선 */
        brand: { DEFAULT: '#1B2144', 50: '#FBF0F6', 100: '#F8E3ED', 600: '#1B2144', 700: '#12162F' },
        petal: { DEFAULT: '#E88EBB', 50: '#FDF3F8', 100: '#F8E3ED', 200: '#F4CDE0', 300: '#EFB0CF', 500: '#E88EBB', 600: '#D06A9E' },
        iris: { DEFAULT: '#2D317E', 100: '#E4E4F4', 500: '#2D317E' },
        night: '#1B2144',
        canvas: '#F8F4F9',
        line: '#E6DFEC',
        ink: { DEFAULT: '#1B2144', sub: '#5E5F82', mute: '#9895B0' },
        /* 회색 계열을 남색·분홍 쪽으로 살짝 물들인다 */
        slate: {
          50: '#F8F5FA', 100: '#F1ECF4', 200: '#E4DDEA', 300: '#CFC6D9', 400: '#9A93B0',
          500: '#6E6A8C', 600: '#545173', 700: '#3C3A5C', 800: '#2A2A4A', 900: '#1B2144',
        },
        save: '#2563EB',
        over: '#DC2626',
      },
      fontFamily: {
        sans: ['"Pretendard Variable"', 'Pretendard', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Jua', '"Pretendard Variable"', 'Pretendard', 'system-ui', 'sans-serif'],
      },
      boxShadow: { card: '0 1px 2px rgb(27 33 68 / .05), 0 4px 16px -8px rgb(27 33 68 / .08)' },
      keyframes: {
        shake: { '0%,100%': { transform: 'translateX(0)' }, '20%,60%': { transform: 'translateX(-6px)' }, '40%,80%': { transform: 'translateX(6px)' } },
      },
      animation: { shake: 'shake .35s ease-in-out' },
    },
  },
  plugins: [],
};
export default config;
