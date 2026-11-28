import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  from: vi.fn(),
  innerJoin: vi.fn(),
  where: vi.fn(),
  limit: vi.fn(),
  orderBy: vi.fn(),
  sqlClientTransaction: vi.fn(),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  and: vi.fn((...conditions: unknown[]) => ({ conditions })),
  inArray: vi.fn((column: unknown, values: unknown[]) => ({
    column,
    values,
  })),
  asc: vi.fn((column: unknown) => ({ direction: "asc", column })),
  sqlClient: vi.fn(),
}));

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();

  return {
    ...actual,
    and: mocks.and,
    eq: mocks.eq,
    inArray: mocks.inArray,
    asc: mocks.asc,
  };
});

vi.mock("../client", () => ({
  db: { select: mocks.select },
  sqlClient: Object.assign(mocks.sqlClient, {
    transaction: mocks.sqlClientTransaction,
  }),
}));

import {
  addTaskToDailyPlanForUser,
  completeDailyPlanTaskForUser,
  getDailyPlanForUser,
} from "./daily-plans";
import { dailyPlanTasks, dailyPlans, tasks } from "../schema";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";
const PLAN_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const PLAN_TASK_ID = "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4";
const PLAN_DATE = "2026-11-28";
const plan = { id: PLAN_ID, availableMinutes: 240 };
const plannedTask = {
  planTaskId: PLAN_TASK_ID,
  title: "Prepare notes",
  priority: "high",
  dueDate: PLAN_DATE,
  estimatedDuration: 30,
  status: "open",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.select.mockReturnValue({ from: mocks.from });
  mocks.from.mockReturnValue({
    where: mocks.where,
    innerJoin: mocks.innerJoin,
  });
  mocks.innerJoin.mockReturnValue({ where: mocks.where });
  mocks.where.mockReturnValue({
    limit: mocks.limit,
    orderBy: mocks.orderBy,
  });
  mocks.limit.mockResolvedValue([plan]);
  mocks.orderBy.mockResolvedValue([plannedTask]);
  mocks.sqlClient.mockResolvedValue([{ id: PLAN_TASK_ID }]);
  mocks.sqlClientTransaction.mockResolvedValue([
    [{ id: PLAN_ID }],
    [{ id: PLAN_TASK_ID }],
  ]);
});

describe("daily plan database queries", () => {
  it("loads only the owner's plan for the requested date and its owned tasks", async () => {
    const result = await getDailyPlanForUser(USER_ID, PLAN_DATE);

    expect(result).toEqual({ ...plan, tasks: [plannedTask] });
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlans.userId, USER_ID);
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlans.planDate, PLAN_DATE);
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlanTasks.dailyPlanId, PLAN_ID);
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlanTasks.userId, USER_ID);
    expect(
      mocks.eq.mock.calls.some(
        ([column, value]) =>
          column === dailyPlanTasks.userId && value === tasks.userId,
      ),
    ).toBe(true);
    expect(mocks.inArray).toHaveBeenCalledWith(dailyPlanTasks.planStatus, [
      "planned",
      "completed",
    ]);
    expect(mocks.inArray).toHaveBeenCalledWith(tasks.status, [
      "open",
      "in_progress",
      "completed",
    ]);
    expect(mocks.orderBy).toHaveBeenCalledWith(
      { direction: "asc", column: dailyPlanTasks.position },
      { direction: "asc", column: dailyPlanTasks.id },
    );
  });

  it("does not query plan entries when no plan exists for the owner and date", async () => {
    mocks.limit.mockResolvedValueOnce([]);

    const result = await getDailyPlanForUser(USER_ID, PLAN_DATE);

    expect(result).toBeNull();
    expect(mocks.select).toHaveBeenCalledOnce();
    expect(mocks.orderBy).not.toHaveBeenCalled();
  });

  it("adds only an active owner's task to an existing plan", async () => {
    const result = await addTaskToDailyPlanForUser(
      USER_ID,
      PLAN_DATE,
      PLAN_TASK_ID,
    );

    expect(result).toBe(PLAN_TASK_ID);
    expect(mocks.sqlClient).toHaveBeenCalledTimes(2);
    expect(mocks.sqlClientTransaction).toHaveBeenCalledOnce();
    expect(mocks.sqlClientTransaction.mock.calls[0]?.[0]).toHaveLength(2);
    expect(mocks.sqlClient.mock.calls[0]).toContain(USER_ID);
    expect(mocks.sqlClient.mock.calls[0]).toContain(PLAN_DATE);
    expect(mocks.sqlClient.mock.calls[1]).toContain(PLAN_TASK_ID);
    expect(mocks.sqlClient.mock.calls[1]).toContain(USER_ID);
  });

  it("returns null when the plan task already exists or no plan is available", async () => {
    mocks.sqlClientTransaction.mockResolvedValueOnce([[{ id: PLAN_ID }], []]);

    await expect(
      addTaskToDailyPlanForUser(USER_ID, PLAN_DATE, PLAN_TASK_ID),
    ).resolves.toBeNull();
  });

  it("completes a plan entry atomically using the owner, date, and entry ID", async () => {
    const result = await completeDailyPlanTaskForUser(
      USER_ID,
      PLAN_DATE,
      PLAN_TASK_ID,
    );
    const [queryStrings, ...parameters] = mocks.sqlClient.mock.calls[0] ?? [];
    const queryText = Array.isArray(queryStrings) ? queryStrings.join("") : "";

    expect(result).toBe(true);
    expect(parameters).toContain(USER_ID);
    expect(parameters).toContain(PLAN_DATE);
    expect(parameters).toContain(PLAN_TASK_ID);
    expect(queryText).toContain("FOR UPDATE OF daily_plan_tasks, tasks");
    expect(queryText).toContain("UPDATE tasks");
    expect(queryText).toContain("UPDATE daily_plan_tasks");
    expect(queryText).toContain("UPDATE daily_plans");
  });

  it("returns false when the scoped plan task no longer exists", async () => {
    mocks.sqlClient.mockResolvedValueOnce([]);

    await expect(
      completeDailyPlanTaskForUser(USER_ID, PLAN_DATE, PLAN_TASK_ID),
    ).resolves.toBe(false);
  });
});
