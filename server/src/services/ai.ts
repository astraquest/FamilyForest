import OpenAI from "openai";
import { env } from "../config.js";

const openai = env.OPENAI_API_KEY ? new OpenAI({ apiKey: env.OPENAI_API_KEY }) : null;

export function isGrokImagineEnabled() {
  return Boolean(env.XAI_API_KEY);
}

export async function generateText(params: {
  system: string;
  prompt: string;
  maxTokens?: number;
  model?: string;
  fallback: string;
}) {
  if (!openai) {
    return params.fallback;
  }

  try {
    const response = await openai.chat.completions.create({
      model: params.model ?? env.OPENAI_TEXT_MODEL,
      max_tokens: params.maxTokens ?? 300,
      messages: [
        { role: "system", content: params.system },
        { role: "user", content: params.prompt },
      ],
    });

    return response.choices[0]?.message?.content?.trim() || params.fallback;
  } catch {
    return params.fallback;
  }
}

function buildFallbackEmbedding(input: string) {
  const vector = new Array<number>(1536).fill(0);
  for (let index = 0; index < input.length; index += 1) {
    const slot = index % vector.length;
    vector[slot] = ((vector[slot] ?? 0) + input.charCodeAt(index)) / 255;
  }
  return vector.map((value) => Number(value.toFixed(6)));
}

export async function embedText(input: string) {
  const truncated = input.slice(0, 8000);
  if (!openai) {
    return buildFallbackEmbedding(truncated);
  }

  try {
    const response = await openai.embeddings.create({
      model: env.OPENAI_EMBEDDING_MODEL,
      input: truncated,
    });
    return response.data[0]?.embedding ?? buildFallbackEmbedding(truncated);
  } catch {
    return buildFallbackEmbedding(truncated);
  }
}
