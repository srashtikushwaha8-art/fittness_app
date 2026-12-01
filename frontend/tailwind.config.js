/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          main: "#0B0E14",
          card: "rgba(22, 27, 38, 0.75)",
          inset: "#0F131C",
          surface: "#141923",
        },
        accent: {
          primary: "#10B981",
          glow: "rgba(16, 185, 129, 0.25)",
          cyan: "#06B6D4",
        },
        week: {
          1: "#6366F1",
          2: "#EC4899",
          3: "#F59E0B",
          4: "#10B981",
        },
      },
      boxShadow: {
        "inset-soft": "inset 0 2px 4px rgba(0,0,0,0.6), inset 0 -1px 1px rgba(255,255,255,0.04), 0 1px 2px rgba(255,255,255,0.02)",
        "raised-soft": "0 14px 34px -4px rgba(0,0,0,0.6), 0 4px 12px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.08)",
        "glow-accent": "0 0 24px rgba(16, 185, 129, 0.35)",
        "glow-cyan": "0 0 24px rgba(6, 182, 212, 0.35)",
      },
      fontFamily: {
        sans: ["Outfit", "Plus Jakarta Sans", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

