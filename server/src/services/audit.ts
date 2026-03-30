import { db } from "../db/index.js";

type AuditEventInput = {
  userId?: string | null;
  email?: string | null;
  eventType: string;
  success?: boolean;
  ipHash?: string | null;
  userAgent?: string | null;
  deviceId?: string | null;
  metadata?: Record<string, unknown>;
};

export async function logAuthEvent(input: AuditEventInput) {
  await db.query(
    `INSERT INTO auth_audit_logs (
       user_id, email, event_type, success, ip_hash, user_agent, device_id, metadata
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
    [
      input.userId ?? null,
      input.email ?? null,
      input.eventType,
      input.success ?? true,
      input.ipHash ?? null,
      input.userAgent ?? null,
      input.deviceId ?? null,
      JSON.stringify(input.metadata ?? {}),
    ],
  );
}
