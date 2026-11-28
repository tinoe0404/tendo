import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  set: vi.fn(),
  where: vi.fn(),
  returning: vi.fn(),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
}));

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();

  return { ...actual, eq: mocks.eq };
});

vi.mock("../client", () => ({
  db: { update: mocks.update },
}));

import { updateProfileForUser } from "./profile";
import { users } from "../schema";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.update.mockReturnValue({ set: mocks.set });
  mocks.set.mockReturnValue({ where: mocks.where });
  mocks.where.mockReturnValue({ returning: mocks.returning });
  mocks.returning.mockResolvedValue([
    { name: "Updated Name", email: "user@example.com" },
  ]);
});

describe("profile database query", () => {
  it("updates only the authenticated user's name and returns safe profile fields", async () => {
    const result = await updateProfileForUser(USER_ID, {
      name: "Updated Name",
    });

    expect(result).toEqual({
      name: "Updated Name",
      email: "user@example.com",
    });
    expect(mocks.update).toHaveBeenCalledWith(users);
    expect(mocks.set).toHaveBeenCalledWith({
      name: "Updated Name",
      updatedAt: expect.any(Date),
    });
    expect(mocks.eq).toHaveBeenCalledWith(users.id, USER_ID);
    expect(mocks.where).toHaveBeenCalledWith({
      column: users.id,
      value: USER_ID,
    });
    expect(mocks.returning).toHaveBeenCalledWith({
      name: users.name,
      email: users.email,
    });
  });

  it("returns null when the user row is no longer available", async () => {
    mocks.returning.mockResolvedValueOnce([]);

    await expect(
      updateProfileForUser(USER_ID, { name: "Updated Name" }),
    ).resolves.toBeNull();
  });
});
