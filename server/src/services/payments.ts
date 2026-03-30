import { randomUUID } from "node:crypto";
import { env } from "../config.js";

export function isStripeEnabled() {
  return Boolean(env.STRIPE_SECRET_KEY);
}

export function isMpesaEnabled() {
  return Boolean(env.MPESA_CONSUMER_KEY && env.MPESA_CONSUMER_SECRET && env.MPESA_SHORTCODE && env.MPESA_PASSKEY);
}

export async function createStripePaymentIntent(params: {
  amount: number;
  currency: string;
  userId: string;
  planType: string;
  idempotencyKey: string;
}) {
  if (!isStripeEnabled()) {
    return {
      client_secret: `mock_stripe_secret_${randomUUID()}`,
      external_reference: `mock_stripe_${randomUUID()}`,
      status: "pending" as const,
      mock: true,
    };
  }

  const body = new URLSearchParams({
    amount: String(params.amount),
    currency: params.currency.toLowerCase(),
    "metadata[user_id]": params.userId,
    "metadata[plan_type]": params.planType,
    automatic_payment_methods: "enabled",
  });

  const response = await fetch("https://api.stripe.com/v1/payment_intents", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": params.idempotencyKey,
    },
    body,
  });

  if (!response.ok) {
    throw new Error("Stripe payment intent creation failed.");
  }

  const payload = (await response.json()) as {
    client_secret?: string;
    id?: string;
    status?: string;
  };

  return {
    client_secret: payload.client_secret ?? "",
    external_reference: payload.id ?? randomUUID(),
    status: payload.status ?? "pending",
    mock: false,
  };
}

export async function initiateMpesaPayment(params: {
  amount: number;
  phone: string;
  idempotencyKey: string;
  callbackUrl: string;
}) {
  if (!isMpesaEnabled()) {
    return {
      checkout_request_id: `mock_mpesa_${randomUUID()}`,
      merchant_request_id: `mock_merchant_${randomUUID()}`,
      status: "pending" as const,
      mock: true,
    };
  }

  const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const password = Buffer.from(`${env.MPESA_SHORTCODE}${env.MPESA_PASSKEY}${timestamp}`).toString("base64");

  const response = await fetch("https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: env.MPESA_SHORTCODE,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: params.amount,
      PartyA: params.phone,
      PartyB: env.MPESA_SHORTCODE,
      PhoneNumber: params.phone,
      CallBackURL: params.callbackUrl,
      AccountReference: params.idempotencyKey,
      TransactionDesc: "Family Forest subscription",
    }),
  });

  if (!response.ok) {
    throw new Error("M-Pesa initiation failed.");
  }

  const payload = (await response.json()) as {
    CheckoutRequestID?: string;
    MerchantRequestID?: string;
  };

  return {
    checkout_request_id: payload.CheckoutRequestID ?? randomUUID(),
    merchant_request_id: payload.MerchantRequestID ?? randomUUID(),
    status: "pending" as const,
    mock: false,
  };
}

