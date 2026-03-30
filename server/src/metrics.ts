import { Counter, Registry, collectDefaultMetrics } from "prom-client";

export const registry = new Registry();
collectDefaultMetrics({ register: registry });

export const authFailureCounter = new Counter({
  name: "family_forest_auth_failures_total",
  help: "Total failed authentication attempts.",
  registers: [registry],
});

export const uploadFailureCounter = new Counter({
  name: "family_forest_upload_failures_total",
  help: "Total failed uploads.",
  registers: [registry],
});

export const chatRequestCounter = new Counter({
  name: "family_forest_chat_requests_total",
  help: "Total chat requests.",
  registers: [registry],
});

export const generationQueueCounter = new Counter({
  name: "family_forest_generation_requests_total",
  help: "Total generation requests.",
  registers: [registry],
});
