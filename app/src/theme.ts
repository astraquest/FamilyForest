export const C = {
  teal: "#2A9D8F",
  tealDark: "#1E7A6E",
  tealLight: "#3DBFB0",
  sand: "#E9C46A",
  orange: "#F4A261",
  coral: "#E76F51",
  coralDark: "#C45835",
  bgDeep: "#1A3040",
  bgMid: "#1E3D50",
  bgPanel: "#253F52",
  bgSurface: "#2D4F64",
  cream: "#FDF6E3",
  creamMuted: "#C8B89A",
  muted: "#5A8090",
  mutedLight: "#7AAABB",
  white: "#FFFFFF",
  charcoal: "#264653",
};

export const FONTS = {
  display: "serif",
  body: "serif",
  ui: "sans-serif-medium",
};

export const archiveCategories = [
  "All",
  "Childhood",
  "Career",
  "Faith",
  "Community",
  "Hobbies",
  "Legacy",
  "Family",
  "Wisdom",
] as const;

export const questionCards = [
  { tag: "Childhood", title: "Childhood & Roots", icon: "🌿", color: C.teal },
  { tag: "Career", title: "Career & Purpose", icon: "💼", color: C.orange },
  { tag: "Faith", title: "Faith & Values", icon: "🙏", color: C.sand },
  { tag: "Family", title: "Your Own Story", icon: "✏️", color: C.mutedLight },
] as const;

export const speciesOptions = [
  "baobab",
  "acacia",
  "jacaranda",
  "mugumo",
  "sausage_tree",
  "flame_tree",
  "yellowwood",
  "marula",
  "olive",
  "sycamore_fig",
  "fever_tree",
  "podocarpus",
  "oak",
  "willow",
  "maple",
  "cedar",
  "pine",
  "cherry_blossom",
] as const;

export const treeStages = [
  { label: "Seed", maxStories: 0 },
  { label: "Sprout", maxStories: 5 },
  { label: "Seedling", maxStories: 15 },
  { label: "Young Tree", maxStories: 35 },
  { label: "Mature Tree", maxStories: 70 },
  { label: "Ancient Tree", maxStories: Infinity },
] as const;

export function getTreeStage(storyCount: number) {
  return treeStages.find((stage) => storyCount <= stage.maxStories) ?? treeStages[treeStages.length - 1];
}
