import test from "node:test";
import assert from "node:assert/strict";
import { getGrowthStage } from "./stage";
import {
  CATEGORY_TO_TREE_PART,
  TREE_PART_TO_CATEGORY,
  classifyStoryCategory,
} from "./categories";
import { computeStreak, localDayKey } from "./streak";
import { buildDailyQuestion, DAILY_QUESTION_BANK } from "./dailyQuestion";
import { buildCelebrations, evaluateBadges } from "./badges";
import { SPECIES_CATALOG } from "./species";
import { normalizePhone, validatePhone } from "./phone";
import { CATEGORIES, type Story } from "./types";

function makeStory(overrides: Partial<Story> = {}): Story {
  return {
    id: "st-1",
    text: "A warm memory around the evening hearth.",
    category: "Family",
    status: "complete",
    version: 1,
    created_at: "2026-12-07T08:00:00.000Z",
    contributor_name: "Amina",
    contributor_id: "u-1",
    content_type: "text",
    ...overrides,
  };
}

test("§4.1 Growth stages map complete story counts across stages 1 to 6", () => {
  assert.equal(getGrowthStage(0).label, "Seed");
  assert.equal(getGrowthStage(1).label, "Sprout");
  assert.equal(getGrowthStage(5).label, "Sprout");
  assert.equal(getGrowthStage(6).label, "Seedling");
  assert.equal(getGrowthStage(15).label, "Seedling");
  assert.equal(getGrowthStage(16).label, "Young Tree");
  assert.equal(getGrowthStage(35).label, "Young Tree");
  assert.equal(getGrowthStage(36).label, "Mature Tree");
  assert.equal(getGrowthStage(70).label, "Mature Tree");
  assert.equal(getGrowthStage(71).label, "Ancient Tree");
});

test("§4.2 Categories map strictly 1-to-1 with tree parts", () => {
  assert.equal(Object.keys(CATEGORY_TO_TREE_PART).length, 8);
  for (const category of CATEGORIES) {
    const part = CATEGORY_TO_TREE_PART[category];
    assert.equal(TREE_PART_TO_CATEGORY[part], category);
  }
  assert.equal(CATEGORY_TO_TREE_PART.Faith, "bark");
  assert.equal(CATEGORY_TO_TREE_PART.Community, "flowers");
  assert.equal(classifyStoryCategory("My grandmother taught me faith and prayer at church."), "Faith");
});

test("§4.4 Streak respects tz_offset day boundaries, 1-day grace, 2-day dry, 3-day reset and 3-day restore", () => {
  // 22:30 UTC on Dec 6 is 01:30 Dec 7 in UTC+3 (East Africa Time)
  assert.equal(localDayKey("2026-12-06T22:30:00.000Z", 3), "2026-12-07");
  assert.equal(localDayKey("2026-12-06T22:30:00.000Z", 0), "2026-12-06");

  // Consecutive days watered today
  const healthy = computeStreak(
    ["2026-12-05T10:00:00Z", "2026-12-06T10:00:00Z", "2026-12-07T10:00:00Z"],
    new Date("2026-12-07T14:00:00Z"),
    3,
  );
  assert.equal(healthy.current, 3);
  assert.equal(healthy.watered_today, true);
  assert.equal(healthy.is_dry, false);

  // Missed 2 days -> dry leaves
  const dry = computeStreak(
    ["2026-12-04T10:00:00Z"],
    new Date("2026-12-07T14:00:00Z"),
    3,
  );
  assert.equal(dry.missed_days, 2);
  assert.equal(dry.is_dry, true);

  // Missed 3 days -> streak resets to 0
  const reset = computeStreak(
    ["2026-12-03T10:00:00Z"],
    new Date("2026-12-07T14:00:00Z"),
    3,
  );
  assert.equal(reset.current, 0);
  assert.equal(reset.is_dry, true);

  // Three consecutive waterings restore dry leaves
  const restored = computeStreak(
    [
      "2026-12-01T10:00:00Z",
      "2026-12-05T10:00:00Z",
      "2026-12-06T10:00:00Z",
      "2026-12-07T10:00:00Z",
    ],
    new Date("2026-12-07T14:00:00Z"),
    3,
  );
  assert.equal(restored.current, 3);
  assert.equal(restored.is_dry, false);
});

test("§4.5 Daily question chooses fewest-complete category in fixed tie-break order and substitutes {n}", () => {
  for (const category of CATEGORIES) {
    assert.ok(DAILY_QUESTION_BANK[category].length >= 5);
  }
  const q1 = buildDailyQuestion({
    subjectName: "Babu Kamau",
    stories: [makeStory({ category: "Childhood" })],
    usedPromptIds: [],
    answeredToday: false,
  });
  assert.equal(q1.category, "Career");
  assert.match(q1.text, /Babu Kamau/);

  const q2 = buildDailyQuestion({
    subjectName: "Babu Kamau",
    stories: [makeStory({ category: "Childhood" })],
    usedPromptIds: [q1.id],
    answeredToday: false,
  });
  assert.notEqual(q2.id, q1.id);
});

test("§4.6 Badges award once and celebrations fire on stage transitions", () => {
  const streak = computeStreak(["2026-12-07T10:00:00Z"], new Date("2026-12-07T12:00:00Z"), 3);
  const { allBadges, newlyEarned } = evaluateBadges({
    stories: [makeStory()],
    streak,
    members: [],
    existingBadges: [],
  });
  assert.deepEqual(newlyEarned, ["first_seed"]);
  assert.deepEqual(allBadges, ["first_seed"]);

  const repeat = evaluateBadges({
    stories: [makeStory()],
    streak,
    members: [],
    existingBadges: allBadges,
  });
  assert.deepEqual(repeat.newlyEarned, []);

  const celebrations = buildCelebrations({
    previousStoryCount: 0,
    nextStoryCount: 1,
    newlyEarnedBadges: ["first_seed"],
  });
  assert.equal(celebrations.length, 2); // badge + stage 1->2 Sprout
});

test("§4.10 & §6.1 12 species exist and Kenyan phone numbers normalize cleanly", () => {
  assert.equal(SPECIES_CATALOG.length, 12);
  assert.equal(normalizePhone("0712 345 678"), "+254712345678");
  assert.equal(validatePhone("0712345678"), null);
  assert.ok(validatePhone("12345") !== null);
});
