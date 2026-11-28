import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  from: vi.fn(),
  where: vi.fn(),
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
    eq: mocks.eq,
    inArray: mocks.inArray,
    asc: mocks.asc,
  };
});

vi.mock("../client", () => ({
  db: { select: mocks.select },
}));

import { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { tasks } from "../schema";
import { listRecommendationCandidatesForUser } from "./recommendations";
import { recommendTasks } from "@/planning/recommendations";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";
const PLAN_DATE = "2026-11-28";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.select.mockReturnValue({ from: mocks.from });
  mocks.from.mockReturnValue({ where: mocks.where });
  mocks.where.mockReturnValue({ orderBy: mocks.orderBy });
  mocks.orderBy.mockResolvedValue([]);
});

describe("recommendation candidate query", () => {
  it("limits candidate tasks to the authenticated owner and active statuses", async () => {
    await listRecommendationCandidatesForUser(USER_ID, PLAN_DATE);

    expect(mocks.eq).toHaveBeenCalledWith(tasks.userId, USER_ID);
    expect(mocks.inArray).toHaveBeenCalledWith(tasks.status, [
      "open",
      "in_progress",
    ]);
    expect(mocks.select.mock.calls[0]?.[0]).toHaveProperty("carriedForward");
    expect(mocks.orderBy).toHaveBeenCalledWith(
      { direction: "asc", column: tasks.createdAt },
      { direction: "asc", column: tasks.id },
    );
  });

  it("excludes tasks already linked to the requested plan date", async () => {
    await listRecommendationCandidatesForUser(USER_ID, PLAN_DATE);

    const candidateConditions = mocks.and.mock.calls.find(
      (conditions) => conditions.length === 3,
    );
    const notPlannedCondition = candidateConditions?.find(
      (condition) => condition instanceof SQL,
    );

    expect(notPlannedCondition).toBeInstanceOf(SQL);
    if (!(notPlannedCondition instanceof SQL)) {
      throw new Error("The current-plan exclusion must be a SQL condition.");
    }

    const query = new PgDialect().sqlToQuery(notPlannedCondition);
    expect(query.sql.toLowerCase()).toContain("not exists");
    expect(query.params).toContain(USER_ID);
    expect(query.params).toContain(PLAN_DATE);
  });

  it("uses only earlier unfinished plan entries to identify carry-forward tasks", async () => {
    await listRecommendationCandidatesForUser(USER_ID, PLAN_DATE);

    const selection = mocks.select.mock.calls[0]?.[0] as
      { carriedForward?: unknown } | undefined;
    expect(selection?.carriedForward).toBeInstanceOf(SQL);
    if (!(selection?.carriedForward instanceof SQL)) {
      throw new Error(
        "Carry-forward status must come from persisted plan rows.",
      );
    }

    const query = new PgDialect().sqlToQuery(selection.carriedForward);
    expect(query.sql.toLowerCase()).toContain("previous_plan.plan_date <");
    expect(query.sql.toLowerCase()).toContain(
      "previous_link.plan_status = 'planned'",
    );
    expect(query.sql.toLowerCase()).not.toContain(
      "previous_link.plan_status = 'completed'",
    );
    expect(query.params).toContain(USER_ID);
    expect(query.params).toContain(PLAN_DATE);
  });

  it("does not recommend hard-deleted tasks absent from persisted task rows", async () => {
    mocks.orderBy.mockResolvedValueOnce([]);

    const candidates = await listRecommendationCandidatesForUser(
      USER_ID,
      PLAN_DATE,
    );

    expect(recommendTasks(candidates, PLAN_DATE)).toEqual([]);
  });

  it("passes persisted task fields to the deterministic recommendation rules", async () => {
    const persistedTask = {
      id: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
      title: "Handle overdue item",
      priority: "high",
      dueDate: "2026-11-27",
      estimatedDuration: 30,
      createdAt: new Date("2026-11-01T10:00:00.000Z"),
      carriedForward: true,
      status: "in_progress",
    };
    mocks.orderBy.mockResolvedValueOnce([persistedTask]);

    const candidates = await listRecommendationCandidatesForUser(
      USER_ID,
      PLAN_DATE,
    );
    const [recommendation] = recommendTasks(candidates, PLAN_DATE);

    expect(recommendation).toMatchObject({
      taskId: persistedTask.id,
      title: persistedTask.title,
      priority: persistedTask.priority,
      dueDate: persistedTask.dueDate,
      estimatedDuration: persistedTask.estimatedDuration,
      carriedForward: true,
    });
    expect(recommendation?.reasons).toContain("This task is overdue.");
    expect(recommendation?.reasons).toContain("High-priority task.");
    expect(recommendation?.reasons).toContain(
      "Carried forward from a previous plan.",
    );
  });
});
