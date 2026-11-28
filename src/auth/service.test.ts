import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createLoginSession: vi.fn(),
  createUserAndSession: vi.fn(),
  findUserForLogin: vi.fn(),
  findUserForPasswordChange: vi.fn(),
  updatePasswordAndRevokeOtherSessions: vi.fn(),
  clearEmailLoginRateLimit: vi.fn(),
  isLoginAttemptAllowed: vi.fn(),
  hashPassword: vi.fn(async (password: string) => `argon2id-test:${password}`),
  verifyPassword: vi.fn(
    async (passwordHash: string, password: string) =>
      passwordHash === `argon2id-test:${password}`,
  ),
}));

vi.mock("../db/queries/auth", () => ({
  createLoginSession: mocks.createLoginSession,
  createUserAndSession: mocks.createUserAndSession,
  findUserForLogin: mocks.findUserForLogin,
  findUserForPasswordChange: mocks.findUserForPasswordChange,
  updatePasswordAndRevokeOtherSessions:
    mocks.updatePasswordAndRevokeOtherSessions,
}));

vi.mock("./rate-limit", () => ({
  clearEmailLoginRateLimit: mocks.clearEmailLoginRateLimit,
  isLoginAttemptAllowed: mocks.isLoginAttemptAllowed,
}));

vi.mock("./password", () => ({
  hashPassword: mocks.hashPassword,
  verifyPassword: mocks.verifyPassword,
}));

import { changePassword, login, registerAccount } from "./service";
import { registrationSchema, passwordChangeSchema } from "../schemas/auth";

const user = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  name: "Tendo User",
  email: "user@example.com",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isLoginAttemptAllowed.mockResolvedValue(true);
  mocks.clearEmailLoginRateLimit.mockResolvedValue(undefined);
  mocks.createLoginSession.mockResolvedValue("session-id");
  mocks.updatePasswordAndRevokeOtherSessions.mockResolvedValue(true);
});

describe("authentication service", () => {
  it("registers users with a password hash and stores only a session hash", async () => {
    mocks.createUserAndSession.mockImplementation(
      async (input: { passwordHash: string; tokenHash: string }) => {
        expect(input.passwordHash).toBe("argon2id-test:a secure passphrase");
        expect(input.tokenHash).toMatch(/^[a-f0-9]{64}$/);
        return user;
      },
    );
    const input = registrationSchema.parse({
      name: user.name,
      email: user.email,
      password: "a secure passphrase",
      confirmPassword: "a secure passphrase",
    });

    const result = await registerAccount(input);

    expect(result?.user).toEqual(user);
    expect(result?.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(result).not.toHaveProperty("tokenHash");
    expect(result?.user).not.toHaveProperty("passwordHash");
  });

  it("does not create a session when registration encounters an existing email", async () => {
    mocks.createUserAndSession.mockResolvedValue(null);
    const input = registrationSchema.parse({
      name: user.name,
      email: user.email,
      password: "a secure passphrase",
      confirmPassword: "a secure passphrase",
    });

    await expect(registerAccount(input)).resolves.toBeNull();
  });

  it("normalizes login email and returns only safe user fields", async () => {
    mocks.findUserForLogin.mockResolvedValue({
      ...user,
      passwordHash: "argon2id-test:a secure passphrase",
    });

    const result = await login(" USER@Example.COM ", "a secure passphrase");

    expect(mocks.findUserForLogin).toHaveBeenCalledWith("user@example.com");
    expect(result?.user).toEqual(user);
    expect(result?.user).not.toHaveProperty("passwordHash");
    expect(mocks.createLoginSession).toHaveBeenCalledOnce();
  });

  it("returns the same failed-login result for wrong passwords and unknown users", async () => {
    mocks.findUserForLogin.mockResolvedValue({
      ...user,
      passwordHash: "argon2id-test:a secure passphrase",
    });

    await expect(login(user.email, "incorrect password")).resolves.toBeNull();
    expect(mocks.createLoginSession).not.toHaveBeenCalled();

    mocks.findUserForLogin.mockResolvedValue(null);
    await expect(
      login("missing@example.com", "incorrect password"),
    ).resolves.toBeNull();
    expect(mocks.createLoginSession).not.toHaveBeenCalled();
  });

  it("blocks rate-limited logins before looking up an account", async () => {
    mocks.isLoginAttemptAllowed.mockResolvedValue(false);

    await expect(login(user.email, "a secure passphrase")).resolves.toBeNull();
    expect(mocks.findUserForLogin).not.toHaveBeenCalled();
  });

  it("updates the password only after verifying the current password", async () => {
    mocks.findUserForPasswordChange.mockResolvedValue({
      passwordHash: "argon2id-test:current passphrase",
    });
    const input = passwordChangeSchema.parse({
      currentPassword: "current passphrase",
      newPassword: "new secure passphrase",
      confirmPassword: "new secure passphrase",
    });

    await expect(
      changePassword(input, user.id, "current-session-id"),
    ).resolves.toBe(true);
    expect(mocks.updatePasswordAndRevokeOtherSessions).toHaveBeenCalledWith({
      userId: user.id,
      currentSessionId: "current-session-id",
      passwordHash: "argon2id-test:new secure passphrase",
      expectedPasswordHash: "argon2id-test:current passphrase",
    });

    await expect(
      changePassword(
        { ...input, currentPassword: "incorrect" },
        user.id,
        "current-session-id",
      ),
    ).resolves.toBe(false);
    expect(mocks.updatePasswordAndRevokeOtherSessions).toHaveBeenCalledOnce();
  });
});
