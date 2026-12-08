export const color = {
  teal: "#2A9D8F",
  tealDark: "#1E7A6E",
  tealLight: "#3DBFB0",
  sand: "#E9C46A",
  orange: "#F4A261",
  coral: "#E76F51",
  bg: "#1A3040",
  mid: "#1E3D50",
  panel: "#253F52",
  surface: "#2D4F64",
  cream: "#FDF6E3",
  muted: "#5A8090",
  mutedLight: "#7AAABB",
  white: "#FFFFFF",
  dryLeaf: "#B3A25E",
  tabBg: "#173040",
  sheetBg: "rgba(22, 42, 58, 0.92)",
  sheetBorder: "rgba(61, 191, 176, 0.18)",
  selectedFill: "rgba(42, 157, 143, 0.19)",
  ghostFill: "rgba(233, 196, 106, 0.13)",
  ghostBorder: "rgba(233, 196, 106, 0.4)",
} as const;

export const font = {
  display: "PlayfairDisplay_700Bold",
  displaySemi: "PlayfairDisplay_600SemiBold",
  story: "CrimsonPro_400Regular_Italic",
  storySemi: "CrimsonPro_600SemiBold_Italic",
  ui: "DMSans_400Regular",
  uiMedium: "DMSans_500Medium",
  uiSemi: "DMSans_600SemiBold",
  uiBold: "DMSans_700Bold",
} as const;

export const FEATURE_FLAGS = {
  /** PRD v2.0 §11 & §12: Browse hidden until public-figure legal sign-off */
  publicFiguresEnabled: false,
  /** PRD v2.0 §8 & §10: Payment gating skipped until store billing decision */
  paymentsGatingEnabled: false,
} as const;
