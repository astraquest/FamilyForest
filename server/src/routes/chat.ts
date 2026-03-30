import { chatMessageSchema } from "@family-forest/contracts";
import type { FastifyInstance } from "fastify";
import { ok } from "../lib/response.js";
import { generateChatReply } from "../services/chat.js";
import { getTreeForUser } from "../services/access.js";
import { rateLimit } from "../services/rateLimit.js";
import { chatRequestCounter } from "../metrics.js";

export async function chatRoutes(app: FastifyInstance) {
  app.post(
    "/:treeId/message",
    {
      preHandler: [
        app.authenticate,
        rateLimit({
          key: (request) => `chat:${request.user!.id}`,
          limit: 50,
          windowSeconds: 60 * 60 * 24,
          code: "RATE_LIMITED",
          message: "Daily chat limit reached.",
        }),
      ],
    },
    async (request) => {
    const params = request.params as { treeId: string };
    const tree = await getTreeForUser(params.treeId, request.user!.id, true);
    const body = chatMessageSchema.parse({
      ...(request.body as Record<string, unknown>),
      treeId: params.treeId,
    });
    chatRequestCounter.inc();

    const reply = await generateChatReply(tree.subject_name, params.treeId, body.message);
    return ok({
      reply: reply.text,
      relevantStories: reply.relevantStories.map((story) => ({
        id: story.id,
        archive_category: story.archive_category,
      })),
    });
    },
  );
}
