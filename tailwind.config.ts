import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#07080D",
        panel: "#0D1019",
        line: "#1C2233",
        electric: "#6D5BFF",
        violet: "#A78BFA",
        sky: "#38BDF8",
        amber: "#FBBF24",
        emerald: "#34D399",
        mist: "#A7B0C8",
      },
      fontFamily: {
        display: ["var(--font-display)", "Space Grotesk", "sans-serif"],
        sans: ["var(--font-sans)", "Inter", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 70px -18px rgba(109, 91, 255, 0.55)",
        card: "0 30px 80px -40px rgba(0, 0, 0, 0.95)",
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(110deg, #FFFFFF 5%, #C9C2FF 45%, #8B5CF6 78%, #38BDF8 100%)",
      },
    },
  },
  plugins: [],
};

export default config;
