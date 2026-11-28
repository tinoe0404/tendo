import "server-only";

import { z } from "zod";
import { getLocalDateTime } from "@/notifications/schedule";
import {
  calculateDashboardStatistics,
  getDashboardStatisticsDateRanges,
} from "@/planning/dashboard-statistics";
import { getNotificationPreferencesForUser } from "./notifications";
import { sqlClient } from "../client";

const completionCountsSchema = z.array(
  z.object({
    date: z.iso.date(),
    completed: z.coerce.number().int().nonnegative(),
  }),
);

const planCountsSchema = z.array(
  z.object({
    date: z.iso.date(),
    planned: z.coerce.number().int().nonnegative(),
    completed: z.coerce.number().int().nonnegative(),
  }),
);

export async function getDashboardStatisticsForUser(
  userId: string,
  now = new Date(),
) {
  const preferences = await getNotificationPreferencesForUser(userId);
  const today = getLocalDateTime(now, preferences.timeZone).date;
  const ranges = getDashboardStatisticsDateRanges(today);

  const [completionRows, planRows] = await Promise.all([
    sqlClient`
      SELECT
        (completed_at AT TIME ZONE ${preferences.timeZone})::date::text AS "date",
        COUNT(*)::int AS completed
      FROM task_completion_history
      WHERE user_id = ${userId}
        AND completed_at >= (
          ${ranges.previousStart}::date::timestamp
          AT TIME ZONE ${preferences.timeZone}
        )
        AND completed_at < (
          ${ranges.tomorrow}::date::timestamp
          AT TIME ZONE ${preferences.timeZone}
        )
      GROUP BY 1
      ORDER BY 1
    `,
    sqlClient`
      SELECT
        plans.plan_date::text AS "date",
        (
          COUNT(plan_tasks.id) FILTER (
            WHERE plan_tasks.plan_status <> 'skipped'
          )
        )::int AS planned,
        (
          COUNT(plan_tasks.id) FILTER (
            WHERE plan_tasks.plan_status <> 'skipped'
              AND (
                plan_tasks.plan_status = 'completed'
                OR (
                  plan_tasks.completed_at IS NOT NULL
                  AND plan_tasks.completed_at >= (
                    plans.plan_date::timestamp
                    AT TIME ZONE ${preferences.timeZone}
                  )
                  AND plan_tasks.completed_at < (
                    (plans.plan_date + 1)::timestamp
                    AT TIME ZONE ${preferences.timeZone}
                  )
                )
                OR EXISTS (
                  SELECT 1
                  FROM task_completion_history AS history
                  WHERE history.user_id = plans.user_id
                    AND history.task_id = plan_tasks.task_id
                    AND history.completed_at >= (
                      plans.plan_date::timestamp
                      AT TIME ZONE ${preferences.timeZone}
                    )
                    AND history.completed_at < (
                      (plans.plan_date + 1)::timestamp
                      AT TIME ZONE ${preferences.timeZone}
                    )
                  )
              )
          )
        )::int AS completed
      FROM daily_plans AS plans
      LEFT JOIN daily_plan_tasks AS plan_tasks
        ON plan_tasks.daily_plan_id = plans.id
        AND plan_tasks.user_id = plans.user_id
      WHERE plans.user_id = ${userId}
        AND plans.plan_date >= ${ranges.previousStart}::date
        AND plans.plan_date < ${ranges.tomorrow}::date
      GROUP BY plans.plan_date
      ORDER BY plans.plan_date
    `,
  ]);
  const parsedCompletionRows = completionCountsSchema.safeParse(completionRows);
  const parsedPlanRows = planCountsSchema.safeParse(planRows);

  if (!parsedCompletionRows.success || !parsedPlanRows.success) {
    throw new Error("The database returned invalid dashboard statistics.");
  }

  return {
    timeZone: preferences.timeZone,
    ...calculateDashboardStatistics({
      today,
      completionCounts: parsedCompletionRows.data,
      planCounts: parsedPlanRows.data,
    }),
  };
}
