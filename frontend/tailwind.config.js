/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: [
          "'Bricolage Grotesque'",
          "Figtree",
          "Inter",
          "system-ui",
          "sans-serif",
        ],
        sans: [
          "Figtree",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      colors: {
        canvas: "#F6F8F7",
        sidebar: "#FAFBFB",
        ink: "#132226",
        muted: "#5B6E72",
        sage: "#CADFD7",
        pulse: "#3FD0A5",
        calm: {
          50: "#EEF5F4",
          100: "#D5E8E6",
          200: "#CADFD7",
          600: "#5B6E72",
          700: "#17636B",
        },
        brand: {
          50: "#EEF5F4",
          100: "#D5E8E6",
          200: "#CADFD7",
          600: "#17636B",
          700: "#124E57",
          800: "#0D3C43",
          900: "#092B31",
        },
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(13, 60, 67, 0.04)",
        control: "0 1px 2px 0 rgba(13, 60, 67, 0.06)",
        calm: "0 12px 30px -14px rgba(13, 60, 67, 0.16)",
        board: "0 20px 50px -28px rgba(13, 60, 67, 0.45)",
      },
    },
  },
  plugins: [],
};
