import { db } from "../db/index.js";
import { chunkText, normalizeWords, wait } from "../lib/utils.js";
import { generateText } from "./ai.js";

type StoryRow = {
  id: string;
  archive_category: string;
  content_text: string | null;
  created_at: string;
};

export async function getRelevantStories(treeId: string, query: string) {
  const result = await db.query<StoryRow>(
    `SELECT id, archive_category, content_text, created_at
     FROM stories
     WHERE tree_id = $1
       AND deleted_at IS NULL
       AND is_shadow = FALSE
       AND processing_status = 'complete'
     ORDER BY created_at ASC`,
    [treeId],
  );

  const keywords = normalizeWords(query);

  return result.rows
    .map((story) => {
      const haystack = normalizeWords(`${story.archive_category} ${story.content_text ?? ""}`);
      const score = keywords.reduce((total, keyword) => total + Number(haystack.includes(keyword)), 0);
      return { ...story, score };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, 5);
}

function buildFallbackReply(subjectName: string, userMessage: string, stories: StoryRow[]) {
  if (!stories.length) {
    return `I want to answer you warmly, but my documented memories are still thin. Ask me something about family, work, faith, or childhood and keep adding stories to my tree.`;
  }

  const strongest = stories[0];
  const supporting = stories.slice(1, 3);
  const opening = strongest.content_text?.split(".")[0]?.trim() ?? `I remember that season clearly`;
  const supportText = supporting
    .map((story) => story.content_text?.split(".")[0]?.trim())
    .filter(Boolean)
    .join(" ");

  return `When you ask about "${userMessage}", what rises first for me is this: ${opening}. ${supportText} I can answer from what has been preserved, and I want those memories to stay gentle, specific, and true.`;
}

export async function generateChatReply(subjectName: string, treeId: string, userMessage: string) {
  const relevantStories = await getRelevantStories(treeId, userMessage);

  const fallback = buildFallbackReply(subjectName, userMessage, relevantStories);
  const text = await generateText({
    system: `You are ${subjectName}. Speak in first person, warm and reflective. Use only the documented stories below. If you do not know, say so gently.`,
    prompt: `${relevantStories.map((story) => `[${story.archive_category}] ${story.content_text}`).join("\n\n")}\n\nUser question: ${userMessage}`,
    maxTokens: 300,
    fallback,
  });

  return {
    text,
    relevantStories,
  };
}

export async function streamReply(params: {
  socket: { emit: (event: string, payload?: unknown) => void };
  subjectName: string;
  treeId: string;
  userMessage: string;
}) {
  const { text, relevantStories } = await generateChatReply(params.subjectName, params.treeId, params.userMessage);

  for (const chunk of chunkText(text, 28)) {
    params.socket.emit("chat:chunk", { text: chunk });
    await wait(25);
  }

  params.socket.emit("chat:done", {
    relevantStories: relevantStories.map((story) => ({
      id: story.id,
      archive_category: story.archive_category,
    })),
  });
}
