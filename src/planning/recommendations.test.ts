import { describe, expect, it } from "vitest";
import {
  recommendTasks,
  type RecommendationCandidate,
} from "./recommendations";

const today = "2026-11-28";

function task(
  overrides: Partial<RecommendationCandidate> = {},
): RecommendationCandidate {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    title: "Review notes",
    priority: "low",
    dueDate: null,
    estimatedDuration: null,
    createdAt: new Date("2026-11-01T10:00:00.000Z"),
    carriedForward: false,
    status: "open",
    ...overrides,
  };
}

describe("rule-based planning recommendations", () => {
  it("ranks overdue, due-today, high-priority, and carried-forward tasks by documented score", () => {
    const results = recommendTasks(
      [
        task({ id: "task-overdue", dueDate: "2026-11-27" }),
        task({ id: "task-today", dueDate: today }),
        task({ id: "task-high", priority: "high" }),
        task({ id: "task-carried", carriedForward: true }),
      ],
      today,
    );

    expect(results.map((result) => result.taskId)).toEqual([
      "task-overdue",
      "task-today",
      "task-high",
      "task-carried",
    ]);
    expect(results[0]?.reasons).toContain("This task is overdue.");
    expect(results[1]?.reasons).toContain("This task is due today.");
    expect(results[2]?.reasons).toContain("High-priority task.");
    expect(results[3]?.reasons).toContain(
      "Carried forward from a previous plan.",
    );
    expect(results[3]?.carriedForward).toBe(true);
  });

  it("considers short and moderate durations and explains missing information", () => {
    const results = recommendTasks(
      [
        task({ id: "no-estimate" }),
        task({ id: "moderate", estimatedDuration: 45 }),
        task({ id: "short", estimatedDuration: 20 }),
      ],
      today,
    );

    expect(results.map((result) => result.taskId)).toEqual([
      "short",
      "moderate",
      "no-estimate",
    ]);
    expect(results[0]?.reasons).toContain(
      "A short task that may fit easily into today.",
    );
    expect(results[1]?.reasons).toContain(
      "A moderate-length task to consider for today.",
    );
    expect(results[2]?.reasons).toContain("No time estimate is available.");
    expect(results[2]?.reasons).toContain("No due date is set.");
  });

  it("never recommends completed or cancelled tasks", () => {
    const results = recommendTasks(
      [
        task({
          id: "completed",
          status: "completed",
          priority: "high",
          carriedForward: true,
        }),
        task({ id: "cancelled", status: "cancelled", priority: "high" }),
      ],
      today,
    );

    expect(results).toEqual([]);
  });

  it("removes duplicate task recommendations and merges carry-forward evidence", () => {
    const candidate = task({ id: "duplicate", carriedForward: false });
    const results = recommendTasks(
      [candidate, { ...candidate, carriedForward: true }],
      today,
    );

    expect(results).toHaveLength(1);
    expect(results[0]?.carriedForward).toBe(true);
    expect(results[0]?.reasons).toContain(
      "Carried forward from a previous plan.",
    );
  });

  it("explains multiple applicable recommendation signals", () => {
    const [result] = recommendTasks(
      [
        task({
          id: "multiple-reasons",
          dueDate: "2026-11-27",
          priority: "high",
          carriedForward: true,
          estimatedDuration: 20,
        }),
      ],
      today,
    );

    expect(result?.reasons).toEqual([
      "This task is overdue.",
      "High-priority task.",
      "Carried forward from a previous plan.",
      "A short task that may fit easily into today.",
    ]);
  });

  it("uses deterministic due-date, priority, duration, creation, and ID tie-breakers", () => {
    const results = recommendTasks(
      [
        task({
          id: "b-task",
          priority: "medium",
          dueDate: "2026-11-30",
          estimatedDuration: 30,
        }),
        task({
          id: "z-task",
          priority: "high",
          dueDate: "2026-11-30",
          estimatedDuration: 30,
        }),
        task({
          id: "a-task",
          priority: "high",
          dueDate: "2026-11-30",
          estimatedDuration: 30,
        }),
        task({
          id: "earlier-due",
          priority: "high",
          dueDate: "2026-11-29",
          estimatedDuration: 30,
        }),
      ],
      today,
    );

    expect(results.map((result) => result.taskId)).toEqual([
      "earlier-due",
      "a-task",
      "z-task",
      "b-task",
    ]);
  });

  it("uses priority, duration, creation time, and ID for equal-score ties", () => {
    const results = recommendTasks(
      [
        task({
          id: "same-created-z",
          priority: "low",
          dueDate: "2026-12-10",
          estimatedDuration: 90,
          createdAt: new Date("2026-11-02T10:00:00.000Z"),
        }),
        task({
          id: "high-priority",
          priority: "high",
          dueDate: null,
          estimatedDuration: null,
        }),
        task({
          id: "low-priority",
          priority: "low",
          dueDate: null,
          estimatedDuration: 20,
          carriedForward: true,
        }),
        task({
          id: "same-created-a",
          priority: "low",
          dueDate: "2026-12-10",
          estimatedDuration: 90,
          createdAt: new Date("2026-11-02T10:00:00.000Z"),
        }),
        task({
          id: "shorter-long-task",
          priority: "low",
          dueDate: "2026-12-10",
          estimatedDuration: 75,
          createdAt: new Date("2026-11-03T10:00:00.000Z"),
        }),
        task({
          id: "older-task",
          priority: "low",
          dueDate: "2026-12-10",
          estimatedDuration: 90,
          createdAt: new Date("2026-11-01T10:00:00.000Z"),
        }),
        task({
          id: "missing-duration",
          priority: "low",
          dueDate: "2026-12-10",
          estimatedDuration: null,
        }),
      ],
      today,
    );

    expect(results.map((result) => result.taskId)).toEqual([
      "high-priority",
      "low-priority",
      "shorter-long-task",
      "older-task",
      "same-created-a",
      "same-created-z",
      "missing-duration",
    ]);
  });

  it("returns identical results regardless of candidate ordering", () => {
    const candidates = [
      task({ id: "overdue", dueDate: "2026-11-25", priority: "medium" }),
      task({ id: "high", priority: "high", estimatedDuration: 25 }),
      task({ id: "carried", carriedForward: true, dueDate: "2026-11-29" }),
    ];

    expect(recommendTasks(candidates, today)).toEqual(
      recommendTasks([...candidates].reverse(), today),
    );
  });

  it("gives a neutral active task an understandable default explanation", () => {
    const [result] = recommendTasks(
      [task({ dueDate: "2026-12-10", estimatedDuration: 90 })],
      today,
    );

    expect(result?.reasons).toContain(
      "Consider whether this longer task fits today's schedule.",
    );
  });

  it("does not score or expose invalid task duration estimates", () => {
    const [result] = recommendTasks([task({ estimatedDuration: 0 })], today);

    expect(result?.estimatedDuration).toBeNull();
    expect(result?.reasons).toContain(
      "The saved time estimate is invalid and should be updated.",
    );
    expect(result?.reasons).not.toContain(
      "A short task that may fit easily into today.",
    );
  });
});
