import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        karrot: {
          DEFAULT: '#FF6F0F',
          dark: '#E55D00',
          light: '#FF8C3A',
          bg: '#FFF5EE',
        },
      },
    },
  },
  plugins: [],
}

export default config
