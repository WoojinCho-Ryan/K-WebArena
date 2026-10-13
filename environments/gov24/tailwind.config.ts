import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        gov: {
          DEFAULT: '#0B50D0',
          dark: '#0A3F8C',
          light: '#1A6FE8',
          bg: '#F4F7FC',
          line: '#E0E0E0',
          ink: '#222222',
          subtle: '#6B7280',
          danger: '#D9252A',
          warn: '#E68A00',
        },
      },
      fontFamily: {
        sans: [
          'Pretendard',
          '-apple-system',
          'BlinkMacSystemFont',
          'system-ui',
          'Noto Sans KR',
          'Malgun Gothic',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
}

export default config
