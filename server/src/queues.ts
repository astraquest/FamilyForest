import { Queue } from "bullmq";
import { redis } from "./redis.js";

export const queueConnection = redis.duplicate();
export const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type: "exponential" as const,
    delay: 5000,
  },
  removeOnComplete: 100,
  removeOnFail: 500,
};

export const storyQueue = new Queue("story-processing", {
  connection: queueConnection,
  defaultJobOptions,
});

export const mediaQueue = new Queue("media-generation", {
  connection: queueConnection,
  defaultJobOptions,
});
