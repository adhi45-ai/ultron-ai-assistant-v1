import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: "#030305",
          900: "#07070b",
          850: "#0c0c12",
          800: "#111119",
          700: "#191924",
          600: "#242433",
        },
        crimson: {
          950: "#2a050a",
          900: "#4c0913",
          800: "#7a0e1d",
          700: "#a81427",
          600: "#d61a30",
          500: "#ff1f38",
          400: "#ff4d61",
          300: "#ff808f",
        },
      },
      fontFamily: {
        display: ["var(--font-orbitron)", "sans-serif"],
        sans: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
      boxShadow: {
        "crimson-sm": "0 0 12px rgba(255, 31, 56, 0.25)",
        "crimson-md": "0 0 28px rgba(255, 31, 56, 0.32)",
        "crimson-lg": "0 0 56px rgba(255, 31, 56, 0.35), 0 0 110px rgba(214, 26, 48, 0.18)",
        "panel-dark": "0 12px 40px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.04)",
      },
      animation: {
        "spin-slow": "spin 24s linear infinite",
        "spin-reverse-slow": "spin-reverse 18s linear infinite",
        "spin-fast": "spin 3.2s linear infinite",
        "spin-reverse-fast": "spin-reverse 2.4s linear infinite",
        "pulse-core": "pulse-core 3.6s ease-in-out infinite",
        "pulse-fast": "pulse-core 0.9s ease-in-out infinite",
        "scan-line": "scan-line 6s linear infinite",
        "fade-up": "fade-up 0.32s cubic-bezier(0.16, 1, 0.3, 1) forwards",
      },
      keyframes: {
        "spin-reverse": {
          from: { transform: "rotate(360deg)" },
          to: { transform: "rotate(0deg)" },
        },
        "pulse-core": {
          "0%, 100%": { transform: "scale(1)", opacity: "0.88" },
          "50%": { transform: "scale(1.06)", opacity: "1" },
        },
        "scan-line": {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100vh)" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
