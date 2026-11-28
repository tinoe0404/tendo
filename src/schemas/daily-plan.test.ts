import { describe, expect, it } from "vitest";
import {
  addDailyPlanTaskSchema,
  completeDailyPlanTaskSchema,
  dailyPlanDateSchema,
} from "./daily-plan";

describe("daily plan schemas", () => {
  it("accepts valid ISO calendar dates", () => {
    expect(dailyPlanDateSchema.safeParse("2028-02-29").success).toBe(true);
    expect(dailyPlanDateSchema.safeParse("2027-02-29").success).toBe(false);
    expect(dailyPlanDateSchema.safeParse("28-11-2026").success).toBe(false);
  });

  it("validates the date and plan-entry ID for completion", () => {
    expect(
      completeDailyPlanTaskSchema.safeParse({
        planDate: "2026-11-28",
        planTaskId: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
      }).success,
    ).toBe(true);
    expect(
      completeDailyPlanTaskSchema.safeParse({
        planDate: "not-a-date",
        planTaskId: "not-a-uuid",
      }).success,
    ).toBe(false);
  });

  it("validates the date and task ID for adding a recommendation", () => {
    expect(
      addDailyPlanTaskSchema.safeParse({
        planDate: "2026-11-28",
        taskId: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
      }).success,
    ).toBe(true);
    expect(
      addDailyPlanTaskSchema.safeParse({
        planDate: "2026-11-28",
        taskId: "not-a-uuid",
      }).success,
    ).toBe(false);
  });
});
