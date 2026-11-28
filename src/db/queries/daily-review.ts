import "server-only";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../client";
import { dailyPlanTasks, dailyPlans, tasks } from "../schema";
import { taskStatuses } from "@/schemas/task";

export async function getDailyReviewForUser(userId: string, planDate: string) {
  const [plan] = await db
    .select({
      id: dailyPlans.id,
      availableMinutes: dailyPlans.availableMinutes,
    })
    .from(dailyPlans)
    .where(
      and(eq(dailyPlans.userId, userId), eq(dailyPlans.planDate, planDate)),
    )
    .limit(1);

  if (!plan) {
    return null;
  }

  const planTasks = await db
    .select({
      planTaskId: dailyPlanTasks.id,
      taskId: dailyPlanTasks.taskId,
      title: dailyPlanTasks.taskTitle,
      priority: dailyPlanTasks.taskPriority,
      status: sql<
        (typeof taskStatuses)[number]
      >`coalesce(${tasks.status}, 'cancelled'::task_status)`,
      dueDate: dailyPlanTasks.taskDueDate,
      estimatedDuration: dailyPlanTasks.taskEstimatedDuration,
      completedAt: dailyPlanTasks.completedAt,
      planStatus: dailyPlanTasks.planStatus,
      carriedForward: dailyPlanTasks.carriedForward,
    })
    .from(dailyPlanTasks)
    .leftJoin(
      tasks,
      and(
        eq(dailyPlanTasks.taskId, tasks.id),
        eq(dailyPlanTasks.userId, tasks.userId),
      ),
    )
    .where(
      and(
        eq(dailyPlanTasks.dailyPlanId, plan.id),
        eq(dailyPlanTasks.userId, userId),
        inArray(dailyPlanTasks.planStatus, ["planned", "completed"]),
      ),
    )
    .orderBy(asc(dailyPlanTasks.position), asc(dailyPlanTasks.id));

  return { ...plan, tasks: planTasks };
}
