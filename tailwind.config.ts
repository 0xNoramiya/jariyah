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
        // A mushaf opens to the left: the next page arrives from the left, the one before from the right.
        "turn-next": {
          from: { opacity: "0", transform: "translateX(-16px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        "turn-prev": {
          from: { opacity: "0", transform: "translateX(16px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        // A placeholder waiting for its page.
        breathe: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.45" },
        },
        // A hanging lantern in still air: it barely moves.
        sway: {
          "0%, 100%": { transform: "rotate(-1.3deg)" },
          "50%": { transform: "rotate(1.3deg)" },
        },
        // An ornament coming to rest: used once, for a finished khatam or a dua made.
        settle: {
          from: { opacity: "0", transform: "scale(0.94) rotate(-12deg)" },
          to: { opacity: "1", transform: "scale(1) rotate(0deg)" },
        },
      },
      animation: {
        rise: "rise 360ms cubic-bezier(0.2, 0.7, 0.2, 1) both",
        sheet: "sheet 280ms cubic-bezier(0.32, 0.72, 0, 1) both",
        fade: "fade 240ms ease-out both",
        "turn-next": "turn-next 260ms cubic-bezier(0.22, 0.8, 0.2, 1) both",
        "turn-prev": "turn-prev 260ms cubic-bezier(0.22, 0.8, 0.2, 1) both",
        breathe: "breathe 1800ms ease-in-out infinite",
        sway: "sway 9s ease-in-out infinite",
        settle: "settle 900ms cubic-bezier(0.22, 0.8, 0.2, 1) both",
      },
    },
  },
  plugins: [],
};

export default config;
