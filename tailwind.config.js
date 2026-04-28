/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#2A6F97",   // azul clínico principal
          bright: "#3FA7D6",    // celeste más amigable (acciones)
          hover: "#1F5C7A",     // hover más profundo
        },
        system: {
          success: "#34D399",   // verde suave (no agresivo)
          error: "#EF4444",     // rojo claro (menos alarmante)
          warning: "#FBBF24",   // amarillo clínico
        },
        dark: {
          main: "#F8FAFC",      // fondo general CLARO (clave en salud)
          card: "#FFFFFF",      // tarjetas limpias
          hover: "#F1F5F9",     // hover suave
          border: "#E2E8F0",    // bordes sutiles
        },
        content: {
          main: "#1E293B",      // texto principal (gris oscuro)
          muted: "#64748B",     // texto secundario
          heading: "#0F172A",   // títulos más marcados
        },
      },
      boxShadow: {
        "sm-custom": "0 2px 6px rgba(0, 0, 0, 0.05)",
        "md-custom": "0 8px 20px rgba(0, 0, 0, 0.08)",
        glow: "0 0 12px rgba(63, 167, 214, 0.25)", // glow clínico suave
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      transitionTimingFunction: {
        "custom-ease": "cubic-bezier(0.4, 0, 0.2, 1)",
      },
      keyframes: {
        fadeInUp: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in-up": "fadeInUp 0.35s ease-out",
      },
    },
  },
  plugins: [],
};