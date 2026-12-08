import { getGrowthStage } from "./stage";
import type { BadgeId, CelebrationEvent, Member, Story, StreakState } from "./types";

export interface BadgeDefinition {
  id: BadgeId;
  name: string;
  requirement: string;
}

export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  { id: "first_seed", name: "First Seed", requirement: "Preserve your first complete story" },
  { id: "faithful_waterer", name: "Faithful Waterer", requirement: "Reach a 7-day watering streak" },
  { id: "river_flow", name: "River Flow", requirement: "Reach a 30-day watering streak" },
  { id: "the_storyteller", name: "The Storyteller", requirement: "Preserve 10 complete stories" },
  { id: "elders_voice", name: "Elder's Voice", requirement: "Preserve 50 complete stories" },
  { id: "forest_builder", name: "Forest Builder", requirement: "Invite 3 or more family members" },
  { id: "voice_keeper", name: "Voice Keeper", requirement: "Record 5 voice stories" },
  { id: "memory_keeper", name: "Memory Keeper", requirement: "Preserve 10 stories with photos" },
] as const;

export function evaluateBadges(params: {
  stories: Story[];
  streak: StreakState;
  members: Member[];
  existingBadges: BadgeId[];
}): { allBadges: BadgeId[]; newlyEarned: BadgeId[] } {
  const completeStories = params.stories.filter((s) => s.status === "complete");
  const voiceCount = completeStories.filter((s) => s.content_type === "voice").length;
  const photoCount = completeStories.filter((s) => Boolean(s.photo_url)).length;
  const invitedCount = params.members.filter((m) => m.role !== "owner").length;

  const earned = new Set<BadgeId>(params.existingBadges);
  const newlyEarned: BadgeId[] = [];

  const grant = (id: BadgeId, condition: boolean) => {
    if (condition && !earned.has(id)) {
      earned.add(id);
      newlyEarned.push(id);
    }
  };

  grant("first_seed", completeStories.length >= 1);
  grant("faithful_waterer", params.streak.current >= 7 || params.streak.longest >= 7);
  grant("river_flow", params.streak.current >= 30 || params.streak.longest >= 30);
  grant("the_storyteller", completeStories.length >= 10);
  grant("elders_voice", completeStories.length >= 50);
  grant("forest_builder", invitedCount >= 3);
  grant("voice_keeper", voiceCount >= 5);
  grant("memory_keeper", photoCount >= 10);

  return {
    allBadges: [...earned],
    newlyEarned,
  };
}

export function buildCelebrations(params: {
  previousStoryCount: number;
  nextStoryCount: number;
  newlyEarnedBadges: BadgeId[];
}): CelebrationEvent[] {
  const events: CelebrationEvent[] = [];

  for (const badgeId of params.newlyEarnedBadges) {
    const def = BADGE_DEFINITIONS.find((b) => b.id === badgeId);
    if (def) {
      events.push({
        id: `badge-${badgeId}`,
        kind: "badge",
        title: `Badge Unlocked: ${def.name}`,
        subtitle: def.requirement,
      });
    }
  }

  const prevStage = getGrowthStage(params.previousStoryCount);
  const nextStage = getGrowthStage(params.nextStoryCount);
  if (nextStage.stage > prevStage.stage) {
    events.push({
      id: `stage-${nextStage.stage}`,
      kind: "stage",
      title: `Tree reached ${nextStage.label}!`,
      subtitle: `Your stories lifted the tree into Stage ${nextStage.stage}.`,
    });
  }

  if (params.previousStoryCount < 25 && params.nextStoryCount >= 25) {
    events.push({
      id: "milestone-25",
      kind: "milestone",
      title: "25 Stories Preserved",
      subtitle: "A quarter-century of living memory now anchors this tree.",
    });
  }

  if (params.previousStoryCount < 100 && params.nextStoryCount >= 100) {
    events.push({
      id: "milestone-100",
      kind: "milestone",
      title: "100 Stories Preserved",
      subtitle: "An extraordinary legacy archive for generations to come.",
    });
  }

  return events;
}
