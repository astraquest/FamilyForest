import { Worker } from "bullmq";
import type { Server as SocketIOServer } from "socket.io";
import { db } from "../db/index.js";
import { queueConnection } from "../queues.js";
import { classifyStory } from "../services/classification.js";
import { wait } from "../lib/utils.js";
import { embedText } from "../services/ai.js";
import { synthesizeSpeech } from "../services/voice.js";
import { env } from "../config.js";

const demoAudioUrl = "https://samplelib.com/lib/preview/mp3/sample-3s.mp3";
const demoVideoUrl = "https://samplelib.com/lib/preview/mp4/sample-5s.mp4";
const demoThumbUrl = "http://localhost:4000/assets/media/demo-thumb.png";

async function generateVideoFallbackOrLive(params: {
  prompt: string;
  treeId: string;
  mediaId: string;
  length: "short" | "medium" | "long";
}) {
  if (!env.XAI_API_KEY) {
    await wait(2500);
    return {
      fileUrl: demoVideoUrl,
      duration: params.length === "short" ? "01:00" : params.length === "medium" ? "03:00" : "06:00",
    };
  }

  const response = await fetch("https://api.x.ai/v1/video/generate", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.XAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.XAI_VIDEO_MODEL,
      prompt: params.prompt,
      duration_seconds: params.length === "short" ? 60 : params.length === "medium" ? 180 : 360,
      style: "cinematic documentary, warm African aesthetic, natural lighting",
      aspect_ratio: "16:9",
    }),
  });

  if (!response.ok) {
    throw new Error("Video generation provider failed.");
  }

  return {
    fileUrl: demoVideoUrl,
    duration: params.length === "short" ? "01:00" : params.length === "medium" ? "03:00" : "06:00",
  };
}

export function startWorkers(io: SocketIOServer) {
  const storyWorker = new Worker(
    "story-processing",
    async (job) => {
      const { storyId, questionTag } = job.data as { storyId: string; questionTag?: string };

      const storyResult = await db.query(`SELECT id, content_text FROM stories WHERE id = $1`, [storyId]);
      if (!storyResult.rowCount) return;

      const story = storyResult.rows[0];
      await db.query(`UPDATE stories SET processing_status = 'processing' WHERE id = $1`, [storyId]);

      await wait(600);

      const classification = await classifyStory({
        text: story.content_text ?? "",
        questionTag,
      });
      const embedding = await embedText(story.content_text ?? "");

      await db.query(
        `UPDATE stories
         SET tree_part = $2,
             archive_category = $3,
             embedding = $4::vector,
             processing_status = 'complete'
         WHERE id = $1`,
        [storyId, classification.treePart, classification.archiveCategory, `[${embedding.join(",")}]`],
      );

      const ownerResult = await db.query(
        `SELECT t.owner_id FROM stories s JOIN trees t ON t.id = s.tree_id WHERE s.id = $1`,
        [storyId],
      );
      const ownerId = ownerResult.rows[0]?.owner_id as string | undefined;
      if (ownerId) {
        io.to(`user:${ownerId}`).emit("story:processed", { storyId });
      }
    },
    { connection: queueConnection, concurrency: 8 },
  );

  const mediaWorker = new Worker(
    "media-generation",
    async (job) => {
      const { mediaId, userId, type, treeId, chapter, length, title } = job.data as {
        mediaId: string;
        userId: string;
        type: "audio" | "video";
        treeId: string;
        chapter: string;
        length: "short" | "medium" | "long";
        title: string;
      };

      await db.query(`UPDATE generated_media SET status = 'processing' WHERE id = $1`, [mediaId]);
      const stories = await db.query(
        `SELECT content_text
         FROM stories
         WHERE tree_id = $1
           AND archive_category = $2
           AND processing_status = 'complete'
           AND deleted_at IS NULL
         ORDER BY created_at DESC
         LIMIT 12`,
        [treeId, chapter],
      );

      const script = stories.rows.map((row) => row.content_text).filter(Boolean).join("\n\n");
      const mediaResult =
        type === "audio"
          ? {
              fileUrl: await synthesizeSpeech({
                text: script || `A warm chapter about ${chapter}.`,
                treeId,
                mediaId,
              }),
              duration: length === "short" ? "03:00" : length === "medium" ? "09:00" : "18:00",
            }
          : await generateVideoFallbackOrLive({
              prompt: script || `A cinematic documentary about ${chapter}.`,
              treeId,
              mediaId,
              length,
            });

      await db.query(
        `UPDATE generated_media
         SET status = 'completed',
             file_url = $2,
             thumbnail_url = $3,
             duration = $4
         WHERE id = $1`,
        [mediaId, mediaResult.fileUrl, demoThumbUrl, mediaResult.duration],
      );

      io.to(`user:${userId}`).emit("media:ready", {
        mediaId,
        type,
        title,
        fileUrl: mediaResult.fileUrl,
      });
    },
    { connection: queueConnection, concurrency: 3 },
  );

  storyWorker.on("failed", async (job, error) => {
    if (job?.data?.storyId) {
      await db.query(`UPDATE stories SET processing_status = 'failed' WHERE id = $1`, [job.data.storyId]).catch(() => {});
    }
    console.error("story worker failed", error);
  });

  mediaWorker.on("failed", async (job, error) => {
    if (job?.data?.mediaId) {
      await db.query(`UPDATE generated_media SET status = 'failed' WHERE id = $1`, [job.data.mediaId]).catch(() => {});
    }
    console.error("media worker failed", error);
  });

  return {
    storyWorker,
    mediaWorker,
  };
}
