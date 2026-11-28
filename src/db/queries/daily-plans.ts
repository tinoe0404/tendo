import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, sqlClient } from "../client";
import { dailyPlanTasks, dailyPlans, tasks } from "../schema";
import { taskPriorities, taskStatuses } from "@/schemas/task";

const availableDailyPlanTasksSchema = z.array(
  z.object({
    id: z.uuid(),
    title: z.string(),
    priority: z.enum(taskPriorities),
    status: z.enum(taskStatuses),
    dueDate: z.iso.date().nullable(),
    estimatedDuration: z.number().int().nullable(),
  }),
);

export async function createDailyPlanForUser(
  userId: string,
  planDate: string,
): Promise<boolean> {
  const rows = await sqlClient`
    INSERT INTO daily_plans (user_id, plan_date, available_minutes)
    VALUES (${userId}, ${planDate}::date, 0)
    ON CONFLICT (user_id, plan_date)
    DO UPDATE SET updated_at = daily_plans.updated_at
    RETURNING id
  `;
  const parsedRows = z.array(z.object({ id: z.uuid() })).safeParse(rows);

  if (!parsedRows.success) {
    throw new Error("The database returned an invalid daily plan record.");
  }

  return parsedRows.data.length > 0;
}

export async function updateDailyPlanAvailabilityForUser(
  userId: string,
  planDate: string,
  availableMinutes: number,
): Promise<boolean> {
  const rows = await sqlClient`
    INSERT INTO daily_plans (user_id, plan_date, available_minutes)
    VALUES (${userId}, ${planDate}::date, ${availableMinutes})
    ON CONFLICT (user_id, plan_date)
    DO UPDATE SET
      available_minutes = EXCLUDED.available_minutes,
      updated_at = now()
    RETURNING id
  `;
  const parsedRows = z.array(z.object({ id: z.uuid() })).safeParse(rows);

  if (!parsedRows.success) {
    throw new Error("The database returned an invalid updated daily plan.");
  }

  return parsedRows.data.length > 0;
}

export async function listAvailableDailyPlanTasksForUser(
  userId: string,
  planDate: string,
) {
  const rows = await sqlClient`
    SELECT
      tasks.id,
      tasks.title,
      tasks.priority,
      tasks.status,
      tasks.due_date AS "dueDate",
      tasks.estimated_duration AS "estimatedDuration"
    FROM tasks
    WHERE tasks.user_id = ${userId}
      AND tasks.status IN ('open', 'in_progress')
      AND NOT EXISTS (
        SELECT 1
        FROM daily_plan_tasks
        INNER JOIN daily_plans
          ON daily_plans.id = daily_plan_tasks.daily_plan_id
          AND daily_plans.user_id = daily_plan_tasks.user_id
        WHERE daily_plan_tasks.task_id = tasks.id
          AND daily_plan_tasks.user_id = tasks.user_id
          AND daily_plans.plan_date = ${planDate}::date
      )
    ORDER BY tasks.created_at DESC, tasks.id DESC
    LIMIT 100
  `;
  const parsedRows = availableDailyPlanTasksSchema.safeParse(rows);

  if (!parsedRows.success) {
    throw new Error("The database returned invalid available task records.");
  }

  return parsedRows.data;
}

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
        FOR UPDATE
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
          EXISTS (
            SELECT 1
            FROM daily_plan_tasks previous_link
            INNER JOIN daily_plans previous_plan
              ON previous_plan.id = previous_link.daily_plan_id
              AND previous_plan.user_id = previous_link.user_id
            WHERE previous_link.task_id = active_task.id
              AND previous_link.user_id = active_task.user_id
              AND previous_plan.plan_date < ${planDate}::date
              AND previous_link.plan_status = 'planned'
          )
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

export async function carryForwardDailyPlanTaskForUser(
  userId: string,
  sourceDate: string,
  targetDate: string,
  planTaskId: string,
): Promise<string | null> {
  const rows = await sqlClient`
    WITH source_task AS MATERIALIZED (
      SELECT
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
        AND daily_plans.plan_date = ${sourceDate}::date
        AND daily_plan_tasks.plan_status = 'planned'
        AND tasks.status IN ('open', 'in_progress')
      FOR UPDATE OF daily_plan_tasks, tasks
    ),
    target_plan AS (
      INSERT INTO daily_plans (user_id, plan_date, available_minutes)
      SELECT ${userId}, ${targetDate}::date, 0
      FROM source_task
      WHERE true
      ON CONFLICT (user_id, plan_date)
      DO UPDATE SET updated_at = daily_plans.updated_at
      RETURNING id, user_id
    ),
    locked_plan AS MATERIALIZED (
      SELECT daily_plans.id, daily_plans.user_id
      FROM daily_plans
      INNER JOIN target_plan
        ON target_plan.id = daily_plans.id
        AND target_plan.user_id = daily_plans.user_id
      FOR UPDATE OF daily_plans
    ),
    next_position AS (
      SELECT
        locked_plan.id AS daily_plan_id,
        locked_plan.user_id,
        COALESCE(MAX(daily_plan_tasks.position), -1) + 1 AS position
      FROM locked_plan
      LEFT JOIN daily_plan_tasks
        ON daily_plan_tasks.daily_plan_id = locked_plan.id
        AND daily_plan_tasks.user_id = locked_plan.user_id
      GROUP BY locked_plan.id, locked_plan.user_id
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
        source_task.task_id,
        source_task.user_id,
        next_position.position,
        'planned',
        true
      FROM source_task
      INNER JOIN next_position
        ON next_position.user_id = source_task.user_id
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
  `;
  const parsedRows = z.array(z.object({ id: z.uuid() })).safeParse(rows);

  if (!parsedRows.success) {
    throw new Error("The database returned an invalid carried-forward task.");
  }

  return parsedRows.data[0]?.id ?? null;
}

