import { config as loadEnv } from "dotenv";
import { readFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { generateKeyPairSync } from "node:crypto";
import { resolve } from "node:path";
import { z } from "zod";

const rootEnv = resolve(process.cwd(), "..", ".env");

if (existsSync(rootEnv)) {
  loadEnv({ path: rootEnv });
} else {
  loadEnv();
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1).default("postgresql://postgres:postgres@localhost:55441/familyforest"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6380"),
  MINIO_ENDPOINT: z.string().default("localhost"),
  MINIO_PORT: z.coerce.number().default(9000),
  MINIO_ACCESS_KEY: z.string().default("minioadmin"),
  MINIO_SECRET_KEY: z.string().default("minioadmin"),
  MINIO_BUCKET: z.string().default("family-forest"),
  MINIO_PUBLIC_URL: z.string().default("http://localhost:9000/family-forest"),
  JWT_PRIVATE_KEY: z.string().optional(),
  JWT_PUBLIC_KEY: z.string().optional(),
  JWT_PRIVATE_KEY_PATH: z.string().optional(),
  JWT_PUBLIC_KEY_PATH: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_TEXT_MODEL: z.string().default("gpt-5.4-mini"),
  OPENAI_NANO_MODEL: z.string().default("gpt-5.4-mini"),
  OPENAI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  OPENAI_WHISPER_MODEL: z.string().default("whisper-1"),
  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_DEFAULT_VOICE_ID: z.string().default("default"),
  XAI_API_KEY: z.string().optional(),
  XAI_VIDEO_MODEL: z.string().default("aurora"),
  BANANA_API_KEY: z.string().optional(),
  MPESA_CONSUMER_KEY: z.string().optional(),
  MPESA_CONSUMER_SECRET: z.string().optional(),
  MPESA_SHORTCODE: z.string().optional(),
  MPESA_PASSKEY: z.string().optional(),
  MPESA_ENVIRONMENT: z.enum(["sandbox", "production"]).default("sandbox"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  AT_API_KEY: z.string().optional(),
  AT_USERNAME: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
  ALLOWED_ORIGINS: z.string().default("http://localhost:8081,http://localhost:19006"),
  TRUST_PROXY: z.string().default("loopback, linklocal, uniquelocal"),
  LOG_LEVEL: z.string().default("info"),
  ENABLE_DEMO_ROUTES: z.coerce.boolean().default(false),
  PORT: z.coerce.number().default(4000),
  APP_URL: z.string().default("http://localhost:8081"),
  API_BASE_URL: z.string().default("http://localhost:4000"),
  CLIENT_ORIGIN: z.string().default("http://localhost:8081"),
  RESET_PASSWORD_TTL_MINUTES: z.coerce.number().default(30),
});

const parsedEnv = envSchema.parse(process.env);

function readPem(value?: string, path?: string) {
  if (value) {
    return value.replace(/\\n/g, "\n");
  }

  if (path && existsSync(path)) {
    return readFileSync(path, "utf8");
  }

  return null;
}

const generatedKeys = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

const jwtPrivateKey = readPem(parsedEnv.JWT_PRIVATE_KEY, parsedEnv.JWT_PRIVATE_KEY_PATH) ?? generatedKeys.privateKey;
const jwtPublicKey = readPem(parsedEnv.JWT_PUBLIC_KEY, parsedEnv.JWT_PUBLIC_KEY_PATH) ?? generatedKeys.publicKey;

export const env = {
  ...parsedEnv,
  JWT_PRIVATE_KEY_VALUE: jwtPrivateKey,
  JWT_PUBLIC_KEY_VALUE: jwtPublicKey,
  allowedOrigins: parsedEnv.ALLOWED_ORIGINS.split(",").map((value) => value.trim()).filter(Boolean),
};
