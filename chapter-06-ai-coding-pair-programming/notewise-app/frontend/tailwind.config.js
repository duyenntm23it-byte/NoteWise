/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        label: ['"Inter Variable"', '"Be Vietnam Pro"', 'sans-serif'],
      },
      colors: {
        ink: "var(--notewise-ink)",
        paper: "var(--notewise-paper)",
        brand: "var(--notewise-brand)",
        accent: "var(--notewise-accent)",
        line: "var(--notewise-line)",
      },
    },
  },
  plugins: [],
};
