module.exports = {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  corePlugins: {
    preflight: false
  },
  theme: {
    extend: {
      animation: {
        "page-enter": "page-enter 420ms ease-out both",
        "page-enter-fast": "page-enter 320ms ease-out both"
      },
      colors: {
        pharma: {
          50: "#eff8f6",
          100: "#d9eee9",
          600: "#0f766e",
          700: "#115e59"
        }
      },
      keyframes: {
        "page-enter": {
          from: {
            opacity: "0",
            transform: "translateY(14px)"
          },
          to: {
            opacity: "1",
            transform: "translateY(0)"
          }
        }
      }
    }
  },
  plugins: []
};
