import type { FastifyReply, FastifyRequest } from "fastify";
import { redis } from "../redis.js";
import { AppError } from "../lib/errors.js";

type RateLimitOptions = {
  key: (request: FastifyRequest) => string;
  limit: number;
  windowSeconds: number;
  code: string;
  message: string;
};

export function rateLimit(options: RateLimitOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const key = `rate:${options.key(request)}`;
    const count = await redis.incr(key);

    if (count === 1) {
      await redis.expire(key, options.windowSeconds);
    }

    const ttl = await redis.ttl(key);
    reply.header("X-RateLimit-Limit", String(options.limit));
    reply.header("X-RateLimit-Remaining", String(Math.max(0, options.limit - count)));
    reply.header("X-RateLimit-Reset", String(ttl));

    if (count > options.limit) {
      reply.header("Retry-After", String(Math.max(ttl, 0)));
      throw new AppError(429, options.code, options.message);
    }
  };
}
