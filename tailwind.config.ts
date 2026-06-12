import type { Config } from "tailwindcss";

// Palette + type scale verified during the grounding research. Colors evoke the
// tournament + its three host nations without using any FIFA marks.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#0A0E14",
        surface: "#121823",
        elevated: "#1E2733",
        pitch: {
          DEFAULT: "#2E7D32",
          bright: "#43B649",
        },
        gold: "#F0B323",
        loss: "#C8102E",
        usa: { navy: "#0A3161", red: "#B31942" },
        mex: { green: "#006847", red: "#CE1125" },
        can: { red: "#FF0000" },
        ink: "#F5F7FA",
        muted: "#8A94A6",
      },
      fontFamily: {
        display: ["var(--font-anton)", "Impact", "sans-serif"],
        head: ["var(--font-oswald)", "sans-serif"],
        body: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 0 0 rgba(255,255,255,0.03) inset, 0 8px 24px -12px rgba(0,0,0,0.6)",
        glow: "0 0 0 1px rgba(240,179,35,0.4), 0 0 24px -6px rgba(240,179,35,0.5)",
      },
      backgroundImage: {
        "pitch-stripes":
          "repeating-linear-gradient(90deg, rgba(255,255,255,0.015) 0px, rgba(255,255,255,0.015) 40px, transparent 40px, transparent 80px)",
      },
    },
  },
  plugins: [],
};

export default config;
