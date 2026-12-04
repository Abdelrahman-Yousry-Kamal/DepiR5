/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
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
        calm: {
          50: "#F3F8F6",
          100: "#E4EFEA",
          200: "#CADFD7",
          600: "#3E6B62",
          700: "#2C544D",
        },
        brand: {
          50: "#EEF5F4",
          100: "#D5E8E6",
          200: "#AED3CF",
          600: "#17636B",
          700: "#124E57",
          800: "#0D3C43",
          900: "#092B31",
        },
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(16, 24, 40, 0.04)",
        control: "0 1px 2px 0 rgba(16, 24, 40, 0.05)",
        calm: "0 10px 30px -12px rgba(18, 78, 87, 0.12)",
      },
    },
  },
  plugins: [],
};
