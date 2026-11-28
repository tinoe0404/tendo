import { describe, expect, it } from "vitest";
import { profileUpdateSchema } from "./profile";

describe("profile update schema", () => {
  it("trims and accepts valid profile names", () => {
    expect(profileUpdateSchema.parse({ name: "  Tendo User  " })).toEqual({
      name: "Tendo User",
    });
  });

  it.each(["", " ", "A", "x".repeat(101)])(
    "rejects invalid names: %s",
    (name) => {
      expect(profileUpdateSchema.safeParse({ name }).success).toBe(false);
    },
  );
});
