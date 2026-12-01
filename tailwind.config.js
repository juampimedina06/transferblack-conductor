/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        obsidian: "#0A090C",
        "obsidian-card": "#16141C",
        "obsidian-glass": "rgba(15, 16, 22, 0.88)",
        gold: "#DFBE6A",
        "gold-bright": "#E8CA7A",
        "gold-light": "#F3E5AB",
        "gold-muted": "rgba(223, 190, 106, 0.15)",
        platinum: "#F1F2F6",
        ash: "#9CA1B5",
        "ash-muted": "#71717A",
        charcoal: "#2E2B38",
        surface: "#16141C",
        field: "#211E29",
        danger: "#F87171",
        "danger-surface": "#2B1219",
        success: "#34D399",
        "success-surface": "#0F2922",
        warning: "#F59E0B",
        "warning-surface": "#2E210D",
        "glass-border": "rgba(255, 255, 255, 0.12)",
        "glass-specular": "rgba(255, 255, 255, 0.28)",
      },
      fontFamily: {
        sans: ["Montserrat_400Regular"],
        montserrat: ["Montserrat_400Regular"],
        "montserrat-medium": ["Montserrat_500Medium"],
        "montserrat-semibold": ["Montserrat_600SemiBold"],
        "montserrat-bold": ["Montserrat_700Bold"],
        display: ["Syne_700Bold"],
      },
    },
  },
  plugins: [],
}


