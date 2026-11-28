import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("Argon2id password handling", () => {
  it("hashes passwords and verifies only the matching value", async () => {
    const password = "a secure passphrase";
    const passwordHash = await hashPassword(password);

    expect(passwordHash).not.toContain(password);
    expect(passwordHash.startsWith("$argon2id$")).toBe(true);
    await expect(verifyPassword(passwordHash, password)).resolves.toBe(true);
    await expect(
      verifyPassword(passwordHash, "a different passphrase"),
    ).resolves.toBe(false);
  });
});
