import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentSession: vi.fn(),
  createTaskForUser: vi.fn(),
  updateTaskForUser: vi.fn(),
  deleteTaskForUser: vi.fn(),
  rescheduleTaskForUser: vi.fn(),
  setTaskCompletionForUser: vi.fn(),
  logTaskFailure: vi.fn(),
}));

vi.mock("@/auth/session", () => ({
  getCurrentSession: mocks.getCurrentSession,
}));

vi.mock("@/db/queries/tasks", () => ({
  createTaskForUser: mocks.createTaskForUser,
  updateTaskForUser: mocks.updateTaskForUser,
  deleteTaskForUser: mocks.deleteTaskForUser,
  rescheduleTaskForUser: mocks.rescheduleTaskForUser,
  setTaskCompletionForUser: mocks.setTaskCompletionForUser,
}));

vi.mock("@/tasks/log", () => ({
  logTaskFailure: mocks.logTaskFailure,
}));

import {
  createTaskAction,
  deleteTaskAction,
  rescheduleTaskAction,
  setTaskCompletionAction,
  updateTaskAction,
} from "./tasks";

const USER_A_ID = "550e8400-e29b-41d4-a716-446655440000";
const USER_B_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const USER_B_TASK_ID = "d9428888-b0c6-4e31-8c5f-434db9f8ac3f";
const createdTask = {
  id: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
  title: "Prepare notes",
  description: null,
  priority: "medium",
  status: "open",
  dueDate: null,
  estimatedDuration: null,
};

function createFormData(fields: Record<string, string>): FormData {
  const formData = new FormData();

  for (const [key, value] of Object.entries(fields)) {
    formData.set(key, value);
  }

  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentSession.mockResolvedValue({
    id: "session-id",
    userId: USER_A_ID,
    expiresAt: new Date("2027-01-01T00:00:00Z"),
    user: {
      id: USER_A_ID,
      name: "User A",
      email: "a@example.com",
    },
  });
  mocks.createTaskForUser.mockResolvedValue(createdTask);
  mocks.updateTaskForUser.mockResolvedValue(true);
  mocks.deleteTaskForUser.mockResolvedValue(true);
  mocks.rescheduleTaskForUser.mockResolvedValue(true);
  mocks.setTaskCompletionForUser.mockResolvedValue(true);
});

