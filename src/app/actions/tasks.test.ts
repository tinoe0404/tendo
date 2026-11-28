import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentSession: vi.fn(),
  createTaskForUser: vi.fn(),
  logTaskFailure: vi.fn(),
}));

vi.mock("@/auth/session", () => ({
  getCurrentSession: mocks.getCurrentSession,
}));

vi.mock("@/db/queries/tasks", () => ({
  createTaskForUser: mocks.createTaskForUser,
}));

vi.mock("@/tasks/log", () => ({
  logTaskFailure: mocks.logTaskFailure,
}));

import { createTaskAction } from "./tasks";

const USER_A_ID = "550e8400-e29b-41d4-a716-446655440000";
const USER_B_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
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
});
