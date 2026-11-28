import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  values: vi.fn(),
  returning: vi.fn(),
  update: vi.fn(),
  updateSet: vi.fn(),
  updateWhere: vi.fn(),
  updateReturning: vi.fn(),
  delete: vi.fn(),
  deleteWhere: vi.fn(),
  deleteReturning: vi.fn(),
  select: vi.fn(),
  from: vi.fn(),
  where: vi.fn(),
  groupBy: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  and: vi.fn((...conditions: unknown[]) => ({ conditions })),
  inArray: vi.fn((column: unknown, values: unknown[]) => ({
    column,
    values,
  })),
  asc: vi.fn((column: unknown) => ({ direction: "asc", column })),
  desc: vi.fn((column: unknown) => ({ direction: "desc", column })),
  gt: vi.fn((column: unknown, value: unknown) => ({
    operator: "gt",
    column,
    value,
  })),
  ilike: vi.fn((column: unknown, value: unknown) => ({
    operator: "ilike",
    column,
    value,
  })),
  isNull: vi.fn((column: unknown) => ({ operator: "isNull", column })),
  lt: vi.fn((column: unknown, value: unknown) => ({
    operator: "lt",
    column,
    value,
  })),
  or: vi.fn((...conditions: unknown[]) => ({ operator: "or", conditions })),
}));

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();

  return {
    ...actual,
    and: mocks.and,
    eq: mocks.eq,
    inArray: mocks.inArray,
    asc: mocks.asc,
    desc: mocks.desc,
    gt: mocks.gt,
    ilike: mocks.ilike,
    isNull: mocks.isNull,
    lt: mocks.lt,
    or: mocks.or,
  };
});

vi.mock("../client", () => ({
  db: {
    insert: mocks.insert,
    update: mocks.update,
    delete: mocks.delete,
    select: mocks.select,
  },
}));

import {
  createTaskForUser,
  deleteTaskForUser,
  getTaskCountsForUser,
  listActiveTasksForUser,
  listCompletedTasksForUser,
  rescheduleTaskForUser,
  setTaskCompletionForUser,
  updateTaskForUser,
} from "./tasks";
import { taskCompletionHistory, tasks } from "../schema";

const userId = "550e8400-e29b-41d4-a716-446655440000";
const task = {
  id: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
  title: "Prepare notes",
  description: null,
  priority: "medium",
  status: "open",
  dueDate: null,
  estimatedDuration: null,
};
const taskInput = {
  title: "Prepare notes",
  description: "Bring the draft",
  priority: "high" as const,
  dueDate: "2026-12-01",
  estimatedDuration: 45,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.insert.mockReturnValue({ values: mocks.values });
  mocks.values.mockReturnValue({ returning: mocks.returning });
  mocks.returning.mockResolvedValue([task]);
  mocks.update.mockReturnValue({ set: mocks.updateSet });
  mocks.updateSet.mockReturnValue({ where: mocks.updateWhere });
  mocks.updateWhere.mockReturnValue({ returning: mocks.updateReturning });
  mocks.updateReturning.mockResolvedValue([{ id: task.id }]);
  mocks.delete.mockReturnValue({ where: mocks.deleteWhere });
  mocks.deleteWhere.mockReturnValue({ returning: mocks.deleteReturning });
  mocks.deleteReturning.mockResolvedValue([{ id: task.id }]);
  mocks.select.mockReturnValue({ from: mocks.from });
  mocks.from.mockReturnValue({ where: mocks.where });
  mocks.where.mockReturnValue({
    groupBy: mocks.groupBy,
    limit: mocks.limit,
    orderBy: mocks.orderBy,
  });
  mocks.groupBy.mockResolvedValue([
    { status: "open", count: 2 },
    { status: "in_progress", count: 1 },
    { status: "completed", count: 4 },
    { status: "cancelled", count: 3 },
  ]);
  mocks.orderBy.mockReturnValue({ limit: mocks.limit });
  mocks.limit.mockResolvedValue([]);
});

