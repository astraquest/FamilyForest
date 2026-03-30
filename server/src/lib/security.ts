import { createHash, randomBytes } from "node:crypto";
import type { FastifyRequest } from "fastify";

export function hashValue(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function randomToken(size = 32) {
  return randomBytes(size).toString("hex");
}

export function getRequestIp(request: FastifyRequest) {
  const forwarded = request.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]!.trim();
  }

  return request.ip;
}

export function getIpHash(request: FastifyRequest) {
  return hashValue(getRequestIp(request));
}
