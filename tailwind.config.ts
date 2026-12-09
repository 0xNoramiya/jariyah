import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "media",
  // Hover styles only where a pointer can hover, so they never stick after a tap.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        paper: "rgb(var(--paper) / <alpha-value>)",
        leaf: "rgb(var(--leaf) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        gold: "rgb(var(--gold) / <alpha-value>)",
        "gold-ink": "rgb(var(--gold-ink) / <alpha-value>)",
        sage: "rgb(var(--sage) / <alpha-value>)",
        rule: "rgb(var(--rule) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "var(--font-arabic-ui)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "var(--font-naskh)", "Georgia", "serif"],
        naskh: ["var(--font-naskh)", "serif"],
      },
      maxWidth: {
        page: "34rem",
      },
      keyframes: {
        rise: {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        sheet: {
          from: { transform: "translateY(100%)" },
          to: { transform: "translateY(0)" },
        },
        fade: {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
      animation: {
        rise: "rise 360ms cubic-bezier(0.2, 0.7, 0.2, 1) both",
        sheet: "sheet 280ms cubic-bezier(0.32, 0.72, 0, 1) both",
        fade: "fade 240ms ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