export async function getDailyPlanForUser(userId: string, planDate: string) {
  const [plan] = await db
    .select({
      id: dailyPlans.id,
      availableMinutes: dailyPlans.availableMinutes,
      confirmedAt: dailyPlans.confirmedAt,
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
      taskId: tasks.id,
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

export async function removeDailyPlanTaskForUser(
  userId: string,
  planDate: string,
  planTaskId: string,
): Promise<boolean> {
  const [, deletedRows] = await sqlClient.transaction([
    sqlClient`
      SELECT id
      FROM daily_plans
      WHERE user_id = ${userId}
        AND plan_date = ${planDate}::date
      FOR UPDATE
    `,
    sqlClient`
      WITH target_plan_task AS MATERIALIZED (
        SELECT
          daily_plan_tasks.id,
          daily_plan_tasks.daily_plan_id,
          daily_plan_tasks.user_id
        FROM daily_plan_tasks
        INNER JOIN daily_plans
          ON daily_plans.id = daily_plan_tasks.daily_plan_id
          AND daily_plans.user_id = daily_plan_tasks.user_id
        WHERE daily_plan_tasks.id = ${planTaskId}
          AND daily_plan_tasks.user_id = ${userId}
          AND daily_plans.plan_date = ${planDate}::date
        FOR UPDATE OF daily_plan_tasks
      ),
      deleted AS (
        DELETE FROM daily_plan_tasks
        USING target_plan_task
        WHERE daily_plan_tasks.id = target_plan_task.id
          AND daily_plan_tasks.user_id = target_plan_task.user_id
        RETURNING daily_plan_tasks.id, daily_plan_tasks.daily_plan_id, daily_plan_tasks.user_id
      ),
      updated_plan AS (
        UPDATE daily_plans
        SET updated_at = now()
        FROM deleted
        WHERE daily_plans.id = deleted.daily_plan_id
          AND daily_plans.user_id = deleted.user_id
        RETURNING daily_plans.id
      )
      SELECT deleted.id
      FROM deleted
      INNER JOIN updated_plan
        ON updated_plan.id = deleted.daily_plan_id
    `,
  ]);
  const parsedRows = z.array(z.object({ id: z.uuid() })).safeParse(deletedRows);

  if (!parsedRows.success) {
    throw new Error("The database returned an invalid removed plan task.");
  }

  return parsedRows.data.length > 0;
}

export async function reorderDailyPlanTasksForUser(
  userId: string,
  planDate: string,
  planTaskIds: string[],
): Promise<boolean> {
  const orderedIds = JSON.stringify(planTaskIds);
  const [, shiftedRows, reorderedRows] = await sqlClient.transaction([
    sqlClient`
      SELECT id
      FROM daily_plans
      WHERE user_id = ${userId}
        AND plan_date = ${planDate}::date
      FOR UPDATE
    `,
    sqlClient`
      WITH requested AS MATERIALIZED (
        SELECT value::uuid AS id
        FROM jsonb_array_elements_text(${orderedIds}::jsonb)
      ),
      target_plan AS MATERIALIZED (
        SELECT id, user_id
        FROM daily_plans
        WHERE user_id = ${userId}
          AND plan_date = ${planDate}::date
      ),
      current_ids AS MATERIALIZED (
        SELECT id
        FROM daily_plan_tasks
        WHERE daily_plan_id = (SELECT id FROM target_plan)
          AND user_id = ${userId}
      ),
      valid_plan AS (
        SELECT
          target_plan.id,
          target_plan.user_id,
          COALESCE(MAX(daily_plan_tasks.position), -1)
            + COUNT(daily_plan_tasks.id) + 1 AS position_offset
        FROM target_plan
        LEFT JOIN daily_plan_tasks
          ON daily_plan_tasks.daily_plan_id = target_plan.id
          AND daily_plan_tasks.user_id = target_plan.user_id
        GROUP BY target_plan.id, target_plan.user_id
        HAVING COUNT(daily_plan_tasks.id) = (SELECT COUNT(*) FROM requested)
          AND NOT EXISTS (
            SELECT id FROM current_ids
            EXCEPT
            SELECT id FROM requested
          )
          AND NOT EXISTS (
            SELECT id FROM requested
            EXCEPT
            SELECT id FROM current_ids
          )
      )
      UPDATE daily_plan_tasks
      SET position = (
        daily_plan_tasks.position + valid_plan.position_offset
      )::integer
      FROM valid_plan
      WHERE daily_plan_tasks.daily_plan_id = valid_plan.id
        AND daily_plan_tasks.user_id = valid_plan.user_id
      RETURNING daily_plan_tasks.id
    `,
    sqlClient`
      WITH requested AS MATERIALIZED (
        SELECT value::uuid AS id, ordinality::integer AS position
        FROM jsonb_array_elements_text(${orderedIds}::jsonb)
          WITH ORDINALITY
      ),
      target_plan AS MATERIALIZED (
        SELECT id, user_id
        FROM daily_plans
        WHERE user_id = ${userId}
          AND plan_date = ${planDate}::date
      ),
      current_ids AS MATERIALIZED (
        SELECT id
        FROM daily_plan_tasks
        WHERE daily_plan_id = (SELECT id FROM target_plan)
          AND user_id = ${userId}
      ),
      valid_plan AS (
        SELECT target_plan.id, target_plan.user_id
        FROM target_plan
        LEFT JOIN daily_plan_tasks
          ON daily_plan_tasks.daily_plan_id = target_plan.id
          AND daily_plan_tasks.user_id = target_plan.user_id
        GROUP BY target_plan.id, target_plan.user_id
        HAVING COUNT(daily_plan_tasks.id) = (SELECT COUNT(*) FROM requested)
          AND NOT EXISTS (
            SELECT id FROM current_ids
            EXCEPT
            SELECT id FROM requested
          )
          AND NOT EXISTS (
            SELECT id FROM requested
            EXCEPT
            SELECT id FROM current_ids
          )
      ),
      reordered AS (
        UPDATE daily_plan_tasks
        SET position = requested.position - 1
        FROM requested, valid_plan
        WHERE daily_plan_tasks.id = requested.id
          AND daily_plan_tasks.daily_plan_id = valid_plan.id
          AND daily_plan_tasks.user_id = valid_plan.user_id
        RETURNING daily_plan_tasks.id, daily_plan_tasks.daily_plan_id, daily_plan_tasks.user_id
      ),
      updated_plan AS (
        UPDATE daily_plans
        SET updated_at = now()
        FROM (
          SELECT DISTINCT daily_plan_id, user_id
          FROM reordered
        ) AS changed
        WHERE daily_plans.id = changed.daily_plan_id
          AND daily_plans.user_id = changed.user_id
        RETURNING daily_plans.id
      )
      SELECT reordered.id
      FROM reordered
      INNER JOIN updated_plan
        ON updated_plan.id = reordered.daily_plan_id
    `,
  ]);
  const parsedShiftedRows = z
    .array(z.object({ id: z.uuid() }))
    .safeParse(shiftedRows);
  const parsedReorderedRows = z
    .array(z.object({ id: z.uuid() }))
    .safeParse(reorderedRows);

  if (!parsedShiftedRows.success || !parsedReorderedRows.success) {
    throw new Error("The database returned invalid reordered plan tasks.");
  }

  return (
    parsedShiftedRows.data.length === planTaskIds.length &&
    parsedReorderedRows.data.length === planTaskIds.length
  );
}

export async function confirmDailyPlanForUser(
  userId: string,
  planDate: string,
): Promise<boolean> {
  const [, rows] = await sqlClient.transaction([
    sqlClient`
      SELECT id
      FROM daily_plans
      WHERE user_id = ${userId}
        AND plan_date = ${planDate}::date
      FOR UPDATE
    `,
    sqlClient`
      UPDATE daily_plans
      SET confirmed_at = now(), updated_at = now()
      WHERE user_id = ${userId}
        AND plan_date = ${planDate}::date
        AND EXISTS (
          SELECT 1
          FROM daily_plan_tasks
          WHERE daily_plan_tasks.daily_plan_id = daily_plans.id
            AND daily_plan_tasks.user_id = daily_plans.user_id
        )
      RETURNING id
    `,
  ]);
  const parsedRows = z.array(z.object({ id: z.uuid() })).safeParse(rows);

  if (!parsedRows.success) {
    throw new Error("The database returned an invalid confirmed plan.");
  }

  return parsedRows.data.length > 0;
}

export async function completeDailyPlanTaskForUser(
  userId: string,
  planDate: string,
  planTaskId: string,
): Promise<boolean> {
  const [, rows] = await sqlClient.transaction([
    sqlClient`
      SELECT id
      FROM daily_plans
      WHERE user_id = ${userId}
        AND plan_date = ${planDate}::date
      FOR UPDATE
    `,
    sqlClient`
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
      FOR UPDATE OF tasks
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
    `,
  ]);

  return rows.length > 0;
}
