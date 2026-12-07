export const BRAND = {
  name: "KP WELLORA",
  nameParts: ["KP ", "WELLORA"],
  tagline: "Your fitness journey starts here.",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@yourdomain.com",

  colors: {
    // Primary brand green
    wellness: "#86bb27",
    wellnessDark: "#6a941e",
    wellnessLight: "#e8f5d0",
    wellnessLighter: "#f3fbe8",

    // Neutrals
    ink: "#1a1a1a",
    inkMuted: "#525252",
    surface: "#ffffff",
    surfaceMuted: "#f5f5f5",
    border: "#e5e5e5",

    // Semantic aliases for easy migration
    primary: "#86bb27",
    primaryHover: "#6a941e",
    primaryLight: "#e8f5d0",
    background: "#ffffff",
    backgroundAlt: "#f5f5f5",
    text: "#1a1a1a",
    textMuted: "#525252",
    divider: "#e5e5e5",
  },
};
