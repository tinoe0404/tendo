import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  values: vi.fn(),
  returning: vi.fn(),
}));

vi.mock("../client", () => ({
  db: { insert: mocks.insert },
}));

import { createTaskForUser } from "./tasks";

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

beforeEach(() => {
  vi.clearAllMocks();
  mocks.insert.mockReturnValue({ values: mocks.values });
  mocks.values.mockReturnValue({ returning: mocks.returning });
  mocks.returning.mockResolvedValue([task]);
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
});
