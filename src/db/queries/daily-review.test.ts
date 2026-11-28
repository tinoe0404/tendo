import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  from: vi.fn(),
  leftJoin: vi.fn(),
  where: vi.fn(),
  limit: vi.fn(),
  orderBy: vi.fn(),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  and: vi.fn((...conditions: unknown[]) => ({ conditions })),
  inArray: vi.fn((column: unknown, values: unknown[]) => ({
    column,
    values,
  })),
  asc: vi.fn((column: unknown) => ({ direction: "asc", column })),
}));

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();

  return {
    ...actual,
    and: mocks.and,
    asc: mocks.asc,
    eq: mocks.eq,
    inArray: mocks.inArray,
  };
});

vi.mock("../client", () => ({
  db: { select: mocks.select },
}));

import { getDailyReviewForUser } from "./daily-review";
import { dailyPlanTasks, dailyPlans, tasks } from "../schema";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";
const PLAN_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const PLAN_DATE = "2026-11-28";
const reviewTask = {
  planTaskId: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
  taskId: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
  title: "Prepare notes",
  priority: "high",
  status: "open",
  dueDate: "2026-11-27",
  estimatedDuration: 30,
  completedAt: null,
  planStatus: "completed",
  carriedForward: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.select.mockReturnValue({ from: mocks.from });
  mocks.from.mockReturnValue({
    where: mocks.where,
    leftJoin: mocks.leftJoin,
  });
  mocks.leftJoin.mockReturnValue({ where: mocks.where });
  mocks.where.mockReturnValue({
    limit: mocks.limit,
    orderBy: mocks.orderBy,
  });
  mocks.limit.mockResolvedValue([{ id: PLAN_ID, availableMinutes: 180 }]);
  mocks.orderBy.mockResolvedValue([reviewTask]);
});

describe("daily review database query", () => {
  it("loads snapshotted plan details and recorded status, including deleted tasks", async () => {
    const result = await getDailyReviewForUser(USER_ID, PLAN_DATE);

    expect(result).toEqual({
      id: PLAN_ID,
      availableMinutes: 180,
      tasks: [reviewTask],
    });
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlans.userId, USER_ID);
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlans.planDate, PLAN_DATE);
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlanTasks.dailyPlanId, PLAN_ID);
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlanTasks.userId, USER_ID);
    expect(mocks.inArray).toHaveBeenCalledWith(dailyPlanTasks.planStatus, [
      "planned",
      "completed",
    ]);
    expect(mocks.leftJoin).toHaveBeenCalledOnce();
    expect(mocks.leftJoin.mock.calls[0]?.[0]).toBe(tasks);
    expect(mocks.select.mock.calls[1]?.[0]).toMatchObject({
      title: dailyPlanTasks.taskTitle,
      priority: dailyPlanTasks.taskPriority,
      dueDate: dailyPlanTasks.taskDueDate,
      estimatedDuration: dailyPlanTasks.taskEstimatedDuration,
      completedAt: dailyPlanTasks.completedAt,
    });
    expect(mocks.orderBy).toHaveBeenCalledWith(
      { direction: "asc", column: dailyPlanTasks.position },
      { direction: "asc", column: dailyPlanTasks.id },
    );
  });

  it("does not query task rows when the user has no plan for that date", async () => {
    mocks.limit.mockResolvedValueOnce([]);

    await expect(getDailyReviewForUser(USER_ID, PLAN_DATE)).resolves.toBeNull();
    expect(mocks.select).toHaveBeenCalledOnce();
    expect(mocks.orderBy).not.toHaveBeenCalled();
  });
});
