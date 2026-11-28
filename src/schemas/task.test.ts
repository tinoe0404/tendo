import { describe, expect, it } from "vitest";
import {
  createTaskSchema,
  rescheduleTaskSchema,
  taskCompletionSchema,
  taskInboxFiltersSchema,
} from "./task";

describe("task creation schema", () => {
  it("accepts a title-only task and normalizes its title", () => {
    expect(
      createTaskSchema.parse({
        title: "  Prepare notes  ",
        description: "",
        priority: "",
        dueDate: "",
        estimatedDuration: "",
      }),
    ).toEqual({
      title: "Prepare notes",
      description: undefined,
      priority: undefined,
      dueDate: undefined,
      estimatedDuration: undefined,
    });
  });

  it("accepts all optional task details", () => {
    expect(
      createTaskSchema.parse({
        title: "Prepare notes",
        description: "  Bring the draft  ",
        priority: "high",
        dueDate: "2026-12-01",
        estimatedDuration: "45",
      }),
    ).toEqual({
      title: "Prepare notes",
      description: "Bring the draft",
      priority: "high",
      dueDate: "2026-12-01",
      estimatedDuration: 45,
    });
  });

  it("rejects empty titles and invalid priority values", () => {
    expect(createTaskSchema.safeParse({ title: "  " }).success).toBe(false);
    expect(
      createTaskSchema.safeParse({
        title: "Prepare notes",
        priority: "urgent",
      }).success,
    ).toBe(false);
  });

  it("rejects oversized titles and descriptions and non-string descriptions", () => {
    expect(
      createTaskSchema.safeParse({
        title: "x".repeat(201),
      }).success,
    ).toBe(false);
    expect(
      createTaskSchema.safeParse({
        title: "Prepare notes",
        description: "x".repeat(5_001),
      }).success,
    ).toBe(false);
    expect(
      createTaskSchema.safeParse({
        title: "Prepare notes",
        description: 123,
      }).success,
    ).toBe(false);
  });

  it.each(["0", "-2", "1.5", "not a number"])(
    "rejects invalid estimated durations: %s",
    (estimatedDuration) => {
      expect(
        createTaskSchema.safeParse({
          title: "Prepare notes",
          estimatedDuration,
        }).success,
      ).toBe(false);
    },
  );

  it("rejects invalid calendar dates", () => {
    expect(
      createTaskSchema.safeParse({
        title: "Prepare notes",
        dueDate: "2026-02-30",
      }).success,
    ).toBe(false);
  });

  it("validates the task completion state-change input", () => {
    expect(
      taskCompletionSchema.safeParse({
        taskId: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
        completed: true,
      }).success,
    ).toBe(true);
    expect(
      taskCompletionSchema.safeParse({
        taskId: "not-a-uuid",
        completed: "true",
      }).success,
    ).toBe(false);
  });

  it("validates rescheduling dates as real ISO calendar dates", () => {
    expect(
      rescheduleTaskSchema.safeParse({
        taskId: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
        dueDate: "2026-11-28",
      }).success,
    ).toBe(true);
    expect(
      rescheduleTaskSchema.safeParse({
        taskId: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
        dueDate: "2026-02-30",
      }).success,
    ).toBe(false);
    expect(
      rescheduleTaskSchema.safeParse({
        taskId: "not-a-uuid",
        dueDate: "2026-12-01",
      }).success,
    ).toBe(false);
  });

  it("normalizes inbox filters and rejects oversized searches", () => {
    expect(
      taskInboxFiltersSchema.parse({
        q: "  proposal  ",
        priority: "high",
        due: "overdue",
        sort: "duration",
      }),
    ).toEqual({
      q: "proposal",
      priority: "high",
      due: "overdue",
      sort: "duration",
    });
    expect(
      taskInboxFiltersSchema.safeParse({ q: "x".repeat(101) }).success,
    ).toBe(false);
  });
});
