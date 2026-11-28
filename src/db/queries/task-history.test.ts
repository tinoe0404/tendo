import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
  and: vi.fn((...conditions: unknown[]) => ({ conditions })),
  asc: vi.fn((column: unknown) => ({ direction: "asc", column })),
  desc: vi.fn((column: unknown) => ({ direction: "desc", column })),
  gte: vi.fn((column: unknown, value: unknown) => ({
    operator: "gte",
    column,
    value,
  })),
  ilike: vi.fn((column: unknown, value: unknown) => ({
    operator: "ilike",
    column,
    value,
  })),
  lt: vi.fn((column: unknown, value: unknown) => ({
    operator: "lt",
    column,
    value,
  })),
  count: vi.fn(() => "count"),
}));

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();

  return {
    ...actual,
    and: mocks.and,
    asc: mocks.asc,
    count: mocks.count,
    desc: mocks.desc,
    eq: mocks.eq,
    gte: mocks.gte,
    ilike: mocks.ilike,
    lt: mocks.lt,
  };
});

vi.mock("../client", () => ({
  db: { select: mocks.select },
}));

import { listCompletedTaskHistoryForUser } from "./tasks";
import { taskCompletionHistory } from "../schema";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";
const COMPLETION = {
  id: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
  taskId: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  title: "Finish report",
  description: "Final draft",
  priority: "high",
  dueDate: "2026-11-30",
  estimatedDuration: 45,
  completedAt: new Date("2026-11-28T15:00:00.000Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.select.mockImplementation((selection: Record<string, unknown>) => {
    const isCount = "total" in selection;
    const query = {
      from: () => query,
      where: () => query,
      orderBy: () => query,
      limit: () => query,
      offset: () => query,
      then: (
        resolve: (value: unknown) => unknown,
        reject: (reason: unknown) => unknown,
      ) =>
        Promise.resolve(isCount ? [{ total: 26 }] : [COMPLETION]).then(
          resolve,
          reject,
        ),
    };

    return query;
  });
});

describe("completed task history query", () => {
  it("scopes results to the owner, filters title and completion dates, and paginates", async () => {
    const result = await listCompletedTaskHistoryForUser(USER_ID, {
      q: "90%_done",
      from: "2026-11-01",
      to: "2026-11-28",
      sort: "newest",
      page: 2,
      pageSize: 20,
    });

    expect(result).toEqual({
      completions: [COMPLETION],
      total: 26,
      page: 2,
      pageSize: 20,
      pageCount: 2,
    });
    expect(mocks.eq).toHaveBeenCalledWith(
      taskCompletionHistory.userId,
      USER_ID,
    );
    expect(mocks.ilike).toHaveBeenCalledWith(
      taskCompletionHistory.title,
      "%90\\%\\_done%",
    );
    expect(mocks.gte).toHaveBeenCalledWith(
      taskCompletionHistory.completedAt,
      new Date("2026-11-01T00:00:00.000Z"),
    );
    expect(mocks.lt).toHaveBeenCalledWith(
      taskCompletionHistory.completedAt,
      new Date("2026-11-29T00:00:00.000Z"),
    );
    expect(mocks.desc).toHaveBeenCalledWith(taskCompletionHistory.completedAt);
    expect(mocks.desc).toHaveBeenCalledWith(taskCompletionHistory.id);
  });

  it("sorts old completion records first when requested", async () => {
    await listCompletedTaskHistoryForUser(USER_ID, {
      sort: "oldest",
      page: 1,
      pageSize: 20,
    });

    expect(mocks.asc).toHaveBeenCalledWith(taskCompletionHistory.completedAt);
    expect(mocks.asc).toHaveBeenCalledWith(taskCompletionHistory.id);
    expect(mocks.ilike).not.toHaveBeenCalled();
    expect(mocks.gte).not.toHaveBeenCalled();
    expect(mocks.lt).not.toHaveBeenCalled();
  });
});
