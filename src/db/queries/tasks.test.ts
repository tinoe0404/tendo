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
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  and: vi.fn((...conditions: unknown[]) => ({ conditions })),
}));

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();

  return { ...actual, and: mocks.and, eq: mocks.eq };
});

vi.mock("../client", () => ({
  db: {
    insert: mocks.insert,
    update: mocks.update,
    delete: mocks.delete,
  },
}));

import {
  createTaskForUser,
  deleteTaskForUser,
  updateTaskForUser,
} from "./tasks";
import { tasks } from "../schema";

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

  it("deletes only the owner's task", async () => {
    const deleted = await deleteTaskForUser(userId, task.id);

    expect(deleted).toBe(true);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.id, task.id);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
  });

  it("returns false when the task is not owned by the user during deletion", async () => {
    mocks.deleteReturning.mockResolvedValue([]);

    await expect(deleteTaskForUser(userId, task.id)).resolves.toBe(false);
    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, userId);
  });
});
