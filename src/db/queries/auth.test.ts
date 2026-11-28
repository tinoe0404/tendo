import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sqlClient: vi.fn(),
  transaction: vi.fn(),
  select: vi.fn(),
  from: vi.fn(),
  where: vi.fn(),
  limit: vi.fn(),
  innerJoin: vi.fn(),
  delete: vi.fn(),
  deleteWhere: vi.fn(),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
}));

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();

  return { ...actual, eq: mocks.eq };
});

vi.mock("../client", () => ({
  db: {
    select: mocks.select,
    delete: mocks.delete,
  },
  sqlClient: Object.assign(mocks.sqlClient, {
    transaction: mocks.transaction,
  }),
}));

import {
  createLoginSession,
  createUserAndSession,
  deleteSessionByTokenHash,
  findSessionByTokenHash,
  updatePasswordAndRevokeOtherSessions,
} from "./auth";
import { sessions, users } from "../schema";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";
const SESSION_ID = "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4";
const TOKEN_HASH = "a".repeat(64);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.sqlClient.mockResolvedValue([]);
  mocks.transaction.mockResolvedValue([[], []]);
  mocks.select.mockReturnValue({ from: mocks.from });
  mocks.from.mockReturnValue({
    where: mocks.where,
    innerJoin: mocks.innerJoin,
  });
  mocks.innerJoin.mockReturnValue({ where: mocks.where });
  mocks.where.mockReturnValue({ limit: mocks.limit });
  mocks.limit.mockResolvedValue([]);
  mocks.delete.mockReturnValue({ where: mocks.deleteWhere });
  mocks.deleteWhere.mockResolvedValue(undefined);
});

describe("authentication database queries", () => {
  it("creates a user and session atomically without returning password hashes", async () => {
    mocks.sqlClient.mockResolvedValueOnce([
      {
        id: USER_ID,
        name: "Test User",
        email: "user@example.com",
      },
    ]);

    const result = await createUserAndSession({
      name: "Test User",
      email: "user@example.com",
      passwordHash: "$argon2id$stored-hash",
      tokenHash: TOKEN_HASH,
      expiresAt: new Date("2027-01-01T00:00:00Z"),
    });

    expect(result).toEqual({
      id: USER_ID,
      name: "Test User",
      email: "user@example.com",
    });
    expect(result).not.toHaveProperty("passwordHash");
    const [query, ...parameters] = mocks.sqlClient.mock.calls[0] ?? [];
    expect(query.join(" ")).toContain("ON CONFLICT (lower(email)) DO NOTHING");
    expect(query.join(" ")).toContain("SELECT id, name, email FROM new_user");
    expect(parameters).toContain("$argon2id$stored-hash");
    expect(parameters).toContain(TOKEN_HASH);
  });

  it("does not create a session when a normalized email already exists", async () => {
    await expect(
      createUserAndSession({
        name: "Another User",
        email: "USER@example.com",
        passwordHash: "$argon2id$stored-hash",
        tokenHash: TOKEN_HASH,
        expiresAt: new Date("2027-01-01T00:00:00Z"),
      }),
    ).resolves.toBeNull();

    const [query] = mocks.sqlClient.mock.calls[0] ?? [];
    expect(query.join(" ")).toContain("ON CONFLICT (lower(email)) DO NOTHING");
    expect(query.join(" ")).toContain(
      "INSERT INTO sessions (user_id, token_hash, expires_at)",
    );
    expect(query.join(" ")).toContain("FROM new_user");
  });

  it("creates a login session only while the stored password hash matches", async () => {
    mocks.transaction.mockResolvedValueOnce([[], [{ id: SESSION_ID }]]);

    await expect(
      createLoginSession({
        userId: USER_ID,
        passwordHash: "$argon2id$stored-hash",
        tokenHash: TOKEN_HASH,
        expiresAt: new Date("2027-01-01T00:00:00Z"),
      }),
    ).resolves.toBe(SESSION_ID);

    const [userLockQuery, sessionInsertQuery] = mocks.sqlClient.mock.calls;
    expect(mocks.transaction.mock.calls[0]?.[0]).toHaveLength(2);
    for (const query of [userLockQuery, sessionInsertQuery]) {
      expect(query?.[0].join(" ")).toContain("password_hash =");
      expect(query).toContain(USER_ID);
      expect(query).toContain("$argon2id$stored-hash");
    }
    expect(userLockQuery?.[0].join(" ")).toContain("FOR UPDATE");
  });

  it("returns no password hash in authenticated session records", async () => {
    const session = {
      id: SESSION_ID,
      userId: USER_ID,
      expiresAt: new Date("2027-01-01T00:00:00Z"),
      user: {
        id: USER_ID,
        name: "Test User",
        email: "user@example.com",
      },
    };
    mocks.limit.mockResolvedValueOnce([session]);

    await expect(findSessionByTokenHash(TOKEN_HASH)).resolves.toEqual(session);

    const selection = mocks.select.mock.calls[0]?.[0] as Record<
      string,
      unknown
    >;
    expect(selection).not.toHaveProperty("passwordHash");
    expect(selection.user).not.toHaveProperty("passwordHash");
    expect(mocks.eq).toHaveBeenCalledWith(sessions.tokenHash, TOKEN_HASH);
    expect(mocks.innerJoin).toHaveBeenCalledWith(users, expect.any(Object));
  });

  it("revokes all other sessions but retains the current session on password change", async () => {
    mocks.transaction.mockResolvedValueOnce([[], [{ updated: true }]]);

    await expect(
      updatePasswordAndRevokeOtherSessions({
        userId: USER_ID,
        currentSessionId: SESSION_ID,
        passwordHash: "$argon2id$new-hash",
        expectedPasswordHash: "$argon2id$old-hash",
      }),
    ).resolves.toBe(true);

    const updateQuery = mocks.sqlClient.mock.calls[1];
    expect(updateQuery?.[0].join(" ")).toContain("password_hash =");
    expect(updateQuery?.[0].join(" ")).toContain("DELETE FROM sessions");
    expect(updateQuery?.[0].join(" ")).toContain("id <>");
    expect(updateQuery).toContain(USER_ID);
    expect(updateQuery).toContain(SESSION_ID);
    expect(updateQuery).toContain("$argon2id$new-hash");
    expect(updateQuery).toContain("$argon2id$old-hash");
  });

  it("deletes a session by its one-way token hash", async () => {
    await deleteSessionByTokenHash(TOKEN_HASH);

    expect(mocks.delete).toHaveBeenCalledWith(sessions);
    expect(mocks.eq).toHaveBeenCalledWith(sessions.tokenHash, TOKEN_HASH);
    expect(mocks.deleteWhere).toHaveBeenCalledWith({
      column: sessions.tokenHash,
      value: TOKEN_HASH,
    });
  });
});
