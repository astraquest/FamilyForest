export interface GrowthStage {
  stage: 1 | 2 | 3 | 4 | 5 | 6;
  label: "Seed" | "Sprout" | "Seedling" | "Young Tree" | "Mature Tree" | "Ancient Tree";
  minStories: number;
  maxStories: number;
}

export const GROWTH_STAGES: readonly GrowthStage[] = [
  { stage: 1, label: "Seed", minStories: 0, maxStories: 0 },
  { stage: 2, label: "Sprout", minStories: 1, maxStories: 5 },
  { stage: 3, label: "Seedling", minStories: 6, maxStories: 15 },
  { stage: 4, label: "Young Tree", minStories: 16, maxStories: 35 },
  { stage: 5, label: "Mature Tree", minStories: 36, maxStories: 70 },
  { stage: 6, label: "Ancient Tree", minStories: 71, maxStories: Number.POSITIVE_INFINITY },
] as const;

export function getGrowthStage(completeStoryCount: number): GrowthStage {
  const safe = Math.max(0, Math.floor(completeStoryCount));
  return (
    GROWTH_STAGES.find((entry) => safe >= entry.minStories && safe <= entry.maxStories) ??
    GROWTH_STAGES[GROWTH_STAGES.length - 1]
  );
}
