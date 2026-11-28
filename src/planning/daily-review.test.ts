import { describe, expect, it } from "vitest";
import { calculateDailyReviewStatistics } from "./daily-review";

const planDate = "2026-11-28";

describe("daily review statistics", () => {
  it("calculates plan completion and workload from recorded plan entries", () => {
    const result = calculateDailyReviewStatistics(planDate, 180, [
      {
        planStatus: "completed",
        dueDate: null,
        estimatedDuration: 30,
        carriedForward: false,
      },
      {
        planStatus: "planned",
        dueDate: "2026-11-27",
        estimatedDuration: 45,
        carriedForward: true,
      },
      {
        planStatus: "planned",
        dueDate: planDate,
        estimatedDuration: null,
        carriedForward: false,
      },
    ]);

    expect(result).toEqual({
      totalTaskCount: 3,
      completedTaskCount: 1,
      unfinishedTaskCount: 2,
      completionPercentage: 33,
      availableMinutes: 180,
      allocatedMinutes: 75,
      unknownDurationCount: 1,
      carriedForwardTaskCount: 1,
      overdueTaskCount: 1,
    });
  });

  it("reports an empty plan without inventing a completion rate or workload", () => {
    expect(calculateDailyReviewStatistics(planDate, null, [])).toEqual({
      totalTaskCount: 0,
      completedTaskCount: 0,
      unfinishedTaskCount: 0,
      completionPercentage: 0,
      availableMinutes: null,
      allocatedMinutes: 0,
      unknownDurationCount: 0,
      carriedForwardTaskCount: 0,
      overdueTaskCount: 0,
    });
  });

  it("does not count skipped entries as planned or completed work", () => {
    const result = calculateDailyReviewStatistics(planDate, 60, [
      {
        planStatus: "skipped",
        dueDate: "2026-11-27",
        estimatedDuration: 30,
        carriedForward: false,
      },
    ]);

    expect(result.totalTaskCount).toBe(0);
    expect(result.allocatedMinutes).toBe(0);
    expect(result.overdueTaskCount).toBe(0);
  });

  it("uses the selected planning date for overdue classification", () => {
    const result = calculateDailyReviewStatistics("2026-11-27", 60, [
      {
        planStatus: "planned",
        dueDate: "2026-11-27",
        estimatedDuration: 0,
        carriedForward: false,
      },
    ]);

    expect(result.overdueTaskCount).toBe(0);
    expect(result.unknownDurationCount).toBe(1);
  });
});
