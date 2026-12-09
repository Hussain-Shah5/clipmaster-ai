/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: { 400: "#a78bfa", 500: "#8b5cf6", 600: "#7c3aed" },
        surface: "#0f1115",
        panel: "#171a21",
        edge: "#262b36"
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }
    }
  },
  plugins: []
};
