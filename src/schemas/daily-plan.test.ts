import { describe, expect, it } from "vitest";
import {
  addDailyPlanTaskSchema,
  carryForwardDailyPlanTaskSchema,
  confirmDailyPlanSchema,
  completeDailyPlanTaskSchema,
  dailyPlanDateSchema,
  removeDailyPlanTaskSchema,
  reorderDailyPlanTasksSchema,
  updateDailyPlanAvailabilitySchema,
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

  it("allows carrying a plan task only to a later date", () => {
    const input = {
      sourceDate: "2026-11-28",
      targetDate: "2026-11-29",
      planTaskId: "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
    };

    expect(carryForwardDailyPlanTaskSchema.safeParse(input).success).toBe(true);
    expect(
      carryForwardDailyPlanTaskSchema.safeParse({
        ...input,
        targetDate: input.sourceDate,
      }).success,
    ).toBe(false);
  });

  it("validates plan removal, unique ordering, and confirmation inputs", () => {
    const planTaskIds = [
      "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4",
      "d9428888-b0c6-4e31-8c5f-434db9f8ac3f",
    ];

    expect(
      removeDailyPlanTaskSchema.safeParse({
        planDate: "2026-11-28",
        planTaskId: planTaskIds[0],
      }).success,
    ).toBe(true);
    expect(
      reorderDailyPlanTasksSchema.safeParse({
        planDate: "2026-11-28",
        planTaskIds,
      }).success,
    ).toBe(true);
    expect(
      reorderDailyPlanTasksSchema.safeParse({
        planDate: "2026-11-28",
        planTaskIds: [planTaskIds[0], planTaskIds[0]],
      }).success,
    ).toBe(false);
    expect(
      confirmDailyPlanSchema.safeParse({ planDate: "2026-11-28" }).success,
    ).toBe(true);
  });

  it("accepts only positive whole-minute capacity up to one day", () => {
    for (const availableMinutes of [1, 240, 1440]) {
      expect(
        updateDailyPlanAvailabilitySchema.safeParse({
          planDate: "2026-11-28",
          availableMinutes,
        }).success,
      ).toBe(true);
    }

    for (const availableMinutes of [0, -1, 1441, 30.5]) {
      expect(
        updateDailyPlanAvailabilitySchema.safeParse({
          planDate: "2026-11-28",
          availableMinutes,
        }).success,
      ).toBe(false);
    }
  });
});
