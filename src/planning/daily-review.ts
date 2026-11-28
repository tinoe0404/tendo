import { isTaskOverdue } from "@/tasks/dates";
import { isValidEstimatedDuration } from "./workload";

export type DailyReviewTask = {
  planStatus: "planned" | "completed" | "skipped";
  dueDate: string | null;
  estimatedDuration: number | null;
  carriedForward: boolean;
};

export function calculateDailyReviewStatistics(
  planDate: string,
  availableMinutes: number | null,
  tasks: readonly DailyReviewTask[],
) {
  const reviewedTasks = tasks.filter((task) => task.planStatus !== "skipped");
  const completedTaskCount = reviewedTasks.filter(
    (task) => task.planStatus === "completed",
  ).length;
  const unfinishedTasks = reviewedTasks.filter(
    (task) => task.planStatus === "planned",
  );
  const totalTaskCount = reviewedTasks.length;

  return {
    totalTaskCount,
    completedTaskCount,
    unfinishedTaskCount: unfinishedTasks.length,
    completionPercentage:
      totalTaskCount === 0
        ? 0
        : Math.round((completedTaskCount / totalTaskCount) * 100),
    availableMinutes,
    allocatedMinutes: reviewedTasks.reduce(
      (total, task) =>
        total +
        (isValidEstimatedDuration(task.estimatedDuration)
          ? task.estimatedDuration
          : 0),
      0,
    ),
    unknownDurationCount: reviewedTasks.filter(
      (task) => !isValidEstimatedDuration(task.estimatedDuration),
    ).length,
    carriedForwardTaskCount: reviewedTasks.filter((task) => task.carriedForward)
      .length,
    overdueTaskCount: unfinishedTasks.filter((task) =>
      isTaskOverdue(task.dueDate, planDate),
    ).length,
  };
}
