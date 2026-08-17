/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.jsx"],
  theme: {
    extend: {
      colors: {
        teal: "#6fe3e5",
        "nav-bg": "rgba(22, 39, 62, 0.96)",
        "glass-bg": "rgba(116, 156, 194, 0.32)",
        "glass-border": "rgba(255, 255, 255, 0.65)",
        panel: "rgba(31, 59, 94, 0.48)",
        "panel-dark": "rgba(18, 38, 65, 0.62)",
        "input-bg": "rgba(38, 61, 88, 0.65)",
        "text-muted": "rgba(255, 255, 255, 0.78)",
        "danger-border": "#ff8b80",
        "danger-bg": "rgba(253, 236, 234, 0.15)",
        "danger-text": "#ffb3ab",
        "warn-bg": "rgba(255, 192, 95, 0.3)",
        "warn-text": "#ffe0ab",
        "good-bg": "rgba(70, 200, 140, 0.3)",
        "good-text": "#b8f2d6",
        "info-bg": "rgba(79, 127, 237, 0.35)",
        "info-text": "#cfe0ff",
      },
      backgroundImage: {
        primary: "linear-gradient(#14347e, #5b86ff)",
      },
      fontFamily: {
        heading: ["Bacasime Antique", "serif"],
        body: ["Lustria", "serif"],
      },
      borderRadius: {
        sm: "8px",
        md: "10px",
        lg: "16px",
      },
      boxShadow: {
        focus: "0 0 0 3px rgba(111, 227, 229, 0.25)",
      },
    },
  },
  plugins: [],
};
