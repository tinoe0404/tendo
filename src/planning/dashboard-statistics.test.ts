import { describe, expect, it } from "vitest";
import {
  calculateDashboardStatistics,
  getDashboardStatisticsDateRanges,
} from "./dashboard-statistics";

describe("dashboard statistics calculations", () => {
  it("calculates daily and seven-day planned completion metrics", () => {
    const statistics = calculateDashboardStatistics({
      today: "2026-11-28",
      completionCounts: [
        { date: "2026-11-22", completed: 1 },
        { date: "2026-11-24", completed: 2 },
        { date: "2026-11-25", completed: 1 },
        { date: "2026-11-26", completed: 1 },
        { date: "2026-11-28", completed: 3 },
        { date: "2026-11-19", completed: 4 },
      ],
      planCounts: [
        { date: "2026-11-22", planned: 2, completed: 1 },
        { date: "2026-11-24", planned: 3, completed: 2 },
        { date: "2026-11-26", planned: 3, completed: 1 },
        { date: "2026-11-28", planned: 4, completed: 2 },
        { date: "2026-11-19", planned: 5, completed: 3 },
      ],
    });

    expect(statistics.today).toEqual({
      hasPlan: true,
      planned: 4,
      completed: 3,
      completedPlanned: 2,
      remaining: 2,
      completionPercentage: 50,
    });
    expect(statistics.weekly).toMatchObject({
      startDate: "2026-11-22",
      endDate: "2026-11-28",
      completed: 8,
      planned: 12,
      completedPlanned: 6,
      completionPercentage: 50,
      averageCompletedPerDay: 1.1,
      mostProductiveDay: {
        date: "2026-11-28",
        dayLabel: "Sat",
        completed: 3,
      },
    });
    expect(statistics.weekly.days).toHaveLength(7);
    expect(statistics.comparison).toEqual({
      available: true,
      previousStartDate: "2026-11-15",
      previousEndDate: "2026-11-21",
      previousCompleted: 4,
      completedDifference: 4,
    });
  });

  it("returns zero-safe metrics and no comparison without prior activity", () => {
    const statistics = calculateDashboardStatistics({
      today: "2026-11-28",
      completionCounts: [],
      planCounts: [],
    });

    expect(statistics.today).toEqual({
      hasPlan: false,
      planned: 0,
      completed: 0,
      completedPlanned: 0,
      remaining: 0,
      completionPercentage: 0,
    });
    expect(statistics.weekly).toMatchObject({
      completed: 0,
      planned: 0,
      completedPlanned: 0,
      completionPercentage: 0,
      averageCompletedPerDay: 0,
      mostProductiveDay: null,
    });
    expect(statistics.comparison).toMatchObject({
      available: false,
      previousCompleted: null,
      completedDifference: null,
    });
  });

  it("builds adjacent seven-day periods across month boundaries", () => {
    expect(getDashboardStatisticsDateRanges("2025-03-02")).toMatchObject({
      currentStart: "2025-02-24",
      previousStart: "2025-02-17",
      tomorrow: "2025-03-03",
      currentDates: [
        "2025-02-24",
        "2025-02-25",
        "2025-02-26",
        "2025-02-27",
        "2025-02-28",
        "2025-03-01",
        "2025-03-02",
      ],
    });
  });
});
