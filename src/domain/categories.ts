import type { Category, TreePart } from "./types";

/**
 * PRD v2.0 §4.2 — Strict one-to-one mapping so every category is tappable on the tree.
 */
export const CATEGORY_TO_TREE_PART: Record<Category, TreePart> = {
  Childhood: "roots",
  Career: "trunk",
  Faith: "bark",
  Family: "branches",
  Hobbies: "leaves",
  Community: "flowers",
  Legacy: "fruit",
  Wisdom: "crown",
};

export const TREE_PART_TO_CATEGORY: Record<TreePart, Category> = {
  roots: "Childhood",
  trunk: "Career",
  bark: "Faith",
  branches: "Family",
  leaves: "Hobbies",
  flowers: "Community",
  fruit: "Legacy",
  crown: "Wisdom",
};

export const TREE_PART_LABELS: Record<TreePart, string> = {
  roots: "Roots · Childhood",
  trunk: "Trunk · Career",
  bark: "Bark · Faith",
  branches: "Branches · Family",
  leaves: "Leaves · Hobbies",
  flowers: "Flowers · Community",
  fruit: "Fruit · Legacy",
  crown: "Crown · Wisdom",
};

export interface CaptureCard {
  id: string;
  tag: Category | null;
  title: string;
  prompt: string;
}

export const FIXED_CAPTURE_CARDS: readonly CaptureCard[] = [
  {
    id: "card-childhood",
    tag: "Childhood",
    title: "Childhood & Roots",
    prompt: "What early home, road, or childhood memory still feels vivid today?",
  },
  {
    id: "card-career",
    tag: "Career",
    title: "Career & Purpose",
    prompt: "What work gave them quiet pride or shaped how they served others?",
  },
  {
    id: "card-faith",
    tag: "Faith",
    title: "Faith & Values",
    prompt: "What deep belief or conviction carried them through hard seasons?",
  },
  {
    id: "card-own",
    tag: null,
    title: "Your Own Story",
    prompt: "Share any memory in your own words — we place it on the right branch automatically.",
  },
] as const;

export function normalizeWords(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2);
}

const KEYWORD_RULES: Array<{ category: Category; keywords: string[] }> = [
  { category: "Childhood", keywords: ["childhood", "school", "village", "young", "born", "grew", "home", "compound", "barefoot", "boyhood", "girlhood"] },
  { category: "Career", keywords: ["career", "work", "office", "business", "teacher", "farmer", "job", "salary", "shop", "built", "trade", "profession"] },
  { category: "Faith", keywords: ["faith", "church", "pray", "prayer", "god", "mosque", "belief", "worship", "hymn", "spiritual", "blessed"] },
  { category: "Community", keywords: ["community", "neighbour", "neighbours", "choir", "harambee", "service", "town", "clan", "elder", "helped"] },
  { category: "Hobbies", keywords: ["music", "travel", "garden", "gardening", "football", "dance", "song", "joy", "cook", "cooking", "walk", "reading"] },
  { category: "Legacy", keywords: ["legacy", "impact", "mentored", "founded", "grandchildren", "great", "remember", "future", "generations", "leave"] },
  { category: "Family", keywords: ["family", "wife", "husband", "children", "mother", "father", "sister", "brother", "cousin", "marriage", "meal", "dinner", "love"] },
  { category: "Wisdom", keywords: ["wisdom", "advice", "lesson", "values", "guidance", "character", "peace", "patience", "courage", "truth", "learned"] },
];

export function classifyStoryCategory(text: string, hint?: Category | null): Category {
  if (hint && hint in CATEGORY_TO_TREE_PART) {
    return hint;
  }

  const words = normalizeWords(text);
  let bestCategory: Category = "Legacy";
  let bestScore = 0;

  for (const rule of KEYWORD_RULES) {
    const score = rule.keywords.reduce(
      (total, keyword) => total + Number(words.includes(keyword)),
      0,
    );
    if (score > bestScore) {
      bestScore = score;
      bestCategory = rule.category;
    }
  }

  return bestCategory;
}
