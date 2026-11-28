import "server-only";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../client";
import { tasks } from "../schema";

export async function listRecommendationCandidatesForUser(
  userId: string,
  planDate: string,
) {
  const carriedForward = sql<boolean>`EXISTS (
    SELECT 1
    FROM daily_plan_tasks previous_link
    INNER JOIN daily_plans previous_plan
      ON previous_plan.id = previous_link.daily_plan_id
      AND previous_plan.user_id = previous_link.user_id
    WHERE previous_link.task_id = ${tasks.id}
      AND previous_link.user_id = ${userId}
      AND previous_plan.plan_date < ${planDate}::date
      AND previous_link.plan_status IN ('planned', 'completed')
      AND (
        previous_link.plan_status = 'planned'
        OR previous_link.carried_forward = true
      )
  )`;
  const notAlreadyPlanned = sql`NOT EXISTS (
    SELECT 1
    FROM daily_plan_tasks current_link
    INNER JOIN daily_plans current_plan
      ON current_plan.id = current_link.daily_plan_id
      AND current_plan.user_id = current_link.user_id
    WHERE current_link.task_id = ${tasks.id}
      AND current_link.user_id = ${userId}
      AND current_plan.plan_date = ${planDate}::date
  )`;

  return db
    .select({
      id: tasks.id,
      title: tasks.title,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      estimatedDuration: tasks.estimatedDuration,
      createdAt: tasks.createdAt,
      carriedForward,
      status: tasks.status,
    })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        inArray(tasks.status, ["open", "in_progress"]),
        notAlreadyPlanned,
      ),
    )
    .orderBy(asc(tasks.createdAt), asc(tasks.id));
}
