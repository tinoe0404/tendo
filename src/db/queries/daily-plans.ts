import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, sqlClient } from "../client";
import { dailyPlanTasks, dailyPlans, tasks } from "../schema";

export async function addTaskToDailyPlanForUser(
  userId: string,
  planDate: string,
  taskId: string,
): Promise<string | null> {
  const [, insertedRows] = await sqlClient.transaction([
    sqlClient`
      SELECT id
      FROM daily_plans
      WHERE user_id = ${userId}
        AND plan_date = ${planDate}::date
      FOR UPDATE
    `,
    sqlClient`
      WITH target_plan AS MATERIALIZED (
        SELECT id, user_id
        FROM daily_plans
        WHERE user_id = ${userId}
          AND plan_date = ${planDate}::date
      ),
      next_position AS (
        SELECT
          target_plan.id AS daily_plan_id,
          target_plan.user_id,
          COALESCE(MAX(daily_plan_tasks.position), -1) + 1 AS position
        FROM target_plan
        LEFT JOIN daily_plan_tasks
          ON daily_plan_tasks.daily_plan_id = target_plan.id
          AND daily_plan_tasks.user_id = target_plan.user_id
        GROUP BY target_plan.id, target_plan.user_id
      ),
      active_task AS (
        SELECT id, user_id
        FROM tasks
        WHERE id = ${taskId}
          AND user_id = ${userId}
          AND status IN ('open', 'in_progress')
      ),
      inserted AS (
        INSERT INTO daily_plan_tasks (
          daily_plan_id,
          task_id,
          user_id,
          position,
          plan_status,
          carried_forward
        )
        SELECT
          next_position.daily_plan_id,
          active_task.id,
          next_position.user_id,
          next_position.position,
          'planned',
          false
        FROM next_position
        INNER JOIN active_task
          ON active_task.user_id = next_position.user_id
        ON CONFLICT (daily_plan_id, task_id) DO NOTHING
        RETURNING id, daily_plan_id, user_id
      ),
      updated_plan AS (
        UPDATE daily_plans
        SET updated_at = now()
        FROM inserted
        WHERE daily_plans.id = inserted.daily_plan_id
          AND daily_plans.user_id = inserted.user_id
        RETURNING daily_plans.id
      )
      SELECT inserted.id
      FROM inserted
      INNER JOIN updated_plan
        ON updated_plan.id = inserted.daily_plan_id
    `,
  ]);
  const parsedRows = z
    .array(z.object({ id: z.uuid() }))
    .safeParse(insertedRows);

  if (!parsedRows.success) {
    throw new Error("The database returned an invalid plan task record.");
  }

  return parsedRows.data[0]?.id ?? null;
}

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
      RETURNING daily_plans.id
    )
    SELECT updated_plan_task.id
    FROM updated_plan_task
    INNER JOIN updated_plan
      ON updated_plan.id = updated_plan_task.daily_plan_id
  `;

  return rows.length > 0;
}
