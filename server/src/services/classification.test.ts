import { describe, expect, it } from "vitest";
import { classifyStory } from "./classification.js";

describe("classifyStory", () => {
  it("prefers explicit question tags", async () => {
    await expect(classifyStory({ text: "I loved school", questionTag: "Faith" })).resolves.toEqual({
      archiveCategory: "Faith",
      treePart: "crown",
    });
  });

  it("falls back to keyword matching", async () => {
    await expect(
      classifyStory({
        text: "My grandchildren and children gathered at home every Sunday.",
      }).then((value) => value.archiveCategory),
    ).resolves.toBe("Family");
  });
});
