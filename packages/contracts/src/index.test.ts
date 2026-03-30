import { describe, expect, it } from "vitest";
import { createStorySchema, generateRequestSchema, registerEmailSchema } from "./index";

describe("contracts", () => {
  it("accepts valid email registration payloads", () => {
    const result = registerEmailSchema.parse({
      email: "demo@familyforest.app",
      password: "Demo123456",
      full_name: "Demo Owner",
      device_id: "device-12345",
      country_code: "KE",
      timezone_offset: 3,
    });

    expect(result.email).toBe("demo@familyforest.app");
  });

  it("rejects short stories", () => {
    expect(() =>
      createStorySchema.parse({
        content_text: "short",
      }),
    ).toThrow();
  });

  it("requires UUID idempotency keys for generation", () => {
    expect(() =>
      generateRequestSchema.parse({
        treeId: crypto.randomUUID(),
        type: "audio",
        chapter: "Legacy",
        length: "short",
        privacy: "private",
        idempotency_key: "not-a-uuid",
      }),
    ).toThrow();
  });
});
