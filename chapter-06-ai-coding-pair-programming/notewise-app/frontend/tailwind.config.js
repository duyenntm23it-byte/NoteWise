/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        label: ['"Inter Variable"', '"Be Vietnam Pro"', 'sans-serif'],
      },
      colors: {
        ink: "#131d2b",
        paper: "#f5f6fb",
        brand: "#1e1b4b",
        accent: "#4f46e5",
        line: "#e7e9f2",
      },
    },
  },
  plugins: [],
};
