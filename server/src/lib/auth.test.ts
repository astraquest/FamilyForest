import { describe, expect, it } from "vitest";
import { hashToken, signAccessToken, verifyAccessToken } from "./auth.js";

describe("auth helpers", () => {
  it("hashes refresh tokens deterministically", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
  });

  it("round-trips access tokens", () => {
    const token = signAccessToken({
      id: "11111111-1111-4111-8111-111111111111",
      email: "demo@familyforest.app",
      full_name: "Demo Owner",
    });

    expect(verifyAccessToken(token).email).toBe("demo@familyforest.app");
  });
});
