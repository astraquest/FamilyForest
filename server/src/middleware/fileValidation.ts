import { redis } from "../redis.js";
import { AppError } from "../lib/errors.js";

const ALLOWED_MIME_TYPES = {
  audio: new Set(["audio/m4a", "audio/aac", "audio/mpeg", "audio/mp4", "audio/webm", "audio/wav"]),
  image: new Set(["image/jpeg", "image/png", "image/webp"]),
  video: new Set(["video/mp4", "video/quicktime", "video/webm"]),
} as const;

const MAX_SIZES = {
  "voice-notes": 50 * 1024 * 1024,
  "voice-samples": 20 * 1024 * 1024,
  "story-photos": 10 * 1024 * 1024,
  "profile-avatars": 5 * 1024 * 1024,
} as const;

const DAILY_UPLOAD_LIMITS = {
  "story-photos": 20,
  "voice-notes": 10,
  "voice-samples": 5,
  "profile-avatars": 10,
} as const;

type FileType = keyof typeof ALLOWED_MIME_TYPES;
type BucketName = keyof typeof MAX_SIZES;

export async function validateUpload(params: {
  userId: string;
  bucket: BucketName;
  mimeType: string;
  sizeBytes: number;
  fileType: FileType;
}) {
  if (!ALLOWED_MIME_TYPES[params.fileType].has(params.mimeType)) {
    throw new AppError(400, "INVALID_FILE_TYPE", `File type ${params.mimeType} is not allowed.`);
  }

  const maxSize = MAX_SIZES[params.bucket];
  if (params.sizeBytes > maxSize) {
    throw new AppError(400, "FILE_TOO_LARGE", `File exceeds maximum size of ${Math.floor(maxSize / 1024 / 1024)}MB.`);
  }

  const dailyLimit = DAILY_UPLOAD_LIMITS[params.bucket];
  const today = new Date().toISOString().slice(0, 10);
  const key = `uploads:${params.userId}:${params.bucket}:${today}`;
  const count = await redis.incr(key);

  if (count === 1) {
    await redis.expire(key, 60 * 60 * 24);
  }

  if (count > dailyLimit) {
    throw new AppError(429, "UPLOAD_LIMIT_REACHED", `Daily upload limit (${dailyLimit}) reached for ${params.bucket}.`);
  }
}

