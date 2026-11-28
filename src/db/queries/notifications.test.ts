import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  from: vi.fn(),
  where: vi.fn(),
  limit: vi.fn(),
  orderBy: vi.fn(),
  sqlClient: vi.fn(),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  desc: vi.fn((column: unknown) => ({ direction: "desc", column })),
  and: vi.fn((...conditions: unknown[]) => ({ conditions })),
  or: vi.fn((...conditions: unknown[]) => ({ conditions })),
}));

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();

  return {
    ...actual,
    and: mocks.and,
    desc: mocks.desc,
    eq: mocks.eq,
    or: mocks.or,
  };
});

vi.mock("../client", () => ({
  db: { select: mocks.select },
  sqlClient: mocks.sqlClient,
}));

import {
  defaultNotificationPreferences,
  getNotificationPreferencesForUser,
  listNotificationHistoryForUser,
  saveNotificationPreferencesForUser,
} from "./notifications";
import { notificationDeliveries, notificationPreferences } from "../schema";

const USER_A_ID = "550e8400-e29b-41d4-a716-446655440000";
const USER_B_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const preferences = {
  enabled: true,
  browserEnabled: true,
  emailEnabled: false,
  dueDateReminders: true,
  dueDateLeadDays: 3 as const,
  plannedTaskReminders: false,
  overdueReminders: true,
  dailyReminderTime: "08:30",
  timeZone: "America/New_York",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.select.mockReturnValue({ from: mocks.from });
  mocks.from.mockReturnValue({ where: mocks.where });
  mocks.where.mockReturnValue({
    limit: mocks.limit,
    orderBy: mocks.orderBy,
  });
  mocks.limit.mockResolvedValue([]);
  mocks.orderBy.mockReturnValue({ limit: mocks.limit });
  mocks.sqlClient.mockResolvedValue([]);
});

describe("notification database queries", () => {
  it("loads preferences for only the requested user and uses safe defaults", async () => {
    await expect(getNotificationPreferencesForUser(USER_A_ID)).resolves.toEqual(
      defaultNotificationPreferences,
    );

    mocks.limit.mockResolvedValueOnce([preferences]);

    await expect(getNotificationPreferencesForUser(USER_B_ID)).resolves.toEqual(
      preferences,
    );

    expect(mocks.eq).toHaveBeenNthCalledWith(
      1,
      notificationPreferences.userId,
      USER_A_ID,
    );
    expect(mocks.eq).toHaveBeenNthCalledWith(
      2,
      notificationPreferences.userId,
      USER_B_ID,
    );
  });

  it("upserts user-owned preferences without scheduling or sending notifications", async () => {
    await saveNotificationPreferencesForUser(USER_A_ID, preferences);

    const [query, ...parameters] = mocks.sqlClient.mock.calls[0] ?? [];
    const queryText = query.join(" ");

    expect(parameters).toContain(USER_A_ID);
    expect(parameters).toContain(preferences.timeZone);
    expect(queryText).toContain("ON CONFLICT (user_id)");
    expect(queryText).toContain("UPDATE notification_deliveries");
    expect(queryText).toContain(
      "notification_deliveries.user_id = saved.user_id",
    );
    expect(queryText).not.toContain("INSERT INTO notification_deliveries");
    expect(mocks.sqlClient).toHaveBeenCalledOnce();
  });

  it("lists notification history only for the requested account", async () => {
    await listNotificationHistoryForUser(USER_B_ID);

    expect(mocks.select).toHaveBeenCalledOnce();
    expect(mocks.eq).toHaveBeenCalledWith(
      notificationDeliveries.userId,
      USER_B_ID,
    );
    expect(mocks.desc).toHaveBeenCalledWith(notificationDeliveries.createdAt);
    expect(mocks.limit).toHaveBeenCalledWith(30);
  });
});