describe("task creation server action", () => {
  it("creates a title-only task for the authenticated user", async () => {
    const result = await createTaskAction(
      createFormData({
        title: "  Prepare notes  ",
        userId: USER_B_ID,
      }),
    );

    expect(result).toEqual({ ok: true, task: createdTask });
    expect(mocks.createTaskForUser).toHaveBeenCalledWith(USER_A_ID, {
      title: "Prepare notes",
      description: undefined,
      priority: undefined,
      dueDate: undefined,
      estimatedDuration: undefined,
    });
  });

  it("passes validated optional details to the database layer", async () => {
    await createTaskAction(
      createFormData({
        title: "Prepare notes",
        description: "Bring the draft",
        priority: "high",
        dueDate: "2026-12-01",
        estimatedDuration: "45",
      }),
    );

    expect(mocks.createTaskForUser).toHaveBeenCalledWith(USER_A_ID, {
      title: "Prepare notes",
      description: "Bring the draft",
      priority: "high",
      dueDate: "2026-12-01",
      estimatedDuration: 45,
    });
  });

  it("rejects unauthenticated creation", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await createTaskAction(
      createFormData({ title: "Prepare notes" }),
    );

    expect(result).toEqual({
      ok: false,
      error: "Sign in to create a task.",
    });
    expect(mocks.createTaskForUser).not.toHaveBeenCalled();
  });

  it("returns a safe error when persistence fails", async () => {
    const databaseError = new Error("private database detail");
    mocks.createTaskForUser.mockRejectedValue(databaseError);

    const result = await createTaskAction(
      createFormData({ title: "Prepare notes" }),
    );

    expect(result).toEqual({
      ok: false,
      error: "We couldn't save that task. Please try again.",
    });
    expect(mocks.logTaskFailure).toHaveBeenCalledWith("create", databaseError);
    expect(JSON.stringify(result)).not.toContain("private database detail");
  });

  it("updates the existing task with validated fields for the session owner", async () => {
    const result = await updateTaskAction(
      createFormData({
        taskId: createdTask.id,
        title: "Updated title",
        description: "",
        priority: "low",
        dueDate: "2026-12-01",
        estimatedDuration: "30",
        userId: USER_B_ID,
      }),
    );

    expect(result).toEqual({ ok: true });
    expect(mocks.updateTaskForUser).toHaveBeenCalledWith(
      USER_A_ID,
      createdTask.id,
      {
        title: "Updated title",
        description: undefined,
        priority: "low",
        dueDate: "2026-12-01",
        estimatedDuration: 30,
      },
    );
  });

  it("rejects invalid update data before writing", async () => {
    const result = await updateTaskAction(
      createFormData({
        taskId: createdTask.id,
        title: "Updated title",
        priority: "urgent",
      }),
    );

    expect(result).toMatchObject({ ok: false });
    expect(mocks.updateTaskForUser).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated updates", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await updateTaskAction(
      createFormData({ taskId: createdTask.id, title: "Updated title" }),
    );

    expect(result).toEqual({
      ok: false,
      error: "Sign in to update a task.",
    });
    expect(mocks.updateTaskForUser).not.toHaveBeenCalled();
  });

  it("does not reveal or update another user's task", async () => {
    mocks.updateTaskForUser.mockResolvedValue(false);

    const result = await updateTaskAction(
      createFormData({
        taskId: USER_B_TASK_ID,
        title: "Attempted change",
      }),
    );

    expect(result).toEqual({
      ok: false,
      error: "This task is no longer available.",
    });
    expect(mocks.updateTaskForUser).toHaveBeenCalledWith(
      USER_A_ID,
      USER_B_TASK_ID,
      expect.any(Object),
    );
  });

  it("returns a safe error if an update fails", async () => {
    mocks.updateTaskForUser.mockRejectedValue(new Error("private db detail"));

    const result = await updateTaskAction(
      createFormData({ taskId: createdTask.id, title: "Updated title" }),
    );

    expect(result).toEqual({
      ok: false,
      error: "We couldn't update that task. Please try again.",
    });
    expect(mocks.logTaskFailure).toHaveBeenCalledWith(
      "update",
      expect.any(Error),
    );
  });

  it("reschedules an existing task for the authenticated user", async () => {
    const result = await rescheduleTaskAction({
      taskId: createdTask.id,
      dueDate: "2026-11-28",
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.rescheduleTaskForUser).toHaveBeenCalledWith(
      USER_A_ID,
      createdTask.id,
      "2026-11-28",
    );
    expect(mocks.createTaskForUser).not.toHaveBeenCalled();
  });

  it("rejects an invalid reschedule date without writing", async () => {
    const result = await rescheduleTaskAction({
      taskId: createdTask.id,
      dueDate: "2026-02-30",
    });

    expect(result).toMatchObject({ ok: false });
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.rescheduleTaskForUser).not.toHaveBeenCalled();
  });

  it("does not let a user reschedule another user's task", async () => {
    mocks.rescheduleTaskForUser.mockResolvedValue(false);

    const result = await rescheduleTaskAction({
      taskId: USER_B_TASK_ID,
      dueDate: "2026-12-01",
    });

    expect(result).toEqual({
      ok: false,
      error: "This active task is no longer available.",
    });
    expect(mocks.rescheduleTaskForUser).toHaveBeenCalledWith(
      USER_A_ID,
      USER_B_TASK_ID,
      "2026-12-01",
    );
  });

  it("deletes a task for the authenticated owner", async () => {
    const result = await deleteTaskAction(createdTask.id);

    expect(result).toEqual({ ok: true });
    expect(mocks.deleteTaskForUser).toHaveBeenCalledWith(
      USER_A_ID,
      createdTask.id,
    );
  });

  it("rejects unauthenticated deletion", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await deleteTaskAction(createdTask.id);

    expect(result).toEqual({
      ok: false,
      error: "Sign in to delete a task.",
    });
    expect(mocks.deleteTaskForUser).not.toHaveBeenCalled();
  });

  it("does not reveal or delete another user's task", async () => {
    mocks.deleteTaskForUser.mockResolvedValue(false);

    const result = await deleteTaskAction(USER_B_TASK_ID);

    expect(result).toEqual({
      ok: false,
      error: "This task is no longer available.",
    });
    expect(mocks.deleteTaskForUser).toHaveBeenCalledWith(
      USER_A_ID,
      USER_B_TASK_ID,
    );
  });

  it("rejects invalid task IDs before querying", async () => {
    const result = await deleteTaskAction("not-a-uuid");

    expect(result).toEqual({
      ok: false,
      error: "This task is no longer available.",
    });
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.deleteTaskForUser).not.toHaveBeenCalled();
  });

  it("returns a safe error if deletion fails", async () => {
    mocks.deleteTaskForUser.mockRejectedValue(new Error("private db detail"));

    const result = await deleteTaskAction(createdTask.id);

    expect(result).toEqual({
      ok: false,
      error: "We couldn't delete that task. Please try again.",
    });
    expect(mocks.logTaskFailure).toHaveBeenCalledWith(
      "delete",
      expect.any(Error),
    );
  });

  it("completes a task using the authenticated user's ownership", async () => {
    const result = await setTaskCompletionAction(createdTask.id, true);

    expect(result).toEqual({ ok: true });
    expect(mocks.setTaskCompletionForUser).toHaveBeenCalledWith(
      USER_A_ID,
      createdTask.id,
      true,
    );
  });

  it("reopens a task using the authenticated user's ownership", async () => {
    const result = await setTaskCompletionAction(createdTask.id, false);

    expect(result).toEqual({ ok: true });
    expect(mocks.setTaskCompletionForUser).toHaveBeenCalledWith(
      USER_A_ID,
      createdTask.id,
      false,
    );
  });

  it("rejects unauthenticated status changes", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await setTaskCompletionAction(createdTask.id, true);

    expect(result).toEqual({
      ok: false,
      error: "Sign in to update task status.",
    });
    expect(mocks.setTaskCompletionForUser).not.toHaveBeenCalled();
  });

  it("does not change another user's task status", async () => {
    mocks.setTaskCompletionForUser.mockResolvedValue(false);

    const result = await setTaskCompletionAction(USER_B_TASK_ID, true);

    expect(result).toEqual({
      ok: false,
      error: "This task is no longer available.",
    });
    expect(mocks.setTaskCompletionForUser).toHaveBeenCalledWith(
      USER_A_ID,
      USER_B_TASK_ID,
      true,
    );
  });

  it("rejects invalid completion input before database access", async () => {
    const result = await setTaskCompletionAction("invalid-id", true);

    expect(result).toEqual({
      ok: false,
      error: "This task is no longer available.",
    });
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.setTaskCompletionForUser).not.toHaveBeenCalled();
  });

  it("returns a safe error if a status change fails", async () => {
    mocks.setTaskCompletionForUser.mockRejectedValue(
      new Error("private db detail"),
    );

    const result = await setTaskCompletionAction(createdTask.id, true);

    expect(result).toEqual({
      ok: false,
      error: "We couldn't update that task. Please try again.",
    });
    expect(mocks.logTaskFailure).toHaveBeenCalledWith(
      "completion",
      expect.any(Error),
    );
  });
});
