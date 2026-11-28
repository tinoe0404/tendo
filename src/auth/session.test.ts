import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createLoginSession: vi.fn(),
  deleteSessionByTokenHash: vi.fn(),
  findSessionByTokenHash: vi.fn(),
}));

vi.mock("../db/queries/auth", () => ({
  createLoginSession: mocks.createLoginSession,
  deleteSessionByTokenHash: mocks.deleteSessionByTokenHash,
  findSessionByTokenHash: mocks.findSessionByTokenHash,
}));

import {
  createSessionCredentials,
  hashSessionToken,
  revokeSessionToken,
  validateSessionToken,
} from "./session";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("database session tokens", () => {
  it("generates unpredictable cookie tokens and stores a one-way hash", () => {
    const first = createSessionCredentials(new Date("2026-01-01T00:00:00Z"));
    const second = createSessionCredentials(new Date("2026-01-01T00:00:00Z"));

    expect(first.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(second.token).not.toBe(first.token);
    expect(first.tokenHash).toBe(hashSessionToken(first.token));
    expect(first.tokenHash).not.toContain(first.token);
    expect(first.expiresAt.getTime() - Date.parse("2026-01-01T00:00:00Z")).toBe(
      30 * 24 * 60 * 60 * 1000,
    );
  });

  it("rejects revoked or expired sessions and deletes expired records", async () => {
    const { token, tokenHash } = createSessionCredentials();
    mocks.findSessionByTokenHash.mockResolvedValueOnce(null);

    await expect(validateSessionToken(token)).resolves.toBeNull();

    mocks.findSessionByTokenHash.mockResolvedValueOnce({
      id: "session-id",
      userId: "550e8400-e29b-41d4-a716-446655440000",
      expiresAt: new Date("2025-01-01T00:00:00Z"),
      user: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "Tendo User",
        email: "user@example.com",
      },
    });

    await expect(
      validateSessionToken(token, new Date("2026-01-01T00:00:00Z")),
    ).resolves.toBeNull();
    expect(mocks.deleteSessionByTokenHash).toHaveBeenCalledWith(tokenHash);
  });

  it("returns only the user belonging to the matching active session", async () => {
    const { token } = createSessionCredentials();
    const session = {
      id: "session-id",
      userId: "550e8400-e29b-41d4-a716-446655440000",
      expiresAt: new Date("2027-01-01T00:00:00Z"),
      user: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "Tendo User",
        email: "user@example.com",
      },
    };
    mocks.findSessionByTokenHash.mockResolvedValue(session);

    await expect(
      validateSessionToken(token, new Date("2026-01-01T00:00:00Z")),
    ).resolves.toEqual(session);
    expect(mocks.findSessionByTokenHash).toHaveBeenCalledWith(
      hashSessionToken(token),
    );
  });

  it("revokes valid tokens by hash and ignores malformed tokens", async () => {
    const { token } = createSessionCredentials();

    await revokeSessionToken("not-a-session-token");
    expect(mocks.deleteSessionByTokenHash).not.toHaveBeenCalled();

    await revokeSessionToken(token);
    expect(mocks.deleteSessionByTokenHash).toHaveBeenCalledWith(
      hashSessionToken(token),
    );
  });
});
