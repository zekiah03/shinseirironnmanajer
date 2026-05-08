import type { Config } from "tailwindcss";

export default {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0b0d12",
        surface: "#13161d",
        border: "#242833",
        accent: "#7c5cff",
        accent2: "#22d3ee",
        muted: "#8a8f9c",
      },
    },
  },
  plugins: [],
} satisfies Config;
