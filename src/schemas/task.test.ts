import { describe, expect, it } from "vitest";
import { createTaskSchema } from "./task";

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
});
