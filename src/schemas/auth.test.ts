import { describe, expect, it } from "vitest";
import { loginSchema, passwordChangeSchema, registrationSchema } from "./auth";

describe("authentication schemas", () => {
  it("normalizes names and email addresses during registration", () => {
    const result = registrationSchema.safeParse({
      name: "  Tendo User ",
      email: " USER@Example.COM ",
      password: "a secure passphrase",
      confirmPassword: "a secure passphrase",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.name).toBe("Tendo User");
      expect(result.data.email).toBe("user@example.com");
    }
  });

  it("rejects malformed email, weak passwords, and mismatched confirmation", () => {
    expect(
      registrationSchema.safeParse({
        name: "Tendo User",
        email: "not-an-email",
        password: "short",
        confirmPassword: "different",
      }).success,
    ).toBe(false);
    expect(
      registrationSchema.safeParse({
        name: "Tendo User",
        email: "user@example.com",
        password: "a secure passphrase",
        confirmPassword: "another passphrase",
      }).success,
    ).toBe(false);
  });

  it("normalizes login email and requires a non-empty password", () => {
    expect(
      loginSchema.parse({
        email: " USER@Example.COM ",
        password: "passphrase",
      }).email,
    ).toBe("user@example.com");
    expect(
      loginSchema.safeParse({ email: "user@example.com", password: "" })
        .success,
    ).toBe(false);
  });

  it("requires a matching strong new password for password changes", () => {
    expect(
      passwordChangeSchema.safeParse({
        currentPassword: "current",
        newPassword: "new secure passphrase",
        confirmPassword: "new secure passphrase",
      }).success,
    ).toBe(true);
    expect(
      passwordChangeSchema.safeParse({
        currentPassword: "current",
        newPassword: "too short",
        confirmPassword: "too short",
      }).success,
    ).toBe(false);
    expect(
      passwordChangeSchema.safeParse({
        currentPassword: "current",
        newPassword: "new secure passphrase",
        confirmPassword: "different passphrase",
      }).success,
    ).toBe(false);
  });
});
