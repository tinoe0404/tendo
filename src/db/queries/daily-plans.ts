import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";
import { db, sqlClient } from "../client";
import { dailyPlanTasks, dailyPlans, tasks } from "../schema";

export async function getDailyPlanForUser(userId: string, planDate: string) {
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

  const plannedTasks = await db
    .select({
      planTaskId: dailyPlanTasks.id,
      title: tasks.title,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      estimatedDuration: tasks.estimatedDuration,
      status: tasks.status,
    })
    .from(dailyPlanTasks)
    .innerJoin(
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
        inArray(tasks.status, ["open", "in_progress", "completed"]),
      ),
    )
    .orderBy(asc(dailyPlanTasks.position), asc(dailyPlanTasks.id));

  return { ...plan, tasks: plannedTasks };
}

export async function completeDailyPlanTaskForUser(
  userId: string,
  planDate: string,
  planTaskId: string,
): Promise<boolean> {
  const rows = await sqlClient`
    WITH target_plan_task AS MATERIALIZED (
      SELECT
        daily_plan_tasks.id AS plan_task_id,
        daily_plan_tasks.daily_plan_id,
        daily_plan_tasks.task_id,
        daily_plan_tasks.user_id
      FROM daily_plan_tasks
      INNER JOIN daily_plans
        ON daily_plans.id = daily_plan_tasks.daily_plan_id
        AND daily_plans.user_id = daily_plan_tasks.user_id
      INNER JOIN tasks
        ON tasks.id = daily_plan_tasks.task_id
        AND tasks.user_id = daily_plan_tasks.user_id
      WHERE daily_plan_tasks.id = ${planTaskId}
        AND daily_plan_tasks.user_id = ${userId}
        AND daily_plans.plan_date = ${planDate}::date
        AND daily_plan_tasks.plan_status IN ('planned', 'completed')
        AND tasks.status IN ('open', 'in_progress', 'completed')
      FOR UPDATE OF daily_plan_tasks, tasks
    ),
    completed_task AS (
      UPDATE tasks
      SET
        status = 'completed',
        completed_at = COALESCE(completed_at, now()),
        updated_at = CASE
          WHEN status = 'completed' THEN updated_at
          ELSE now()
        END
      FROM target_plan_task
      WHERE tasks.id = target_plan_task.task_id
        AND tasks.user_id = target_plan_task.user_id
      RETURNING tasks.id
    ),
    updated_plan_task AS (
      UPDATE daily_plan_tasks
      SET plan_status = 'completed'
      FROM target_plan_task
      INNER JOIN completed_task
        ON completed_task.id = target_plan_task.task_id
      WHERE daily_plan_tasks.id = target_plan_task.plan_task_id
        AND daily_plan_tasks.user_id = target_plan_task.user_id
      RETURNING daily_plan_tasks.id, daily_plan_tasks.daily_plan_id, daily_plan_tasks.user_id
    ),
    updated_plan AS (
      UPDATE daily_plans
      SET updated_at = now()
      FROM updated_plan_task
      WHERE daily_plans.id = updated_plan_task.daily_plan_id
        AND daily_plans.user_id = updated_plan_task.user_id
    )
    SELECT id FROM updated_plan_task
  `;

  return rows.length > 0;
}
