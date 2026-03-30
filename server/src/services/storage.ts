import { extname } from "node:path";
import { Client } from "minio";
import { env } from "../config.js";

const minioClient = new Client({
  endPoint: env.MINIO_ENDPOINT,
  port: env.MINIO_PORT,
  useSSL: env.MINIO_PUBLIC_URL.startsWith("https://"),
  accessKey: env.MINIO_ACCESS_KEY,
  secretKey: env.MINIO_SECRET_KEY,
});

let bucketReady: Promise<void> | null = null;

async function ensureBucket() {
  if (!bucketReady) {
    bucketReady = (async () => {
      const exists = await minioClient.bucketExists(env.MINIO_BUCKET).catch(() => false);
      if (!exists) {
        await minioClient.makeBucket(env.MINIO_BUCKET);
      }
    })();
  }

  await bucketReady;
}

export async function putPrivateObject(params: {
  key: string;
  body: Buffer;
  contentType: string;
}) {
  await ensureBucket();
  await minioClient.putObject(env.MINIO_BUCKET, params.key, params.body, params.body.length, {
    "Content-Type": params.contentType,
  });
  return params.key;
}

export async function getSignedObjectUrl(key: string, expiresInSeconds = 60 * 60) {
  await ensureBucket();
  return minioClient.presignedGetObject(env.MINIO_BUCKET, key, expiresInSeconds);
}

export function buildStorageKey(prefix: string, fileName: string) {
  const suffix = extname(fileName || "").toLowerCase() || ".bin";
  return `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}${suffix}`;
}
