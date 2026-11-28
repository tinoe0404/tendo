import { addDaysToDate } from "@/notifications/schedule";

export type DailyCompletionCount = {
  date: string;
  completed: number;
};

export type DailyPlanCount = {
  date: string;
  planned: number;
  completed: number;
};

function getWeekDayLabel(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00.000Z`));
}

function getCompletionPercentage(completed: number, planned: number): number {
  return planned === 0 ? 0 : Math.round((completed / planned) * 100);
}

function sumForDates<T extends { date: string }>(
  dates: readonly string[],
  entries: ReadonlyMap<string, T>,
  selector: (entry: T) => number,
): number {
  return dates.reduce((total, date) => {
    const entry = entries.get(date);
    return total + (entry ? selector(entry) : 0);
  }, 0);
}

export function getDashboardStatisticsDateRanges(today: string) {
  const currentStart = addDaysToDate(today, -6);
  const previousStart = addDaysToDate(currentStart, -7);
  const tomorrow = addDaysToDate(today, 1);
  const currentDates = Array.from({ length: 7 }, (_, index) =>
    addDaysToDate(currentStart, index),
  );
  const previousDates = Array.from({ length: 7 }, (_, index) =>
    addDaysToDate(previousStart, index),
  );

  return {
    currentStart,
    previousStart,
    tomorrow,
    currentDates,
    previousDates,
  };
}

export function calculateDashboardStatistics(input: {
  today: string;
  completionCounts: readonly DailyCompletionCount[];
  planCounts: readonly DailyPlanCount[];
}) {
  const ranges = getDashboardStatisticsDateRanges(input.today);
  const completionByDate = new Map(
    input.completionCounts.map((entry) => [entry.date, entry]),
  );
  const plansByDate = new Map(
    input.planCounts.map((entry) => [entry.date, entry]),
  );
  const todayPlan = plansByDate.get(input.today);
  const todayPlanned = todayPlan?.planned ?? 0;
  const todayCompletedPlanned = todayPlan?.completed ?? 0;
  const todayCompleted = completionByDate.get(input.today)?.completed ?? 0;
  const dailyTrend = ranges.currentDates.map((date) => {
    const plan = plansByDate.get(date);

    return {
      date,
      dayLabel: getWeekDayLabel(date),
      completed: completionByDate.get(date)?.completed ?? 0,
      planned: plan?.planned ?? 0,
      completedPlanned: plan?.completed ?? 0,
    };
  });
  const completedThisPeriod = sumForDates(
    ranges.currentDates,
    completionByDate,
    (entry) => entry.completed,
  );
  const plannedThisPeriod = sumForDates(
    ranges.currentDates,
    plansByDate,
    (entry) => entry.planned,
  );
  const completedPlannedThisPeriod = sumForDates(
    ranges.currentDates,
    plansByDate,
    (entry) => entry.completed,
  );
  const completedPreviousPeriod = sumForDates(
    ranges.previousDates,
    completionByDate,
    (entry) => entry.completed,
  );
  const plannedPreviousPeriod = sumForDates(
    ranges.previousDates,
    plansByDate,
    (entry) => entry.planned,
  );
  const mostProductiveDay = dailyTrend.reduce<
    (typeof dailyTrend)[number] | null
  >(
    (best, day) =>
      best === null || day.completed > best.completed ? day : best,
    null,
  );
  const productiveDay =
    mostProductiveDay?.completed === 0 ? null : mostProductiveDay;
  const hasPreviousPeriodData =
    completedPreviousPeriod > 0 || plannedPreviousPeriod > 0;

  return {
    timeZoneDate: input.today,
    today: {
      hasPlan: todayPlan !== undefined,
      planned: todayPlanned,
      completed: todayCompleted,
      completedPlanned: todayCompletedPlanned,
      remaining: Math.max(todayPlanned - todayCompletedPlanned, 0),
      completionPercentage: getCompletionPercentage(
        todayCompletedPlanned,
        todayPlanned,
      ),
    },
    weekly: {
      startDate: ranges.currentStart,
      endDate: input.today,
      completed: completedThisPeriod,
      planned: plannedThisPeriod,
      completedPlanned: completedPlannedThisPeriod,
      completionPercentage: getCompletionPercentage(
        completedPlannedThisPeriod,
        plannedThisPeriod,
      ),
      averageCompletedPerDay: Math.round((completedThisPeriod / 7) * 10) / 10,
      mostProductiveDay: productiveDay,
      days: dailyTrend,
    },
    comparison: {
      available: hasPreviousPeriodData,
      previousStartDate: ranges.previousStart,
      previousEndDate: addDaysToDate(ranges.currentStart, -1),
      previousCompleted: hasPreviousPeriodData ? completedPreviousPeriod : null,
      completedDifference: hasPreviousPeriodData
        ? completedThisPeriod - completedPreviousPeriod
        : null,
    },
  };
}

export type DashboardStatistics = ReturnType<
  typeof calculateDashboardStatistics
>;
