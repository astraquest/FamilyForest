import { describe, expect, it, vi } from "vitest";

vi.mock("../db/index.js", () => ({
  db: {
    query: vi
      .fn()
      .mockResolvedValueOnce({ rows: [{ count: 1 }] })
      .mockResolvedValueOnce({ rows: [{ count: 2 }] })
      .mockResolvedValueOnce({ rows: [] }),
  },
}));

const { checkGenerationLimit } = await import("./generation.js");

describe("checkGenerationLimit", () => {
  it("allows the first generation in a month", async () => {
    await expect(checkGenerationLimit("user-1", "audio")).resolves.toBeUndefined();
  });

  it("blocks the second generation in a month", async () => {
    await expect(checkGenerationLimit("user-1", "audio")).rejects.toMatchObject({
      code: "GENERATION_LIMIT_REACHED",
    });
  });
});
