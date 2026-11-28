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
  count: vi.fn(() => "count"),
  desc: vi.fn((column: unknown) => ({ direction: "desc", column })),
  lt: vi.fn((column: unknown, value: unknown) => ({ column, value })),
}));

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();

  return {
    ...actual,
    and: mocks.and,
    count: mocks.count,
    desc: mocks.desc,
    eq: mocks.eq,
    inArray: mocks.inArray,
    lt: mocks.lt,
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
  carryForwardDailyPlanTaskForUser,
  completeDailyPlanTaskForUser,
  confirmDailyPlanForUser,
  createDailyPlanForUser,
  getDailyPlanForUser,
  getDailyPlanHistoryForUser,
  listDailyPlanHistoryDatesForUser,
  listAvailableDailyPlanTasksForUser,
  removeDailyPlanTaskForUser,
  reorderDailyPlanTasksForUser,
  updateDailyPlanAvailabilityForUser,
} from "./daily-plans";
import { dailyPlanTasks, dailyPlans, tasks } from "../schema";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";
const PLAN_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const PLAN_TASK_ID = "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4";
const PLAN_DATE = "2026-11-28";
const plan = { id: PLAN_ID, availableMinutes: 240, confirmedAt: null };
const plannedTask = {
  planTaskId: PLAN_TASK_ID,
  taskId: PLAN_TASK_ID,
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

  it("reads historical snapshots in recorded order without joining mutable tasks", async () => {
    const historicalTask = {
      taskId: PLAN_TASK_ID,
      position: 2,
      title: "Original title",
      description: "Original description",
      priority: "high",
      dueDate: "2026-11-27",
      estimatedDuration: 45,
      planStatus: "planned",
      carriedForward: true,
      completedAt: null,
    };
    mocks.limit.mockResolvedValueOnce([{ ...plan, planDate: PLAN_DATE }]);
    mocks.orderBy.mockResolvedValueOnce([historicalTask]);

    await expect(
      getDailyPlanHistoryForUser(USER_ID, PLAN_DATE),
    ).resolves.toEqual({
      id: PLAN_ID,
      planDate: PLAN_DATE,
      availableMinutes: 240,
      confirmedAt: null,
      tasks: [historicalTask],
    });

    expect(mocks.eq).toHaveBeenCalledWith(dailyPlans.userId, USER_ID);
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlans.planDate, PLAN_DATE);
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlanTasks.dailyPlanId, PLAN_ID);
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlanTasks.userId, USER_ID);
    expect(mocks.select.mock.calls[1]?.[0]).toMatchObject({
      title: dailyPlanTasks.taskTitle,
      priority: dailyPlanTasks.taskPriority,
      position: dailyPlanTasks.position,
      carriedForward: dailyPlanTasks.carriedForward,
    });
    expect(mocks.orderBy).toHaveBeenCalledWith(
      { direction: "asc", column: dailyPlanTasks.position },
      { direction: "asc", column: dailyPlanTasks.id },
    );
    expect(mocks.innerJoin).not.toHaveBeenCalled();
    expect(mocks.sqlClient).not.toHaveBeenCalled();
  });

  it("paginates only the authenticated user's previous plan dates", async () => {
    const planDates = [{ planDate: "2026-11-27" }];
    mocks.select
      .mockImplementationOnce(() => ({
        from: () => ({ where: () => Promise.resolve([{ total: 21 }]) }),
      }))
      .mockImplementationOnce(() => ({
        from: () => ({
          where: () => ({
            orderBy: () => ({
              limit: () => ({
                offset: () => Promise.resolve(planDates),
              }),
            }),
          }),
        }),
      }));

    await expect(
      listDailyPlanHistoryDatesForUser(USER_ID, PLAN_DATE, 2, 20),
    ).resolves.toEqual({ plans: planDates, total: 21 });
    expect(mocks.eq).toHaveBeenCalledWith(dailyPlans.userId, USER_ID);
    expect(mocks.lt).toHaveBeenCalledWith(dailyPlans.planDate, PLAN_DATE);
    expect(mocks.desc).toHaveBeenCalledWith(dailyPlans.planDate);
  });

  it("serializes additions and prevents duplicate active task membership", async () => {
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
    const planLockQuery = mocks.sqlClient.mock.calls[0]?.[0];
    const addQuery = mocks.sqlClient.mock.calls[1]?.[0];
    expect(
      Array.isArray(planLockQuery) ? planLockQuery.join("") : "",
    ).toContain("FOR UPDATE");
    expect(Array.isArray(addQuery) ? addQuery.join("") : "").toContain(
      "FOR UPDATE",
    );
    const addQueryText = Array.isArray(addQuery) ? addQuery.join("") : "";
    expect(addQueryText).toContain("status IN ('open', 'in_progress')");
    expect(addQueryText).toContain(
      "ON CONFLICT (daily_plan_id, task_id) DO NOTHING",
    );
    expect(addQueryText).toContain("carried_forward");
    expect(addQueryText).toContain("task_title");
    expect(addQueryText).toContain("task_description");
    expect(addQueryText).toContain("task_priority");
    expect(addQueryText).toContain("active_task.title");
    expect(addQueryText).toContain("previous_plan.plan_date <");
    expect(addQueryText).toContain("previous_link.plan_status = 'planned'");
    expect(addQueryText).toContain(
      "previous_link.user_id = active_task.user_id",
    );
    expect(addQueryText).not.toContain("INSERT INTO tasks");
    expect(mocks.sqlClient.mock.calls[1]).toContain(PLAN_DATE);
    expect(mocks.sqlClient.mock.calls[1]).toContain(USER_ID);
  });

  it("returns null when the plan task already exists or no plan is available", async () => {
    mocks.sqlClientTransaction.mockResolvedValueOnce([[{ id: PLAN_ID }], []]);

    await expect(
      addTaskToDailyPlanForUser(USER_ID, PLAN_DATE, PLAN_TASK_ID),
    ).resolves.toBeNull();
  });

  it("carries the existing task forward transactionally without duplicating it", async () => {
    mocks.sqlClient.mockResolvedValueOnce([{ id: PLAN_TASK_ID }]);

    await expect(
      carryForwardDailyPlanTaskForUser(
        USER_ID,
        PLAN_DATE,
        "2026-11-29",
        PLAN_TASK_ID,
      ),
    ).resolves.toBe(PLAN_TASK_ID);

    const query = mocks.sqlClient.mock.calls[0]?.[0];
    const queryText = Array.isArray(query) ? query.join("") : "";
    expect(queryText).toContain("daily_plans.plan_date =");
    expect(queryText).toContain("daily_plan_tasks.plan_status = 'planned'");
    expect(queryText).toContain("tasks.status IN ('open', 'in_progress')");
    expect(queryText).toContain("FOR UPDATE OF daily_plan_tasks, tasks");
    expect(queryText).toContain("INSERT INTO daily_plans");
    expect(queryText).toContain("INSERT INTO daily_plan_tasks");
    expect(queryText).toContain("task_title");
    expect(queryText).toContain("source_task.title");
    expect(queryText).toContain(
      "ON CONFLICT (daily_plan_id, task_id) DO NOTHING",
    );
    expect(queryText).not.toContain("INSERT INTO tasks");
    expect(mocks.sqlClient.mock.calls[0]).toContain(USER_ID);
    expect(mocks.sqlClient.mock.calls[0]).toContain(PLAN_DATE);
    expect(mocks.sqlClient.mock.calls[0]).toContain("2026-11-29");
    expect(mocks.sqlClient.mock.calls[0]).toContain(PLAN_TASK_ID);
  });

  it("returns null when the source task or target plan is unavailable", async () => {
    mocks.sqlClient.mockResolvedValueOnce([]);

    await expect(
      carryForwardDailyPlanTaskForUser(
        USER_ID,
        PLAN_DATE,
        "2026-11-29",
        PLAN_TASK_ID,
      ),
    ).resolves.toBeNull();
  });

  it("returns the existing planned link on retries and preserves task identity", async () => {
    const anotherPlanTaskId = "d9428888-b0c6-4e31-8c5f-434db9f8ac3f";
    mocks.sqlClient
      .mockResolvedValueOnce([{ id: PLAN_TASK_ID }])
      .mockResolvedValueOnce([{ id: PLAN_TASK_ID }])
      .mockResolvedValueOnce([{ id: anotherPlanTaskId }]);

    await expect(
      carryForwardDailyPlanTaskForUser(
        USER_ID,
        PLAN_DATE,
        "2026-11-29",
        PLAN_TASK_ID,
      ),
    ).resolves.toBe(PLAN_TASK_ID);
    await expect(
      carryForwardDailyPlanTaskForUser(
        USER_ID,
        PLAN_DATE,
        "2026-11-29",
        PLAN_TASK_ID,
      ),
    ).resolves.toBe(PLAN_TASK_ID);
    await expect(
      carryForwardDailyPlanTaskForUser(
        USER_ID,
        PLAN_DATE,
        "2026-11-30",
        PLAN_TASK_ID,
      ),
    ).resolves.toBe(anotherPlanTaskId);

    expect(mocks.sqlClient).toHaveBeenCalledTimes(3);
    for (const [index, call] of mocks.sqlClient.mock.calls.entries()) {
      expect(call).toContain(USER_ID);
      expect(call).toContain(PLAN_TASK_ID);
      expect(call).toContain(index === 2 ? "2026-11-30" : "2026-11-29");
      const query = call[0];
      const queryText = Array.isArray(query) ? query.join("") : "";
      expect(queryText).toContain(
        "ON CONFLICT (daily_plan_id, task_id) DO NOTHING",
      );
      expect(queryText).toContain("existing_plan_task.plan_status = 'planned'");
      expect(queryText).not.toContain("INSERT INTO tasks");
    }
  });

  it("completes a plan entry atomically using the owner, date, and entry ID", async () => {
    mocks.sqlClientTransaction.mockResolvedValueOnce([
      [{ id: PLAN_ID }],
      [{ id: PLAN_TASK_ID }],
    ]);

    const result = await completeDailyPlanTaskForUser(
      USER_ID,
      PLAN_DATE,
      PLAN_TASK_ID,
    );
    const [queryStrings, ...parameters] = mocks.sqlClient.mock.calls[1] ?? [];
    const queryText = Array.isArray(queryStrings) ? queryStrings.join("") : "";

    expect(result).toBe(true);
    expect(parameters).toContain(USER_ID);
    expect(parameters).toContain(PLAN_DATE);
    expect(parameters).toContain(PLAN_TASK_ID);
    expect(queryText).toContain("FOR UPDATE OF tasks");
    expect(queryText).toContain("UPDATE tasks");
    expect(queryText).toContain("UPDATE daily_plan_tasks");
    expect(queryText).toContain("completed_at = COALESCE");
    expect(queryText).toContain("UPDATE daily_plans");
    const lockQuery = mocks.sqlClient.mock.calls[0]?.[0];
    expect(Array.isArray(lockQuery) ? lockQuery.join("") : "").toContain(
      "FOR UPDATE",
    );
    expect(mocks.sqlClientTransaction).toHaveBeenCalledOnce();
  });

  it("returns false when the scoped plan task no longer exists", async () => {
    mocks.sqlClientTransaction.mockResolvedValueOnce([[{ id: PLAN_ID }], []]);

    await expect(
      completeDailyPlanTaskForUser(USER_ID, PLAN_DATE, PLAN_TASK_ID),
    ).resolves.toBe(false);
  });

  it("creates a plan idempotently for an owner and date", async () => {
    mocks.sqlClient.mockResolvedValueOnce([{ id: PLAN_ID }]);

    await expect(createDailyPlanForUser(USER_ID, PLAN_DATE)).resolves.toBe(
      true,
    );

    const query = mocks.sqlClient.mock.calls[0]?.[0];
    const queryText = Array.isArray(query) ? query.join("") : "";
    expect(queryText).toContain("ON CONFLICT (user_id, plan_date)");
    expect(queryText).toContain("available_minutes");
    expect(mocks.sqlClient.mock.calls[0]).toContain(USER_ID);
    expect(mocks.sqlClient.mock.calls[0]).toContain(PLAN_DATE);
  });

  it("upserts available minutes for one owner plan and date", async () => {
    mocks.sqlClient.mockResolvedValueOnce([{ id: PLAN_ID }]);

    await expect(
      updateDailyPlanAvailabilityForUser(USER_ID, PLAN_DATE, 240),
    ).resolves.toBe(true);

    const query = mocks.sqlClient.mock.calls[0]?.[0];
    const queryText = Array.isArray(query) ? query.join("") : "";
    expect(queryText).toContain("INSERT INTO daily_plans");
    expect(queryText).toContain("ON CONFLICT (user_id, plan_date)");
    expect(queryText).toContain(
      "available_minutes = EXCLUDED.available_minutes",
    );
    expect(mocks.sqlClient.mock.calls[0]).toContain(USER_ID);
    expect(mocks.sqlClient.mock.calls[0]).toContain(PLAN_DATE);
    expect(mocks.sqlClient.mock.calls[0]).toContain(240);
  });

  it("lists only unplanned active tasks scoped to the owner and date", async () => {
    mocks.sqlClient.mockResolvedValueOnce([
      {
        id: PLAN_TASK_ID,
        title: "Prepare notes",
        priority: "high",
        status: "open",
        dueDate: PLAN_DATE,
        estimatedDuration: 30,
      },
    ]);

    const result = await listAvailableDailyPlanTasksForUser(USER_ID, PLAN_DATE);

    expect(result).toHaveLength(1);
    const query = mocks.sqlClient.mock.calls[0]?.[0];
    const queryText = Array.isArray(query) ? query.join("") : "";
    expect(queryText).toContain("tasks.user_id");
    expect(queryText).toContain("tasks.status IN ('open', 'in_progress')");
    expect(queryText).toContain("NOT EXISTS");
    expect(queryText).toContain("daily_plans.plan_date");
    expect(mocks.sqlClient.mock.calls[0]).toContain(USER_ID);
    expect(mocks.sqlClient.mock.calls[0]).toContain(PLAN_DATE);
  });

  it("marks a plan entry skipped without deleting its historical association", async () => {
    mocks.sqlClientTransaction.mockResolvedValueOnce([
      [{ id: PLAN_ID }],
      [{ id: PLAN_TASK_ID }],
    ]);

    await expect(
      removeDailyPlanTaskForUser(USER_ID, PLAN_DATE, PLAN_TASK_ID),
    ).resolves.toBe(true);

    const removalQuery = mocks.sqlClient.mock.calls[1]?.[0];
    const queryText = Array.isArray(removalQuery) ? removalQuery.join("") : "";
    expect(queryText).toContain("UPDATE daily_plan_tasks");
    expect(queryText).toContain("plan_status = 'skipped'");
    expect(queryText).not.toContain("DELETE FROM daily_plan_tasks");
    expect(queryText).not.toContain("DELETE FROM tasks");
    expect(queryText).toContain("daily_plans.plan_date");
    expect(queryText).toContain("daily_plan_tasks.user_id");
    expect(mocks.sqlClientTransaction).toHaveBeenCalledOnce();
  });

  it("rejects removing a missing or foreign plan link", async () => {
    mocks.sqlClientTransaction.mockResolvedValueOnce([[{ id: PLAN_ID }], []]);

    await expect(
      removeDailyPlanTaskForUser(USER_ID, PLAN_DATE, PLAN_TASK_ID),
    ).resolves.toBe(false);
  });

  it("reorders visible tasks while preserving skipped history positions", async () => {
    const secondPlanTaskId = "d9428888-b0c6-4e31-8c5f-434db9f8ac3f";
    const orderedIds = [secondPlanTaskId, PLAN_TASK_ID];
    mocks.sqlClientTransaction.mockResolvedValueOnce([
      [{ id: PLAN_ID }],
      [{ id: PLAN_TASK_ID }, { id: secondPlanTaskId }],
      [{ id: secondPlanTaskId }, { id: PLAN_TASK_ID }],
    ]);

    await expect(
      reorderDailyPlanTasksForUser(USER_ID, PLAN_DATE, orderedIds),
    ).resolves.toBe(true);

    expect(mocks.sqlClientTransaction).toHaveBeenCalledOnce();
    expect(mocks.sqlClient.mock.calls).toHaveLength(3);
    const lockQuery = mocks.sqlClient.mock.calls[0]?.[0];
    const shiftQuery = mocks.sqlClient.mock.calls[1]?.[0];
    const reorderQuery = mocks.sqlClient.mock.calls[2]?.[0];
    expect(Array.isArray(lockQuery) ? lockQuery.join("") : "").toContain(
      "FOR UPDATE",
    );
    expect(Array.isArray(shiftQuery) ? shiftQuery.join("") : "").toContain(
      "position_offset",
    );
    const reorderText = Array.isArray(reorderQuery)
      ? reorderQuery.join("")
      : "";
    expect(reorderText).toContain("WITH ORDINALITY");
    expect(reorderText).toContain("UPDATE daily_plan_tasks");
    expect(reorderText).toContain("UNION ALL");
    expect(reorderText).toContain("plan_status = 'skipped'");
    expect(reorderText).toContain("position - valid_plan.position_offset");
    expect(reorderText).toContain("UPDATE daily_plans");
    expect(mocks.sqlClient.mock.calls[1]).toContain(USER_ID);
    expect(mocks.sqlClient.mock.calls[1]).toContain(PLAN_DATE);
  });

  it("rejects a stale task order after membership changes", async () => {
    mocks.sqlClientTransaction.mockResolvedValueOnce([
      [{ id: PLAN_ID }],
      [{ id: PLAN_TASK_ID }],
      [],
    ]);

    await expect(
      reorderDailyPlanTasksForUser(USER_ID, PLAN_DATE, [
        PLAN_TASK_ID,
        "d9428888-b0c6-4e31-8c5f-434db9f8ac3f",
      ]),
    ).resolves.toBe(false);
  });

  it("confirms only a non-empty owner's plan", async () => {
    mocks.sqlClientTransaction.mockResolvedValueOnce([
      [{ id: PLAN_ID }],
      [{ id: PLAN_ID }],
    ]);

    await expect(confirmDailyPlanForUser(USER_ID, PLAN_DATE)).resolves.toBe(
      true,
    );

    const lockQuery = mocks.sqlClient.mock.calls[0]?.[0];
    const query = mocks.sqlClient.mock.calls[1]?.[0];
    expect(Array.isArray(lockQuery) ? lockQuery.join("") : "").toContain(
      "FOR UPDATE",
    );
    const queryText = Array.isArray(query) ? query.join("") : "";
    expect(queryText).toContain("confirmed_at = now()");
    expect(queryText).toContain("daily_plan_tasks");
    expect(queryText).toContain("daily_plans.user_id");
    expect(mocks.sqlClient.mock.calls[0]).toContain(USER_ID);
    expect(mocks.sqlClient.mock.calls[0]).toContain(PLAN_DATE);
    expect(mocks.sqlClientTransaction).toHaveBeenCalledOnce();
  });
});
