export default {
  theme: {
    extend: {
      colors: {
        page: "#FFF7E6",
        card: "#FFFFFF",
        ink: "#14202B",
        muted: "#5B6670",
        hairline: "#E6DCC6",
        primary: "#0B5D5E",
        "primary-soft": "#E5F1EF",
        peach: "#FFC20E",
        "peach-soft": "#FFF0B4",
        sage: "#E8F5EB",
        lavender: "#E5F1EF",
        sky: "#EAF2FC",
        apricot: "#FFF0D9",
        sand: "#FFF7E6",
      },
      borderRadius: { card: "16px", control: "8px", pill: "999px" },
      boxShadow: {
        float: "0 3px 0 rgba(20,32,43,.1),0 12px 28px rgba(20,32,43,.12)",
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Tamil", "sans-serif"],
        heading: ["Barlow Condensed", "Noto Sans Tamil", "sans-serif"],
      },
      fontSize: {
        hero: ["48px", { lineHeight: "1.2" }],
        title: ["32px", { lineHeight: "1.3" }],
        body: ["14px", { lineHeight: "1.55" }],
      },
      spacing: { board: "32px" },
    },
  },
}
