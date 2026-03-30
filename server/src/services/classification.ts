import type { ArchiveCategory, TreePart } from "@family-forest/contracts";
import { normalizeWords } from "../lib/utils.js";
import { generateText } from "./ai.js";

const categoryToTreePart: Record<ArchiveCategory, TreePart> = {
  Childhood: "roots",
  Career: "trunk",
  Faith: "crown",
  Community: "bark",
  Hobbies: "leaves",
  Legacy: "fruits",
  Family: "branches",
  Wisdom: "crown",
};

const keywordRules: Array<{ category: ArchiveCategory; keywords: string[] }> = [
  { category: "Childhood", keywords: ["childhood", "school", "village", "mother", "father", "young"] },
  { category: "Career", keywords: ["career", "work", "office", "business", "teacher", "farmer", "job"] },
  { category: "Faith", keywords: ["faith", "church", "pray", "god", "mosque", "belief"] },
  { category: "Community", keywords: ["community", "neighbour", "village", "choir", "group", "service"] },
  { category: "Hobbies", keywords: ["music", "travel", "garden", "football", "dance", "friends"] },
  { category: "Legacy", keywords: ["legacy", "impact", "children", "business", "mentored", "founded"] },
  { category: "Family", keywords: ["family", "wife", "husband", "children", "grandchildren", "home"] },
  { category: "Wisdom", keywords: ["wisdom", "advice", "lesson", "values", "guidance", "remember"] },
];

const tagToCategory: Record<string, ArchiveCategory> = {
  Childhood: "Childhood",
  Career: "Career",
  Faith: "Faith",
  Family: "Family",
};

function classifyStoryFallback(input: { text: string; questionTag?: string | null }) {
  const words = normalizeWords(input.text);

  if (input.questionTag && tagToCategory[input.questionTag]) {
    const archiveCategory = tagToCategory[input.questionTag];
    return {
      archiveCategory,
      treePart: categoryToTreePart[archiveCategory],
    };
  }

  const scores = new Map<ArchiveCategory, number>();

  for (const rule of keywordRules) {
    const score = rule.keywords.reduce((total, keyword) => total + Number(words.includes(keyword)), 0);
    scores.set(rule.category, score);
  }

  const ranked = [...scores.entries()].sort((left, right) => right[1] - left[1]);
  const archiveCategory = ranked[0]?.[1] ? ranked[0][0] : "Legacy";

  return {
    archiveCategory,
    treePart: categoryToTreePart[archiveCategory],
  };
}

export async function classifyStory(input: { text: string; questionTag?: string | null }) {
  const fallback = classifyStoryFallback(input);
  const json = await generateText({
    system: "Classify the story into one Family Forest archive category and tree part. Return compact JSON only.",
    prompt: `Story: ${input.text.slice(0, 1200)}\nQuestion tag: ${input.questionTag ?? "none"}\nReturn JSON with archiveCategory and treePart.`,
    maxTokens: 80,
    model: "gpt-4.1-nano",
    fallback: JSON.stringify(fallback),
  });

  try {
    const parsed = JSON.parse(json);
    if (parsed.archiveCategory && parsed.treePart) {
      return {
        archiveCategory: parsed.archiveCategory as ArchiveCategory,
        treePart: parsed.treePart as TreePart,
      };
    }
  } catch {}

  return fallback;
}
