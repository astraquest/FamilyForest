import { randomUUID } from "node:crypto";
import { voiceSynthesisSchema } from "@family-forest/contracts";
import type { FastifyInstance } from "fastify";
import { ok } from "../lib/response.js";
import { rateLimit } from "../services/rateLimit.js";
import { validateUpload } from "../middleware/fileValidation.js";
import { synthesizeSpeech, transcribeAudio } from "../services/voice.js";
import { AppError } from "../lib/errors.js";

export async function voiceRoutes(app: FastifyInstance) {
  app.post(
    "/transcribe",
    {
      preHandler: [
        app.authenticate,
        rateLimit({
          key: (request) => `voice:transcribe:${request.user!.id}`,
          limit: 20,
          windowSeconds: 60 * 60 * 24,
          code: "RATE_LIMITED",
          message: "Daily voice transcription limit reached.",
        }),
      ],
    },
    async (request) => {
      const file = await request.file();
      if (!file) {
        throw new AppError(400, "AUDIO_REQUIRED", "Audio file is required.");
      }

      const buffer = await file.toBuffer();
      await validateUpload({
        userId: request.user!.id,
        bucket: "voice-notes",
        mimeType: file.mimetype,
        sizeBytes: buffer.byteLength,
        fileType: "audio",
      });

      const text = await transcribeAudio({
        buffer,
        filename: file.filename,
        contentType: file.mimetype,
      });

      return ok({ text });
    },
  );

  app.post("/synthesise", { preHandler: app.authenticate }, async (request) => {
    const body = voiceSynthesisSchema.parse(request.body);
    const audioUrl = await synthesizeSpeech({
      text: body.text,
      treeId: request.user!.id,
      mediaId: randomUUID(),
      voiceId: body.voice_id,
    });

    return ok({ audio_url: audioUrl });
  });
}

