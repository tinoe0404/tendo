import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentSession: vi.fn(),
  getDailyReviewForUser: vi.fn(),
  carryForwardDailyPlanTaskForUser: vi.fn(),
  logTaskFailure: vi.fn(),
}));

vi.mock("@/auth/session", () => ({
  getCurrentSession: mocks.getCurrentSession,
}));

vi.mock("@/db/queries/daily-review", () => ({
  getDailyReviewForUser: mocks.getDailyReviewForUser,
}));

vi.mock("@/db/queries/daily-plans", () => ({
  carryForwardDailyPlanTaskForUser: mocks.carryForwardDailyPlanTaskForUser,
}));

vi.mock("@/tasks/log", () => ({
  logTaskFailure: mocks.logTaskFailure,
}));

import {
  carryForwardReviewTaskAction,
  getDailyReviewAction,
} from "./daily-review";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";
const PLAN_TASK_ID = "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4";
const planDate = "2026-11-28";
const nextDate = "2026-11-29";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentSession.mockResolvedValue({
    user: { id: USER_ID, name: "User A", email: "a@example.com" },
  });
  mocks.getDailyReviewForUser.mockResolvedValue({
    id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    availableMinutes: 120,
    tasks: [
      {
        planStatus: "completed",
        dueDate: null,
        estimatedDuration: 30,
        carriedForward: false,
      },
    ],
  });
  mocks.carryForwardDailyPlanTaskForUser.mockResolvedValue(PLAN_TASK_ID);
});

describe("Daily Review server actions", () => {
  it("loads the requested user's review and calculates its recorded statistics", async () => {
    const result = await getDailyReviewAction(planDate);

    expect(result).toMatchObject({
      ok: true,
      statistics: {
        totalTaskCount: 1,
        completedTaskCount: 1,
        unfinishedTaskCount: 0,
        completionPercentage: 100,
        allocatedMinutes: 30,
      },
    });
    expect(mocks.getDailyReviewForUser).toHaveBeenCalledWith(USER_ID, planDate);
  });

  it("rejects invalid dates before database access", async () => {
    const result = await getDailyReviewAction("2026-02-30");

    expect(result).toEqual({
      ok: false,
      error: "The date is invalid. Please try again.",
    });
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.getDailyReviewForUser).not.toHaveBeenCalled();
  });

  it("requires authentication to load a review", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await getDailyReviewAction(planDate);

    expect(result).toEqual({
      ok: false,
      error: "Sign in to view your daily review.",
    });
    expect(mocks.getDailyReviewForUser).not.toHaveBeenCalled();
  });

  it("returns empty statistics when no plan exists for the selected date", async () => {
    mocks.getDailyReviewForUser.mockResolvedValue(null);

    const result = await getDailyReviewAction(planDate);

    expect(result).toMatchObject({
      ok: true,
      review: null,
      statistics: {
        totalTaskCount: 0,
        completedTaskCount: 0,
        unfinishedTaskCount: 0,
        completionPercentage: 0,
        availableMinutes: null,
        allocatedMinutes: 0,
      },
    });
  });

  it("carries an existing unfinished task to the selected future date", async () => {
    const result = await carryForwardReviewTaskAction({
      sourceDate: planDate,
      targetDate: nextDate,
      planTaskId: PLAN_TASK_ID,
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.carryForwardDailyPlanTaskForUser).toHaveBeenCalledWith(
      USER_ID,
      planDate,
      nextDate,
      PLAN_TASK_ID,
    );
  });

  it("rejects a target date that is not after the reviewed date", async () => {
    const result = await carryForwardReviewTaskAction({
      sourceDate: planDate,
      targetDate: planDate,
      planTaskId: PLAN_TASK_ID,
    });

    expect(result).toEqual({
      ok: false,
      error: "Choose a valid future day for this task.",
    });
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.carryForwardDailyPlanTaskForUser).not.toHaveBeenCalled();
  });

  it("prevents unauthenticated and cross-user carry-forward updates", async () => {
    mocks.getCurrentSession.mockResolvedValueOnce(null);

    await expect(
      carryForwardReviewTaskAction({
        sourceDate: planDate,
        targetDate: nextDate,
        planTaskId: PLAN_TASK_ID,
      }),
    ).resolves.toEqual({
      ok: false,
      error: "Sign in to carry forward this task.",
    });
    expect(mocks.carryForwardDailyPlanTaskForUser).not.toHaveBeenCalled();

    mocks.carryForwardDailyPlanTaskForUser.mockResolvedValueOnce(null);

    await expect(
      carryForwardReviewTaskAction({
        sourceDate: planDate,
        targetDate: nextDate,
        planTaskId: PLAN_TASK_ID,
      }),
    ).resolves.toMatchObject({ ok: false });
    expect(mocks.carryForwardDailyPlanTaskForUser).toHaveBeenCalledWith(
      USER_ID,
      planDate,
      nextDate,
      PLAN_TASK_ID,
    );
  });
});
