import {
  mpesaInitiateSchema,
  paymentIntentSchema,
} from "@family-forest/contracts";
import type { FastifyInstance } from "fastify";
import { db } from "../db/index.js";
import { ok } from "../lib/response.js";
import { createStripePaymentIntent, initiateMpesaPayment } from "../services/payments.js";
import { AppError } from "../lib/errors.js";

async function findPaymentByIdempotency(idempotencyKey: string) {
  const result = await db.query(`SELECT * FROM payments WHERE idempotency_key = $1`, [idempotencyKey]);
  return result.rows[0] ?? null;
}

export async function paymentRoutes(app: FastifyInstance) {
  app.post("/mpesa/initiate", { preHandler: app.authenticate }, async (request) => {
    const body = mpesaInitiateSchema.parse(request.body);
    const existing = await findPaymentByIdempotency(body.idempotency_key);
    if (existing) {
      return ok(existing);
    }

    const provider = await initiateMpesaPayment({
      amount: body.amount,
      phone: body.phone,
      idempotencyKey: body.idempotency_key,
      callbackUrl: "/api/payments/mpesa/callback",
    });

    const created = await db.query(
      `INSERT INTO payments (
         user_id, tree_id, amount, currency, payment_method, payment_type, status, external_reference, idempotency_key, raw_callback
       )
       VALUES ($1, $2, $3, $4, 'mpesa', $5, $6, $7, $8, $9::jsonb)
       RETURNING *`,
      [
        request.user!.id,
        body.treeId ?? null,
        body.amount,
        body.currency,
        body.planType,
        provider.status,
        provider.checkout_request_id,
        body.idempotency_key,
        JSON.stringify(provider),
      ],
    );

    return ok(created.rows[0]);
  });

  app.post("/mpesa/callback", async (request) => {
    const payload = request.body as Record<string, unknown>;
    const checkoutRequestId = String(
      (payload.Body as { stkCallback?: { CheckoutRequestID?: string } } | undefined)?.stkCallback?.CheckoutRequestID ?? "",
    );

    if (!checkoutRequestId) {
      throw new AppError(400, "INVALID_CALLBACK", "Missing CheckoutRequestID.");
    }

    const status = String(
      (payload.Body as { stkCallback?: { ResultCode?: number } } | undefined)?.stkCallback?.ResultCode === 0
        ? "completed"
        : "failed",
    );

    await db.query(
      `UPDATE payments
       SET status = $2,
           raw_callback = $3::jsonb
       WHERE external_reference = $1`,
      [checkoutRequestId, status, JSON.stringify(payload)],
    );

    return ok({ received: true });
  });

  app.post("/stripe/intent", { preHandler: app.authenticate }, async (request) => {
    const body = paymentIntentSchema.parse(request.body);
    const existing = await findPaymentByIdempotency(body.idempotency_key);
    if (existing) {
      return ok(existing);
    }

    const provider = await createStripePaymentIntent({
      amount: body.amount,
      currency: body.currency,
      userId: request.user!.id,
      planType: body.planType,
      idempotencyKey: body.idempotency_key,
    });

    const created = await db.query(
      `INSERT INTO payments (
         user_id, tree_id, amount, currency, payment_method, payment_type, status, external_reference, idempotency_key, raw_callback
       )
       VALUES ($1, $2, $3, $4, 'stripe', $5, $6, $7, $8, $9::jsonb)
       RETURNING *`,
      [
        request.user!.id,
        body.treeId ?? null,
        body.amount,
        body.currency,
        body.planType,
        provider.status,
        provider.external_reference,
        body.idempotency_key,
        JSON.stringify(provider),
      ],
    );

    return ok({
      ...created.rows[0],
      client_secret: provider.client_secret,
    });
  });

  app.post("/stripe/webhook", async (request) => {
    const payload = request.body as { data?: { object?: { id?: string; status?: string } } };
    const paymentIntentId = payload.data?.object?.id;
    if (paymentIntentId) {
      await db.query(
        `UPDATE payments
         SET status = CASE WHEN $2 = 'succeeded' THEN 'completed' ELSE status END,
             raw_callback = $3::jsonb
         WHERE external_reference = $1`,
        [paymentIntentId, payload.data?.object?.status ?? "", JSON.stringify(payload)],
      );
    }

    return ok({ received: true });
  });

  app.get("/status/:paymentId", { preHandler: app.authenticate }, async (request) => {
    const params = request.params as { paymentId: string };
    const result = await db.query(
      `SELECT * FROM payments WHERE id = $1 AND user_id = $2`,
      [params.paymentId, request.user!.id],
    );

    if (!result.rowCount) {
      throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
    }

    return ok(result.rows[0]);
  });
}

