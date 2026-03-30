import {
  loginEmailSchema,
  refreshSessionSchema,
  registerEmailSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
} from "@family-forest/contracts";
import type { FastifyInstance } from "fastify";
import { db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import {
  assertLoginAllowed,
  buildSessionContext,
  clearFailedLogins,
  consumePasswordResetToken,
  createPasswordResetToken,
  hashPassword,
  issueAuthTokens,
  recordFailedLogin,
  revokeRefreshToken,
  rotateRefreshToken,
  verifyPassword,
} from "../lib/auth.js";
import { ok } from "../lib/response.js";
import { logAuthEvent } from "../services/audit.js";
import { getIpHash } from "../lib/security.js";
import { serializeProfile } from "../services/profiles.js";
import { authFailureCounter } from "../metrics.js";
import { rateLimit } from "../services/rateLimit.js";

export async function authRoutes(app: FastifyInstance) {
  app.post(
    "/register-email",
    {
      preHandler: rateLimit({
        key: (request) => `auth:register:${String((request.body as { email?: string })?.email ?? "unknown").toLowerCase()}`,
        limit: 10,
        windowSeconds: 60 * 60,
        code: "RATE_LIMITED",
        message: "Too many registration attempts. Try again later.",
      }),
    },
    async (request) => {
      const body = registerEmailSchema.parse(request.body);
      const existing = await db.query(`SELECT 1 FROM profiles WHERE email = $1`, [body.email]);
      if (existing.rowCount) {
        throw new AppError(409, "EMAIL_TAKEN", "Email is already registered.", "email");
      }

      const passwordHash = await hashPassword(body.password);
      const result = await db.query(
        `INSERT INTO profiles (
           email, password_hash, full_name, subscription_status, is_demo_unlocked, country_code, timezone_offset
         )
         VALUES ($1, $2, $3, 'active', FALSE, $4, $5)
         RETURNING *`,
        [body.email, passwordHash, body.full_name, body.country_code, body.timezone_offset],
      );

      const profile = result.rows[0];
      const tokens = await issueAuthTokens(
        buildSessionContext(
          request,
          {
            id: profile.id,
            email: profile.email,
            full_name: profile.full_name,
          },
          body.device_id,
        ),
      );

      await logAuthEvent({
        userId: profile.id,
        email: profile.email,
        eventType: "register_success",
        success: true,
        ipHash: getIpHash(request),
        userAgent: request.headers["user-agent"] as string | undefined,
        deviceId: body.device_id,
      });

      return ok({ ...(await serializeProfile(profile)), ...tokens });
    },
  );

  app.post(
    "/login-email",
    {
      preHandler: rateLimit({
        key: (request) => `auth:login:${String((request.body as { email?: string })?.email ?? "unknown").toLowerCase()}`,
        limit: 15,
        windowSeconds: 60 * 60,
        code: "RATE_LIMITED",
        message: "Too many login attempts. Try again later.",
      }),
    },
    async (request) => {
      const body = loginEmailSchema.parse(request.body);
      await assertLoginAllowed(body.email);

      const result = await db.query(`SELECT * FROM profiles WHERE email = $1 AND deleted_at IS NULL`, [body.email]);

      if (!result.rowCount) {
        authFailureCounter.inc();
        await recordFailedLogin(body.email);
        await logAuthEvent({
          email: body.email,
          eventType: "login_missing_user",
          success: false,
          ipHash: getIpHash(request),
          userAgent: request.headers["user-agent"] as string | undefined,
          deviceId: body.device_id,
        });
        throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
      }

      const user = result.rows[0];
      const valid = await verifyPassword(body.password, user.password_hash);
      if (!valid) {
        authFailureCounter.inc();
        await recordFailedLogin(body.email);
        await logAuthEvent({
          userId: user.id,
          email: body.email,
          eventType: "login_invalid_password",
          success: false,
          ipHash: getIpHash(request),
          userAgent: request.headers["user-agent"] as string | undefined,
          deviceId: body.device_id,
        });
        throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
      }

      await clearFailedLogins(body.email);

      const tokens = await issueAuthTokens(
        buildSessionContext(
          request,
          {
            id: user.id,
            email: user.email,
            full_name: user.full_name,
          },
          body.device_id,
        ),
      );

      await logAuthEvent({
        userId: user.id,
        email: body.email,
        eventType: "login_success",
        success: true,
        ipHash: getIpHash(request),
        userAgent: request.headers["user-agent"] as string | undefined,
        deviceId: body.device_id,
      });

      return ok({ ...(await serializeProfile(user)), ...tokens });
    },
  );

  app.post("/refresh", async (request) => {
    const body = refreshSessionSchema.parse(request.body);
    return ok(await rotateRefreshToken(body.refresh_token, body.device_id, request));
  });

  app.post("/logout", async (request) => {
    const body = request.body as { refresh_token?: string };
    if (body?.refresh_token) {
      await revokeRefreshToken(body.refresh_token);
    }

    return ok({ logged_out: true });
  });

  app.post(
    "/request-password-reset",
    {
      preHandler: rateLimit({
        key: (request) => `auth:reset:${String((request.body as { email?: string })?.email ?? "unknown").toLowerCase()}`,
        limit: 5,
        windowSeconds: 60 * 60,
        code: "RATE_LIMITED",
        message: "Too many password reset attempts. Try again later.",
      }),
    },
    async (request) => {
      const body = requestPasswordResetSchema.parse(request.body);
      const result = await db.query(`SELECT id, email FROM profiles WHERE email = $1 AND deleted_at IS NULL`, [body.email]);

      if (result.rowCount) {
        const token = await createPasswordResetToken(result.rows[0]);
        await logAuthEvent({
          userId: result.rows[0].id,
          email: body.email,
          eventType: "password_reset_requested",
          success: true,
          ipHash: getIpHash(request),
          userAgent: request.headers["user-agent"] as string | undefined,
          metadata: { token_preview: token.slice(0, 8) },
        });
      }

      return ok({ requested: true });
    },
  );

  app.post("/reset-password", async (request) => {
    const body = resetPasswordSchema.parse(request.body);
    const userId = await consumePasswordResetToken(body.token);
    const passwordHash = await hashPassword(body.password);

    await db.query(`UPDATE profiles SET password_hash = $2 WHERE id = $1`, [userId, passwordHash]);
    await db.query(`UPDATE refresh_tokens SET revoked = TRUE, revoked_reason = 'password_reset' WHERE user_id = $1`, [userId]);

    await logAuthEvent({
      userId,
      eventType: "password_reset_completed",
      success: true,
      ipHash: getIpHash(request),
      userAgent: request.headers["user-agent"] as string | undefined,
    });

    return ok({ reset: true });
  });

  app.get("/me", { preHandler: app.authenticate }, async (request) => {
    const result = await db.query(`SELECT * FROM profiles WHERE id = $1 AND deleted_at IS NULL`, [request.user!.id]);

    if (!result.rowCount) {
      throw new AppError(404, "PROFILE_NOT_FOUND", "Profile not found.");
    }

    return ok(await serializeProfile(result.rows[0]));
  });
}
