import type { Config } from 'tailwindcss'

/** Minimal config so shadcn CLI preflight finds Tailwind; v4 also uses Vite plugin + CSS. */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
} satisfies Config
