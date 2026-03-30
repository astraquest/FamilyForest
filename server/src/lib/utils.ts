import { randomUUID } from "node:crypto";

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function makeId() {
  return randomUUID();
}

export function chunkText(text: string, size = 45) {
  const chunks: string[] = [];

  for (let index = 0; index < text.length; index += size) {
    chunks.push(text.slice(index, index + size));
  }

  return chunks;
}

export function normalizeWords(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2);
}