describe("task database queries", () => {
  it("uses the owner and database defaults for a title-only task", async () => {
    const result = await createTaskForUser(userId, {
      title: "Prepare notes",
      description: undefined,
      priority: undefined,
      dueDate: undefined,
      estimatedDuration: undefined,
    });

    expect(result).toEqual(task);
    expect(mocks.values).toHaveBeenCalledWith({
      userId,
      title: "Prepare notes",
      description: null,
      priority: "medium",
      status: "open",
      dueDate: null,
      estimatedDuration: null,
      completedAt: null,
    });
  });

  it("fails explicitly if the database returns no created task", async () => {
    mocks.returning.mockResolvedValue([]);

    await expect(
      createTaskForUser(userId, {
        title: "Prepare notes",
        description: undefined,
        priority: undefined,
        dueDate: undefined,
        estimatedDuration: undefined,
      }),
    ).rejects.toThrow("The database did not return the created task.");
  });

  it("updates only the owner's task and preserves its creation timestamp", async () => {
    const updated = await updateTaskForUser(userId, task.id, taskInput);

    expect(updated).toBe(true);
    expect(mocks.updateSet).toHaveBeenCalledWith({
      title: taskInput.title,
      description: taskInput.description,
      priority: taskInput.priority,
      dueDate: taskInput.dueDate,
      estimatedDuration: taskInput.estimatedDuration,
      updatedAt: expect.any(Date),
    });
    expect(mocks.eq).toHaveBeenCalledWith(tasks.id, task.id);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
  });

  it("returns false when the task is not owned by the user", async () => {
    mocks.updateReturning.mockResolvedValue([]);

    await expect(updateTaskForUser(userId, task.id, taskInput)).resolves.toBe(
      false,
    );
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
  });

  it("reschedules only an active task owned by the user", async () => {
    const updated = await rescheduleTaskForUser(userId, task.id, "2026-11-28");

    expect(updated).toBe(true);
    expect(mocks.updateSet).toHaveBeenCalledWith({
      dueDate: "2026-11-28",
      updatedAt: expect.any(Date),
    });
    expect(mocks.eq).toHaveBeenCalledWith(tasks.id, task.id);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
    expect(mocks.inArray).toHaveBeenCalledWith(tasks.status, [
      "open",
      "in_progress",
    ]);
  });

  it("does not reschedule completed or foreign tasks", async () => {
    mocks.updateReturning.mockResolvedValueOnce([]);

    await expect(
      rescheduleTaskForUser(userId, task.id, "2026-12-01"),
    ).resolves.toBe(false);
    expect(mocks.inArray).toHaveBeenCalledWith(tasks.status, [
      "open",
      "in_progress",
    ]);
  });

  it("deletes only the owner's task", async () => {
    const deleted = await deleteTaskForUser(userId, task.id);

    expect(deleted).toBe(true);
    expect(mocks.delete).toHaveBeenCalledWith(tasks);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.id, task.id);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
    expect(mocks.delete).not.toHaveBeenCalledWith(taskCompletionHistory);
  });

  it("returns false when the task is not owned by the user during deletion", async () => {
    mocks.deleteReturning.mockResolvedValue([]);

    await expect(deleteTaskForUser(userId, task.id)).resolves.toBe(false);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
  });

  it("completes an active task with matching completion and update timestamps", async () => {
    const updated = await setTaskCompletionForUser(userId, task.id, true);
    const values = mocks.updateSet.mock.calls[0]?.[0];

    expect(updated).toBe(true);
    expect(values).toMatchObject({ status: "completed" });
    expect(values?.completedAt).toBeInstanceOf(Date);
    expect(values?.completedAt).toBe(values?.updatedAt);
    expect(mocks.inArray).toHaveBeenCalledWith(tasks.status, [
      "open",
      "in_progress",
    ]);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
  });

  it("reopens a completed task and clears its completion timestamp", async () => {
    const reopened = await setTaskCompletionForUser(userId, task.id, false);
    const values = mocks.updateSet.mock.calls[0]?.[0];

    expect(reopened).toBe(true);
    expect(values).toMatchObject({
      status: "open",
      completedAt: null,
      updatedAt: expect.any(Date),
    });
    expect(mocks.eq).toHaveBeenCalledWith(tasks.status, "completed");
  });

  it("treats a repeated completion request as an unchanged success", async () => {
    mocks.updateReturning.mockResolvedValue([]);
    mocks.limit.mockResolvedValue([{ status: "completed" }]);

    await expect(setTaskCompletionForUser(userId, task.id, true)).resolves.toBe(
      true,
    );
    expect(mocks.updateSet).toHaveBeenCalledOnce();
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
  });

  it("treats a repeated reopen request as an unchanged success", async () => {
    mocks.updateReturning.mockResolvedValue([]);
    mocks.limit.mockResolvedValue([{ status: "open" }]);

    await expect(
      setTaskCompletionForUser(userId, task.id, false),
    ).resolves.toBe(true);
    expect(mocks.updateSet).toHaveBeenCalledOnce();
    expect(mocks.eq).toHaveBeenCalledWith(tasks.status, "completed");
  });

  it("does not change another user's task status", async () => {
    mocks.updateReturning.mockResolvedValue([]);
    mocks.limit.mockResolvedValue([]);

    await expect(setTaskCompletionForUser(userId, task.id, true)).resolves.toBe(
      false,
    );
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
  });

  it("counts active and completed tasks without counting cancelled tasks", async () => {
    await expect(getTaskCountsForUser(userId)).resolves.toEqual({
      active: 3,
      completed: 4,
      total: 7,
    });
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
    expect(mocks.groupBy).toHaveBeenCalledWith(tasks.status);
  });

  it("filters completed history by owner and completed status", async () => {
    await listCompletedTasksForUser(userId);

    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.status, "completed");
    expect(mocks.orderBy).toHaveBeenCalledOnce();
    expect(mocks.limit).not.toHaveBeenCalled();
  });

  it("excludes completed tasks from the active list query", async () => {
    await listActiveTasksForUser(userId, { limit: 5 });

    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
    expect(mocks.inArray).toHaveBeenCalledWith(tasks.status, [
      "open",
      "in_progress",
    ]);
    expect(mocks.limit).toHaveBeenCalledWith(5);
  });

  it("combines escaped title/description search with priority and due filters", async () => {
    await listActiveTasksForUser(userId, {
      filters: {
        q: "draft_10%",
        priority: "high",
        due: "overdue",
        sort: "priority",
      },
      todayDate: "2026-11-28",
    });

    expect(mocks.ilike).toHaveBeenCalledWith(tasks.title, "%draft\\_10\\%%");
    expect(mocks.ilike).toHaveBeenCalledWith(
      tasks.description,
      "%draft\\_10\\%%",
    );
    expect(mocks.or).toHaveBeenCalledOnce();
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.priority, "high");
    expect(mocks.lt).toHaveBeenCalledWith(tasks.dueDate, "2026-11-28");
    expect(mocks.inArray).toHaveBeenCalledWith(tasks.status, [
      "open",
      "in_progress",
    ]);
  });

  it.each(["high", "medium", "low"] as const)(
    "filters to %s priority tasks",
    async (priority) => {
      await listActiveTasksForUser(userId, {
        filters: {
          q: "",
          priority,
          due: "all",
          sort: "recent",
        },
      });

      expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
      expect(mocks.eq).toHaveBeenCalledWith(tasks.priority, priority);
    },
  );

  it.each([
    ["overdue", "lt"],
    ["today", "eq"],
    ["upcoming", "gt"],
    ["no-date", "isNull"],
  ] as const)(
    "applies the %s due-date filter in SQL",
    async (due, operator) => {
      await listActiveTasksForUser(userId, {
        filters: { q: "", priority: "all", due, sort: "recent" },
        todayDate: "2026-11-28",
      });

      if (operator === "lt") {
        expect(mocks.lt).toHaveBeenCalledWith(tasks.dueDate, "2026-11-28");
      } else if (operator === "eq") {
        expect(mocks.eq).toHaveBeenCalledWith(tasks.dueDate, "2026-11-28");
      } else if (operator === "gt") {
        expect(mocks.gt).toHaveBeenCalledWith(tasks.dueDate, "2026-11-28");
      } else {
        expect(mocks.isNull).toHaveBeenCalledWith(tasks.dueDate);
      }
    },
  );

  it.each([
    ["recent", "desc", tasks.createdAt, tasks.id],
    ["oldest", "asc", tasks.createdAt, tasks.id],
  ] as const)(
    "sorts %s tasks deterministically",
    async (sort, direction, createdAt, id) => {
      await listActiveTasksForUser(userId, {
        filters: { q: "", priority: "all", due: "all", sort },
      });

      const order = direction === "asc" ? mocks.asc : mocks.desc;
      expect(order).toHaveBeenNthCalledWith(1, createdAt);
      expect(order).toHaveBeenNthCalledWith(2, id);
      expect(mocks.orderBy).toHaveBeenCalledOnce();
    },
  );

  it.each(["due-date", "priority", "duration"] as const)(
    "uses stable tie-breakers when sorting by %s",
    async (sort) => {
      await listActiveTasksForUser(userId, {
        filters: { q: "", priority: "all", due: "all", sort },
      });

      expect(mocks.desc).toHaveBeenNthCalledWith(1, tasks.createdAt);
      expect(mocks.desc).toHaveBeenNthCalledWith(2, tasks.id);
      expect(mocks.orderBy).toHaveBeenCalledOnce();
    },
  );
});
