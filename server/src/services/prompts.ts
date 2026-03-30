import type { ArchiveCategory } from "@family-forest/contracts";
import { generateText } from "./ai.js";
import { db } from "../db/index.js";

const promptBank: Record<ArchiveCategory, string[]> = {
  Childhood: [
    "What smell or sound takes you straight back to childhood?",
    "Tell me about a place from childhood that still lives in your body.",
  ],
  Career: [
    "What kind of work made you feel most alive and useful?",
    "Tell me about a day at work that changed how you saw yourself.",
  ],
  Faith: [
    "What belief carried you through your hardest season?",
    "Tell me about a moment when faith became real to you.",
  ],
  Community: [
    "Who in your community shaped you, and how?",
    "Tell me about a time your neighbours carried you through something hard.",
  ],
  Hobbies: [
    "What simple joy always brought you back to yourself?",
    "Tell me about the hobby that made you forget time.",
  ],
  Legacy: [
    "What do you hope your family remembers most clearly about you?",
    "Tell me about something you built that still outlives the moment.",
  ],
  Family: [
    "What family moment would you replay forever if you could?",
    "Tell me about the first time you felt the weight and joy of caring for family.",
  ],
  Wisdom: [
    "What lesson took you the longest to learn, but never left you?",
    "What advice do you wish someone had written down in your own words?",
  ],
};

export function pickPrompt(category: ArchiveCategory, seed = 0) {
  const prompts = promptBank[category];
  return prompts[seed % prompts.length];
}

export function leastCoveredCategory(counts: Partial<Record<ArchiveCategory, number>>) {
  const categories = Object.keys(promptBank) as ArchiveCategory[];
  return categories.sort((left, right) => (counts[left] ?? 0) - (counts[right] ?? 0))[0];
}

export async function generatePrompt(category: ArchiveCategory, subjectName: string) {
  const dbFallback = await db.query(
    `SELECT question_text
     FROM prompt_bank
     WHERE archive_category = $1
     ORDER BY RANDOM()
     LIMIT 1`,
    [category],
  );
  const fallback = dbFallback.rows[0]?.question_text ?? pickPrompt(category);
  return generateText({
    system: "You write warm, concise oral-history prompts.",
    prompt: `Write one emotionally resonant memory question for ${subjectName}. Category: ${category}.`,
    maxTokens: 80,
    model: "gpt-4.1-nano",
    fallback,
  });
}
