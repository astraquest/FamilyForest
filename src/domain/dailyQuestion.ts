import { CATEGORIES, type Category, type DailyQuestion, type Story } from "./types";

/**
 * PRD v2.0 §4.5 — ≥5 variants per category; `{n}` is replaced with tree.subject_name.
 */
export const DAILY_QUESTION_BANK: Record<Category, readonly string[]> = {
  Childhood: [
    "What do you remember most about the home where {n} grew up?",
    "What sound, smell, or meal takes you straight back to {n}'s earliest years?",
    "Who watched over {n} as a child and shaped how they treated others?",
    "What story from {n}'s school days still makes the family smile?",
    "Where did {n} love to wander or play when they were young?",
  ],
  Career: [
    "What did {n} believe their work truly meant, beyond earning a living?",
    "Tell the story of the first work {n} ever did and what it taught them.",
    "What obstacle in {n}'s working life revealed their quiet determination?",
    "Who learned a craft, habit, or standard of excellence from working beside {n}?",
    "What achievement from {n}'s working years deserves never to be forgotten?",
  ],
  Faith: [
    "What did {n} believe in deeply, even when life was hard?",
    "Which prayer, song, or quiet practice steadied {n} in uncertain seasons?",
    "When did you see {n}'s values shine brightest under pressure?",
    "What principle would {n} never compromise, no matter the cost?",
    "How did {n} speak about hope, gratitude, or grace?",
  ],
  Community: [
    "Who would say {n} changed their life, and why?",
    "How did {n} show up for neighbours before being asked?",
    "What gathering, cause, or community effort carried {n}'s fingerprints?",
    "How did people outside the family describe {n} when they walked into a room?",
    "What quiet act of generosity by {n} almost nobody knew about?",
  ],
  Hobbies: [
    "What did {n} do purely for joy?",
    "What music, pastime, or craft made {n} lose track of time?",
    "What small daily ritual brought {n} peace at the end of a long day?",
    "What place or journey sparked the biggest smile on {n}'s face?",
    "What laughter or playful habit of {n} do you still miss or imitate?",
  ],
  Legacy: [
    "If {n} could leave one sentence for great-grandchildren, what would it be?",
    "What habit or value of {n} lives on in the people they raised?",
    "What story about {n} must every future generation hear at least once?",
    "How did {n} leave people stronger than they found them?",
    "What single word best captures the shelter {n} built for others?",
  ],
  Family: [
    "How did {n} show love, not in words but in actions?",
    "What ordinary family meal or evening with {n} would you replay forever?",
    "What family tradition exists today because {n} insisted on keeping it alive?",
    "How did {n} comfort someone in the family who was hurting?",
    "What sacrifice did {n} make for the family without expecting applause?",
  ],
  Wisdom: [
    "What is the hardest lesson {n} ever learned?",
    "What piece of advice from {n} sounded simple then, but proved profound later?",
    "How did {n} handle disappointment or grief with dignity?",
    "What would {n} tell a young person standing at a crossroads today?",
    "What quiet truth did {n} return to again and again?",
  ],
};

/**
 * Picks the category with the fewest `complete` stories using the exact §4.5 tie-break order.
 */
export function selectLeastCoveredCategory(stories: Story[]): Category {
  const counts: Record<Category, number> = {
    Childhood: 0,
    Career: 0,
    Faith: 0,
    Community: 0,
    Hobbies: 0,
    Legacy: 0,
    Family: 0,
    Wisdom: 0,
  };

  for (const story of stories) {
    if (story.status === "complete" && story.category) {
      counts[story.category] += 1;
    }
  }

  let best: Category = CATEGORIES[0];
  let lowest = counts[best];

  for (const category of CATEGORIES) {
    if (counts[category] < lowest) {
      lowest = counts[category];
      best = category;
    }
  }

  return best;
}

export function buildDailyQuestion(params: {
  subjectName: string;
  stories: Story[];
  usedPromptIds: string[];
  answeredToday: boolean;
}): DailyQuestion {
  const category = selectLeastCoveredCategory(params.stories);
  const bank = DAILY_QUESTION_BANK[category];
  const usedSet = new Set(params.usedPromptIds);

  let chosenIndex = 0;
  for (let i = 0; i < bank.length; i += 1) {
    const candidateId = `${category.toLowerCase()}-${i}`;
    if (!usedSet.has(candidateId)) {
      chosenIndex = i;
      break;
    }
  }

  const id = `${category.toLowerCase()}-${chosenIndex}`;
  const template = bank[chosenIndex];
  return {
    id,
    category,
    text: template.replaceAll("{n}", params.subjectName),
    answered: params.answeredToday,
  };
}
