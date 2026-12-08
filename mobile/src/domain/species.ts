import type { Species } from "./types";

export interface SpeciesInfo {
  id: Species;
  name: string;
  canopyColor: string;
  trunkColor: string;
  descriptor: string;
  silhouette:
    | "mugumo"
    | "baobab"
    | "mvule"
    | "nandi"
    | "umbrella"
    | "croton"
    | "olive"
    | "bamboo"
    | "coconut"
    | "moringa";
}

/**
 * PRD v2.0 §4.10 — Exact 12 African & heritage species with specified canopy & trunk colours.
 */
export const SPECIES_CATALOG: readonly SpeciesInfo[] = [
  {
    id: "mugumo",
    name: "Mugumo",
    canopyColor: "#2A9D8F",
    trunkColor: "#6B4C35",
    descriptor: "Sacred wide dome with hanging aerial roots",
    silhouette: "mugumo",
  },
  {
    id: "baobab",
    name: "Baobab",
    canopyColor: "#1E8A7A",
    trunkColor: "#7A553A",
    descriptor: "Enduring bottle trunk and clustered crown",
    silhouette: "baobab",
  },
  {
    id: "mvule",
    name: "Mvule",
    canopyColor: "#F4A261",
    trunkColor: "#6E4A2F",
    descriptor: "Tall, stately oval canopy of warm timber",
    silhouette: "mvule",
  },
  {
    id: "nandi",
    name: "Nandi Flame",
    canopyColor: "#E76F51",
    trunkColor: "#6B4530",
    descriptor: "Rounded crown crowned with bright red blossoms",
    silhouette: "nandi",
  },
  {
    id: "acacia",
    name: "Acacia",
    canopyColor: "#E9C46A",
    trunkColor: "#755138",
    descriptor: "Classic savannah umbrella wide with shade",
    silhouette: "umbrella",
  },
  {
    id: "croton",
    name: "Croton",
    canopyColor: "#3DBFB0",
    trunkColor: "#684C38",
    descriptor: "Bushy low clusters alive with shelter",
    silhouette: "croton",
  },
  {
    id: "olive",
    name: "African Olive",
    canopyColor: "#6E9A6F",
    trunkColor: "#6A5644",
    descriptor: "Gnarled highland trunk with silver-green clusters",
    silhouette: "olive",
  },
  {
    id: "fever",
    name: "Fever Tree",
    canopyColor: "#9BBF6B",
    trunkColor: "#C9C06A",
    descriptor: "Golden-bark umbrella glowing by the water",
    silhouette: "umbrella",
  },
  {
    id: "bamboo",
    name: "Bamboo",
    canopyColor: "#7FA650",
    trunkColor: "#8AA35A",
    descriptor: "Resilient rising stalks that bend without breaking",
    silhouette: "bamboo",
  },
  {
    id: "coconut",
    name: "Coconut Palm",
    canopyColor: "#C9A94B",
    trunkColor: "#826142",
    descriptor: "Curved coastal trunk crowned with sweeping fronds",
    silhouette: "coconut",
  },
  {
    id: "moringa",
    name: "Moringa",
    canopyColor: "#7FB069",
    trunkColor: "#785D43",
    descriptor: "Graceful drooping branches known for nourishment",
    silhouette: "moringa",
  },
  {
    id: "mgunga",
    name: "Mgunga",
    canopyColor: "#B8A058",
    trunkColor: "#70533A",
    descriptor: "Flat-topped woodland thorn umbrella",
    silhouette: "umbrella",
  },
] as const;

export function getSpeciesInfo(species: Species): SpeciesInfo {
  return SPECIES_CATALOG.find((item) => item.id === species) ?? SPECIES_CATALOG[1];
}
