import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  clearLoginRateLimit: vi.fn(),
  incrementLoginRateLimit: vi.fn(),
  removeExpiredLoginRateLimits: vi.fn(),
}));

vi.mock("../db/queries/auth-rate-limit", () => ({
  clearLoginRateLimit: mocks.clearLoginRateLimit,
  incrementLoginRateLimit: mocks.incrementLoginRateLimit,
  removeExpiredLoginRateLimits: mocks.removeExpiredLoginRateLimits,
}));

import { clearEmailLoginRateLimit, isLoginAttemptAllowed } from "./rate-limit";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AUTH_SECRET", "x".repeat(32));
  mocks.incrementLoginRateLimit.mockResolvedValue(1);
});

describe("login rate limiting", () => {
  it("stores HMAC identifiers instead of raw email addresses or IPs", async () => {
    await expect(
      isLoginAttemptAllowed("user@example.com", "192.0.2.1"),
    ).resolves.toBe(true);

    const emailBucket = mocks.incrementLoginRateLimit.mock.calls[0]?.[0];
    const ipBucket = mocks.incrementLoginRateLimit.mock.calls[1]?.[0];

    expect(emailBucket.keyHash).toMatch(/^[a-f0-9]{64}$/);
    expect(ipBucket.keyHash).toMatch(/^[a-f0-9]{64}$/);
    expect(emailBucket.keyHash).not.toContain("user@example.com");
    expect(ipBucket.keyHash).not.toContain("192.0.2.1");
    expect(mocks.removeExpiredLoginRateLimits).toHaveBeenCalledOnce();
  });

  it("blocks attempts beyond the configured email limit", async () => {
    mocks.incrementLoginRateLimit
      .mockResolvedValueOnce(6)
      .mockResolvedValueOnce(1);

    await expect(
      isLoginAttemptAllowed("user@example.com", "192.0.2.1"),
    ).resolves.toBe(false);
  });

  it("requires a 32-byte secret and clears only the hashed email bucket", async () => {
    vi.stubEnv("AUTH_SECRET", "too-short");

    await expect(clearEmailLoginRateLimit("user@example.com")).rejects.toThrow(
      "AUTH_SECRET must contain at least 32 bytes.",
    );

    vi.stubEnv("AUTH_SECRET", "x".repeat(32));
    await clearEmailLoginRateLimit("user@example.com");

    const [keyHash] = mocks.clearLoginRateLimit.mock.calls[0] ?? [];
    expect(keyHash).toMatch(/^[a-f0-9]{64}$/);
    expect(keyHash).not.toContain("user@example.com");
  });
});
