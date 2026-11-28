import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sqlClient: vi.fn(),
  getNotificationPreferencesForUser: vi.fn(),
}));

vi.mock("../client", () => ({
  sqlClient: mocks.sqlClient,
}));

vi.mock("./notifications", () => ({
  getNotificationPreferencesForUser: mocks.getNotificationPreferencesForUser,
}));

import { getDashboardStatisticsForUser } from "./dashboard-statistics";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";
const TIME_ZONE = "America/New_York";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getNotificationPreferencesForUser.mockResolvedValue({
    enabled: false,
    browserEnabled: false,
    emailEnabled: false,
    dueDateReminders: true,
    dueDateLeadDays: 1,
    plannedTaskReminders: true,
    overdueReminders: false,
    dailyReminderTime: "09:00",
    timeZone: TIME_ZONE,
  });
});

describe("dashboard statistics query", () => {
  it("uses the user's timezone date and scopes both aggregates to the user", async () => {
    mocks.sqlClient.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    const statistics = await getDashboardStatisticsForUser(
      USER_ID,
      new Date("2026-11-29T04:30:00.000Z"),
    );

    expect(statistics.timeZoneDate).toBe("2026-11-28");
    expect(statistics.weekly.startDate).toBe("2026-11-22");
    expect(statistics.comparison.previousStartDate).toBe("2026-11-15");
    expect(mocks.getNotificationPreferencesForUser).toHaveBeenCalledWith(
      USER_ID,
    );
    expect(mocks.sqlClient).toHaveBeenCalledTimes(2);

    const [completionCall, planCall] = mocks.sqlClient.mock.calls;
    expect(completionCall).toContain(USER_ID);
    expect(completionCall).toContain(TIME_ZONE);
    expect(completionCall).toContain("2026-11-15");
    expect(completionCall).toContain("2026-11-29");
    expect(planCall).toContain(USER_ID);
    expect(planCall).toContain(TIME_ZONE);
    expect(planCall).toContain("2026-11-15");
    expect(planCall).toContain("2026-11-29");

    const planQuery = planCall?.[0] as TemplateStringsArray;
    expect(planQuery.join(" ")).toContain("history.user_id = plans.user_id");
    expect(planQuery.join(" ")).toContain("plan_tasks.user_id = plans.user_id");
  });

  it("attributes instants around local midnight and a DST transition by local date", async () => {
    mocks.sqlClient.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    const beforeLocalMidnight = await getDashboardStatisticsForUser(
      USER_ID,
      new Date("2025-03-09T04:30:00.000Z"),
    );
    expect(beforeLocalMidnight.timeZoneDate).toBe("2025-03-08");

    mocks.sqlClient.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    const afterDaylightSavingJump = await getDashboardStatisticsForUser(
      USER_ID,
      new Date("2025-03-09T07:30:00.000Z"),
    );
    expect(afterDaylightSavingJump.timeZoneDate).toBe("2025-03-09");

    const completionQuery = mocks.sqlClient.mock.calls[2]?.[0] as
      TemplateStringsArray | undefined;
    expect(completionQuery?.join(" ")).toContain("AT TIME ZONE");
  });
});
