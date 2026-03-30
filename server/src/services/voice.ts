import { env } from "../config.js";
import { buildStorageKey, getSignedObjectUrl, putPrivateObject } from "./storage.js";

export function isVoiceTranscriptionEnabled() {
  return Boolean(env.OPENAI_API_KEY);
}

export function isSpeechSynthesisEnabled() {
  return Boolean(env.ELEVENLABS_API_KEY);
}

export async function transcribeAudio(params: {
  buffer: Buffer;
  filename: string;
  contentType: string;
}) {
  if (!isVoiceTranscriptionEnabled()) {
    return `Voice note received${params.filename ? ` from ${params.filename}` : ""}.`;
  }

  const form = new FormData();
  form.append("model", env.OPENAI_WHISPER_MODEL);
  form.append("file", new Blob([params.buffer], { type: params.contentType }), params.filename);

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
    },
    body: form,
  });

  if (!response.ok) {
    throw new Error("Transcription failed.");
  }

  const payload = (await response.json()) as { text?: string };
  return payload.text?.trim() || "Transcription unavailable.";
}

export async function synthesizeSpeech(params: {
  text: string;
  treeId: string;
  mediaId: string;
  voiceId?: string;
}) {
  const key = buildStorageKey(`generated-audio/${params.treeId}`, `${params.mediaId}.mp3`);

  if (!isSpeechSynthesisEnabled()) {
    return "https://samplelib.com/lib/preview/mp3/sample-3s.mp3";
  }

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${params.voiceId ?? env.ELEVENLABS_DEFAULT_VOICE_ID}`, {
    method: "POST",
    headers: {
      "xi-api-key": env.ELEVENLABS_API_KEY!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: params.text,
      model_id: "eleven_turbo_v2_5",
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75,
      },
    }),
  });

  if (!response.ok) {
    throw new Error("Speech synthesis failed.");
  }

  const body = Buffer.from(await response.arrayBuffer());
  await putPrivateObject({
    key,
    body,
    contentType: "audio/mpeg",
  });

  return getSignedObjectUrl(key);
}
