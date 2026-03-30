import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../db/index.js";
import { env } from "../config.js";
import { AppError } from "./errors.js";
import { redis } from "../redis.js";
import type { AuthUser } from "../types.js";
import { getIpHash, hashValue, randomToken } from "./security.js";
import type { FastifyRequest } from "fastify";
import { logAuthEvent } from "../services/audit.js";

const ACCESS_TTL_SECONDS = 60 * 15;
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 30;
const LOGIN_WINDOW_SECONDS = 60 * 30;
const LOGIN_LIMIT = 5;
const RESET_TTL_SECONDS = env.RESET_PASSWORD_TTL_MINUTES * 60;

type SessionContext = {
  user: AuthUser;
  deviceId: string;
  userAgent?: string | null;
  ipHash?: string | null;
};

export function hashToken(token: string) {
  return hashValue(token);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash);
}

export function signAccessToken(user: AuthUser) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      full_name: user.full_name,
    },
    env.JWT_PRIVATE_KEY_VALUE,
    {
      algorithm: "RS256",
      expiresIn: ACCESS_TTL_SECONDS,
    },
  );
}

export function verifyAccessToken(token: string): AuthUser {
  const payload = jwt.verify(token, env.JWT_PUBLIC_KEY_VALUE, {
    algorithms: ["RS256"],
  }) as jwt.JwtPayload;

  if (!payload.sub || !payload.email || !payload.full_name) {
    throw new AppError(401, "INVALID_TOKEN", "Token payload is incomplete.");
  }

  return {
    id: String(payload.sub),
    email: String(payload.email),
    full_name: String(payload.full_name),
  };
}

function getUserAgent(request: FastifyRequest) {
  return typeof request.headers["user-agent"] === "string" ? request.headers["user-agent"] : null;
}

async function persistRefreshToken(tokenHash: string, context: SessionContext) {
  await db.query(
    `INSERT INTO refresh_tokens (
       user_id, token_hash, device_id, user_agent, ip_hash, expires_at
     )
     VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '30 days')`,
    [context.user.id, tokenHash, context.deviceId, context.userAgent ?? null, context.ipHash ?? null],
  );

  await redis.hmset(`refresh:${tokenHash}`, {
    user_id: context.user.id,
    device_id: context.deviceId,
    user_agent: context.userAgent ?? "",
    ip_hash: context.ipHash ?? "",
  });
  await redis.expire(`refresh:${tokenHash}`, REFRESH_TTL_SECONDS);
}

export async function issueAuthTokens(context: SessionContext) {
  const access_token = signAccessToken(context.user);
  const refresh_token = randomToken(32);
  const token_hash = hashToken(refresh_token);

  await persistRefreshToken(token_hash, context);

  return { access_token, refresh_token };
}

export async function revokeRefreshToken(refreshToken: string, reason = "manual_logout") {
  const tokenHash = hashToken(refreshToken);
  await redis.del(`refresh:${tokenHash}`);
  await db.query(
    `UPDATE refresh_tokens
     SET revoked = TRUE,
         revoked_reason = COALESCE(revoked_reason, $2)
     WHERE token_hash = $1`,
    [tokenHash, reason],
  );
}

async function revokeRefreshTokenByHash(tokenHash: string, reason: string) {
  await redis.del(`refresh:${tokenHash}`);
  await db.query(
    `UPDATE refresh_tokens
     SET revoked = TRUE,
         revoked_reason = $2
     WHERE token_hash = $1`,
    [tokenHash, reason],
  );
}

export async function rotateRefreshToken(refreshToken: string, deviceId: string, request: FastifyRequest) {
  const tokenHash = hashToken(refreshToken);
  const session = await db.query(
    `SELECT rt.user_id, rt.device_id, rt.user_agent, rt.ip_hash, rt.revoked, rt.expires_at,
            p.email, p.full_name
     FROM refresh_tokens rt
     JOIN profiles p ON p.id = rt.user_id
     WHERE rt.token_hash = $1
       AND p.deleted_at IS NULL`,
    [tokenHash],
  );

  if (!session.rowCount) {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired.");
  }

  const existing = session.rows[0];
  if (existing.revoked || new Date(existing.expires_at).getTime() <= Date.now()) {
    await revokeRefreshTokenByHash(tokenHash, "reuse_or_expired");
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired.");
  }

  const requestIpHash = getIpHash(request);
  const requestUserAgent = getUserAgent(request);

  if (existing.device_id !== deviceId) {
    await revokeRefreshTokenByHash(tokenHash, "device_mismatch");
    await logAuthEvent({
      userId: existing.user_id,
      email: existing.email,
      eventType: "refresh_device_mismatch",
      success: false,
      ipHash: requestIpHash,
      userAgent: requestUserAgent,
      deviceId,
    });
    throw new AppError(401, "SESSION_MISMATCH", "This session no longer matches the current device.");
  }

  await db.query(
    `UPDATE refresh_tokens
     SET last_used_at = NOW(),
         user_agent = COALESCE($2, user_agent),
         ip_hash = COALESCE($3, ip_hash)
     WHERE token_hash = $1`,
    [tokenHash, requestUserAgent, requestIpHash],
  );

  await revokeRefreshToken(refreshToken, "rotated");

  const tokens = await issueAuthTokens({
    user: {
      id: existing.user_id,
      email: existing.email,
      full_name: existing.full_name,
    },
    deviceId,
    userAgent: requestUserAgent,
    ipHash: requestIpHash,
  });

  await logAuthEvent({
    userId: existing.user_id,
    email: existing.email,
    eventType: "refresh_success",
    success: true,
    ipHash: requestIpHash,
    userAgent: requestUserAgent,
    deviceId,
  });

  return tokens;
}

export async function assertLoginAllowed(email: string) {
  const key = `auth:login:lock:${email.toLowerCase()}`;
  const isLocked = await redis.exists(key);
  if (isLocked) {
    throw new AppError(429, "ACCOUNT_LOCKED", "Too many failed login attempts. Try again later.");
  }
}

export async function recordFailedLogin(email: string) {
  const normalized = email.toLowerCase();
  const attemptsKey = `auth:login:attempts:${normalized}`;
  const attempts = await redis.incr(attemptsKey);
  if (attempts === 1) {
    await redis.expire(attemptsKey, LOGIN_WINDOW_SECONDS);
  }

  if (attempts >= LOGIN_LIMIT) {
    await redis.set(`auth:login:lock:${normalized}`, "1", "EX", LOGIN_WINDOW_SECONDS);
  }

  return attempts;
}

export async function clearFailedLogins(email: string) {
  const normalized = email.toLowerCase();
  await redis.del(`auth:login:attempts:${normalized}`, `auth:login:lock:${normalized}`);
}

export async function createPasswordResetToken(user: { id: string; email: string }) {
  const token = randomToken(24);
  const tokenHash = hashToken(token);
  await redis.set(`auth:reset:${tokenHash}`, user.id, "EX", RESET_TTL_SECONDS);
  return token;
}

export async function consumePasswordResetToken(token: string) {
  const tokenHash = hashToken(token);
  const userId = await redis.get(`auth:reset:${tokenHash}`);
  if (!userId) {
    throw new AppError(400, "INVALID_RESET_TOKEN", "Reset token is invalid or expired.");
  }

  await redis.del(`auth:reset:${tokenHash}`);
  return userId;
}

export function buildSessionContext(request: FastifyRequest, user: AuthUser, deviceId: string): SessionContext {
  return {
    user,
    deviceId,
    userAgent: getUserAgent(request),
    ipHash: getIpHash(request),
  };
}
