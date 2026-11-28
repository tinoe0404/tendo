import "server-only";

import { and, desc, eq, or } from "drizzle-orm";
import { z } from "zod";
import {
  notificationPreferencesSchema,
  type NotificationPreferencesInput,
} from "@/schemas/notifications";
import { db, sqlClient } from "../client";
import {
  notificationDeliveries,
  notificationPreferences,
  users,
} from "../schema";

export const defaultNotificationPreferences: NotificationPreferencesInput = {
  enabled: false,
  browserEnabled: false,
  emailEnabled: false,
  dueDateReminders: true,
  dueDateLeadDays: 1,
  plannedTaskReminders: true,
  overdueReminders: false,
  dailyReminderTime: "09:00",
  timeZone: "UTC",
};
export const REMINDER_CANDIDATE_PAGE_SIZE = 200;

const reminderCandidateSchema = z.array(
  z.object({
    taskId: z.uuid(),
    title: z.string(),
    dueDate: z.iso.date().nullable(),
    dueReminder: z.boolean(),
    overdueReminder: z.boolean(),
    plannedReminder: z.boolean(),
  }),
);

const emailClaimSchema = z.array(
  z.object({
    id: z.uuid(),
    email: z.email(),
    taskTitle: z.string(),
    message: z.string(),
  }),
);

const browserClaimSchema = z.array(
  z.object({
    id: z.uuid(),
    taskTitle: z.string(),
    message: z.string(),
  }),
);

export async function getNotificationPreferencesForUser(userId: string) {
  const [preferences] = await db
    .select({
      enabled: notificationPreferences.enabled,
      browserEnabled: notificationPreferences.browserEnabled,
      emailEnabled: notificationPreferences.emailEnabled,
      dueDateReminders: notificationPreferences.dueDateReminders,
      dueDateLeadDays: notificationPreferences.dueDateLeadDays,
      plannedTaskReminders: notificationPreferences.plannedTaskReminders,
      overdueReminders: notificationPreferences.overdueReminders,
      dailyReminderTime: notificationPreferences.dailyReminderTime,
      timeZone: notificationPreferences.timeZone,
    })
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId))
    .limit(1);

  return notificationPreferencesSchema.parse(
    preferences ?? defaultNotificationPreferences,
  );
}

export async function saveNotificationPreferencesForUser(
  userId: string,
  input: NotificationPreferencesInput,
): Promise<void> {
  await sqlClient`
    WITH saved AS (
      INSERT INTO notification_preferences (
        user_id,
        enabled,
        browser_enabled,
        email_enabled,
        due_date_reminders,
        due_date_lead_days,
        planned_task_reminders,
        overdue_reminders,
        daily_reminder_time,
        time_zone,
        updated_at
      )
      VALUES (
        ${userId},
        ${input.enabled},
        ${input.browserEnabled},
        ${input.emailEnabled},
        ${input.dueDateReminders},
        ${input.dueDateLeadDays},
        ${input.plannedTaskReminders},
        ${input.overdueReminders},
        ${input.dailyReminderTime},
        ${input.timeZone},
        now()
      )
      ON CONFLICT (user_id)
      DO UPDATE SET
        enabled = EXCLUDED.enabled,
        browser_enabled = EXCLUDED.browser_enabled,
        email_enabled = EXCLUDED.email_enabled,
        due_date_reminders = EXCLUDED.due_date_reminders,
        due_date_lead_days = EXCLUDED.due_date_lead_days,
        planned_task_reminders = EXCLUDED.planned_task_reminders,
        overdue_reminders = EXCLUDED.overdue_reminders,
        daily_reminder_time = EXCLUDED.daily_reminder_time,
        time_zone = EXCLUDED.time_zone,
        updated_at = now()
      RETURNING user_id, enabled, browser_enabled, email_enabled
    )
    UPDATE notification_deliveries
    SET
      status = 'cancelled',
      failure_reason = 'Disabled in notification settings.'
    FROM saved
    WHERE notification_deliveries.user_id = saved.user_id
      AND notification_deliveries.status = 'pending'
      AND (
        NOT saved.enabled
        OR (
          notification_deliveries.channel = 'browser'
          AND NOT saved.browser_enabled
        )
        OR (
          notification_deliveries.channel = 'email'
          AND NOT saved.email_enabled
        )
      )
  `;
}

export async function listNotificationHistoryForUser(
  userId: string,
  limit = 30,
) {
  return db
    .select({
      id: notificationDeliveries.id,
      taskTitle: notificationDeliveries.taskTitle,
      message: notificationDeliveries.message,
      reminderDate: notificationDeliveries.reminderDate,
      scheduledAt: notificationDeliveries.scheduledAt,
      channel: notificationDeliveries.channel,
      status: notificationDeliveries.status,
      failureReason: notificationDeliveries.failureReason,
      createdAt: notificationDeliveries.createdAt,
      sentAt: notificationDeliveries.sentAt,
    })
    .from(notificationDeliveries)
    .where(eq(notificationDeliveries.userId, userId))
    .orderBy(
      desc(notificationDeliveries.createdAt),
      desc(notificationDeliveries.id),
    )
    .limit(limit);
}

export async function listEnabledNotificationUsers() {
  return db
    .select({
      userId: notificationPreferences.userId,
      browserEnabled: notificationPreferences.browserEnabled,
      emailEnabled: notificationPreferences.emailEnabled,
      dueDateReminders: notificationPreferences.dueDateReminders,
      dueDateLeadDays: notificationPreferences.dueDateLeadDays,
      plannedTaskReminders: notificationPreferences.plannedTaskReminders,
      overdueReminders: notificationPreferences.overdueReminders,
      dailyReminderTime: notificationPreferences.dailyReminderTime,
      timeZone: notificationPreferences.timeZone,
    })
    .from(notificationPreferences)
    .innerJoin(users, eq(users.id, notificationPreferences.userId))
    .where(
      and(
        eq(notificationPreferences.enabled, true),
        or(
          eq(notificationPreferences.browserEnabled, true),
          eq(notificationPreferences.emailEnabled, true),
        ),
      ),
    );
}

export async function listReminderCandidatesForUser(
  userId: string,
  localDate: string,
  dueDate: string,
  afterTaskId: string | undefined,
  preferences: {
    dueDateReminders: boolean;
    overdueReminders: boolean;
    plannedTaskReminders: boolean;
  },
) {
  const rows = await sqlClient`
    SELECT DISTINCT
      tasks.id AS "taskId",
      tasks.title,
      tasks.due_date AS "dueDate",
      (
        ${preferences.dueDateReminders}
        AND tasks.due_date = ${dueDate}::date
      ) AS "dueReminder",
      (
        ${preferences.overdueReminders}
        AND tasks.due_date < ${localDate}::date
      ) AS "overdueReminder",
      (
        ${preferences.plannedTaskReminders}
        AND daily_plans.confirmed_at IS NOT NULL
        AND daily_plans.plan_date = ${localDate}::date
        AND daily_plan_tasks.plan_status = 'planned'
      ) AS "plannedReminder"
    FROM tasks
    LEFT JOIN daily_plan_tasks
      ON daily_plan_tasks.task_id = tasks.id
      AND daily_plan_tasks.user_id = tasks.user_id
    LEFT JOIN daily_plans
      ON daily_plans.id = daily_plan_tasks.daily_plan_id
      AND daily_plans.user_id = daily_plan_tasks.user_id
      AND daily_plans.plan_date = ${localDate}::date
    WHERE tasks.user_id = ${userId}
      AND tasks.status IN ('open', 'in_progress')
      AND (
        ${afterTaskId ?? null}::uuid IS NULL
        OR tasks.id > ${afterTaskId ?? null}::uuid
      )
      AND (
        (
          ${preferences.dueDateReminders}
          AND tasks.due_date = ${dueDate}::date
        )
        OR (
          ${preferences.overdueReminders}
          AND tasks.due_date < ${localDate}::date
        )
        OR (
          ${preferences.plannedTaskReminders}
          AND daily_plans.confirmed_at IS NOT NULL
          AND daily_plan_tasks.plan_status = 'planned'
        )
      )
    ORDER BY tasks.id
    LIMIT ${REMINDER_CANDIDATE_PAGE_SIZE}
  `;
  const parsedRows = reminderCandidateSchema.safeParse(rows);

  if (!parsedRows.success) {
    throw new Error("The database returned invalid notification candidates.");
  }

  return parsedRows.data;
}

export async function insertNotificationDeliveries(
  records: Array<typeof notificationDeliveries.$inferInsert>,
): Promise<number> {
  if (records.length === 0) {
    return 0;
  }

  const inserted = await db
    .insert(notificationDeliveries)
    .values(records)
    .onConflictDoNothing({ target: notificationDeliveries.dedupeKey })
    .returning({ id: notificationDeliveries.id });

  return inserted.length;
}

export async function cancelStaleNotificationDeliveries(): Promise<void> {
  await sqlClient`
    UPDATE notification_deliveries
    SET
      status = 'cancelled',
      failure_reason = 'This reminder expired before it could be delivered.'
    WHERE status = 'pending'
      AND scheduled_at < now() - interval '1 hour'
  `;
  await sqlClient`
    UPDATE notification_deliveries
    SET
      status = 'failed',
      failure_reason = 'Delivery status could not be confirmed after interruption.'
    WHERE status = 'sending'
      AND scheduled_at < now() - interval '1 hour'
  `;
}

export async function claimPendingEmailDeliveries(limit = 50) {
  const rows = await sqlClient`
    WITH eligible AS (
      SELECT
        deliveries.id,
        concat_ws(
          ' · ',
          CASE
            WHEN deliveries.message LIKE '%Due %'
              AND preferences.due_date_reminders
              AND tasks.due_date = (
                (now() AT TIME ZONE preferences.time_zone)::date
                + preferences.due_date_lead_days
              )
            THEN CASE
              WHEN tasks.due_date = (now() AT TIME ZONE preferences.time_zone)::date
                THEN 'Due today'
              ELSE 'Due ' || tasks.due_date::text
            END
          END,
          CASE
            WHEN deliveries.message LIKE '%Overdue%'
              AND preferences.overdue_reminders
              AND tasks.due_date <
                (now() AT TIME ZONE preferences.time_zone)::date
            THEN 'Overdue'
          END,
          CASE
            WHEN deliveries.message LIKE '%On today''s confirmed plan%'
              AND preferences.planned_task_reminders
              AND EXISTS (
                SELECT 1
                FROM daily_plan_tasks
                INNER JOIN daily_plans
                  ON daily_plans.id = daily_plan_tasks.daily_plan_id
                  AND daily_plans.user_id = daily_plan_tasks.user_id
                WHERE daily_plan_tasks.task_id = tasks.id
                  AND daily_plan_tasks.user_id = tasks.user_id
                  AND daily_plan_tasks.plan_status = 'planned'
                  AND daily_plans.confirmed_at IS NOT NULL
                  AND daily_plans.plan_date =
                    (now() AT TIME ZONE preferences.time_zone)::date
              )
            THEN 'On today''s confirmed plan'
          END
        ) AS message
      FROM notification_deliveries AS deliveries
      INNER JOIN notification_preferences AS preferences
        ON preferences.user_id = deliveries.user_id
      INNER JOIN tasks
        ON tasks.id = deliveries.task_id
        AND tasks.user_id = deliveries.user_id
      WHERE deliveries.channel = 'email'
        AND deliveries.status = 'pending'
        AND deliveries.scheduled_at <= now()
        AND deliveries.reminder_date =
          (now() AT TIME ZONE preferences.time_zone)::date
        AND preferences.enabled
        AND preferences.email_enabled
        AND tasks.status IN ('open', 'in_progress')
        AND EXTRACT(
          EPOCH FROM (
            (now() AT TIME ZONE preferences.time_zone)::time
            - preferences.daily_reminder_time::time
          )
        ) BETWEEN 0 AND 1800
        AND (
          (
            deliveries.message LIKE '%Due %'
            AND
            preferences.due_date_reminders
            AND tasks.due_date = (
              (now() AT TIME ZONE preferences.time_zone)::date
              + preferences.due_date_lead_days
            )
          )
          OR (
            deliveries.message LIKE '%Overdue%'
            AND
            preferences.overdue_reminders
            AND tasks.due_date <
              (now() AT TIME ZONE preferences.time_zone)::date
          )
          OR (
            deliveries.message LIKE '%On today''s confirmed plan%'
            AND
            preferences.planned_task_reminders
            AND EXISTS (
              SELECT 1
              FROM daily_plan_tasks
              INNER JOIN daily_plans
                ON daily_plans.id = daily_plan_tasks.daily_plan_id
                AND daily_plans.user_id = daily_plan_tasks.user_id
              WHERE daily_plan_tasks.task_id = tasks.id
                AND daily_plan_tasks.user_id = tasks.user_id
                AND daily_plan_tasks.plan_status = 'planned'
                AND daily_plans.confirmed_at IS NOT NULL
                AND daily_plans.plan_date =
                  (now() AT TIME ZONE preferences.time_zone)::date
            )
          )
        )
      ORDER BY deliveries.scheduled_at, deliveries.id
      FOR UPDATE OF deliveries SKIP LOCKED
      LIMIT ${limit}
    ),
    claimed AS (
      UPDATE notification_deliveries AS deliveries
      SET status = 'sending', message = eligible.message
      FROM eligible
      WHERE deliveries.id = eligible.id
      RETURNING deliveries.id, deliveries.user_id, deliveries.task_title, deliveries.message
    )
    SELECT claimed.id, users.email, claimed.task_title AS "taskTitle", claimed.message
    FROM claimed
    INNER JOIN users ON users.id = claimed.user_id
  `;
  const parsedRows = emailClaimSchema.safeParse(rows);

  if (!parsedRows.success) {
    throw new Error(
      "The database returned invalid email notification records.",
    );
  }

  return parsedRows.data;
}

export async function claimPendingBrowserDeliveries(
  userId: string,
  localDate: string,
  limit = 10,
) {
  const rows = await sqlClient`
    WITH eligible AS (
      SELECT
        deliveries.id,
        concat_ws(
          ' · ',
          CASE
            WHEN deliveries.message LIKE '%Due %'
              AND preferences.due_date_reminders
              AND tasks.due_date = (
                ${localDate}::date + preferences.due_date_lead_days
              )
            THEN CASE
              WHEN tasks.due_date = ${localDate}::date
                THEN 'Due today'
              ELSE 'Due ' || tasks.due_date::text
            END
          END,
          CASE
            WHEN deliveries.message LIKE '%Overdue%'
              AND preferences.overdue_reminders
              AND tasks.due_date < ${localDate}::date
            THEN 'Overdue'
          END,
          CASE
            WHEN deliveries.message LIKE '%On today''s confirmed plan%'
              AND preferences.planned_task_reminders
              AND EXISTS (
                SELECT 1
                FROM daily_plan_tasks
                INNER JOIN daily_plans
                  ON daily_plans.id = daily_plan_tasks.daily_plan_id
                  AND daily_plans.user_id = daily_plan_tasks.user_id
                WHERE daily_plan_tasks.task_id = tasks.id
                  AND daily_plan_tasks.user_id = tasks.user_id
                  AND daily_plan_tasks.plan_status = 'planned'
                  AND daily_plans.confirmed_at IS NOT NULL
                  AND daily_plans.plan_date = ${localDate}::date
              )
            THEN 'On today''s confirmed plan'
          END
        ) AS message
      FROM notification_deliveries AS deliveries
      INNER JOIN notification_preferences AS preferences
        ON preferences.user_id = deliveries.user_id
      INNER JOIN tasks
        ON tasks.id = deliveries.task_id
        AND tasks.user_id = deliveries.user_id
      WHERE deliveries.user_id = ${userId}
        AND deliveries.channel = 'browser'
        AND deliveries.status = 'pending'
        AND deliveries.reminder_date = ${localDate}::date
        AND deliveries.scheduled_at <= now()
        AND preferences.enabled
        AND preferences.browser_enabled
        AND tasks.status IN ('open', 'in_progress')
        AND EXTRACT(
          EPOCH FROM (
            (now() AT TIME ZONE preferences.time_zone)::time
            - preferences.daily_reminder_time::time
          )
        ) BETWEEN 0 AND 1800
        AND (
          (
            deliveries.message LIKE '%Due %'
            AND
            preferences.due_date_reminders
            AND tasks.due_date = (
              ${localDate}::date + preferences.due_date_lead_days
            )
          )
          OR (
            deliveries.message LIKE '%Overdue%'
            AND
            preferences.overdue_reminders
            AND tasks.due_date < ${localDate}::date
          )
          OR (
            deliveries.message LIKE '%On today''s confirmed plan%'
            AND
            preferences.planned_task_reminders
            AND EXISTS (
              SELECT 1
              FROM daily_plan_tasks
              INNER JOIN daily_plans
                ON daily_plans.id = daily_plan_tasks.daily_plan_id
                AND daily_plans.user_id = daily_plan_tasks.user_id
              WHERE daily_plan_tasks.task_id = tasks.id
                AND daily_plan_tasks.user_id = tasks.user_id
                AND daily_plan_tasks.plan_status = 'planned'
                AND daily_plans.confirmed_at IS NOT NULL
                AND daily_plans.plan_date = ${localDate}::date
            )
          )
        )
      ORDER BY deliveries.scheduled_at, deliveries.id
      FOR UPDATE OF deliveries SKIP LOCKED
      LIMIT ${limit}
    ),
    claimed AS (
      UPDATE notification_deliveries AS deliveries
      SET status = 'sending', message = eligible.message
      FROM eligible
      WHERE deliveries.id = eligible.id
      RETURNING deliveries.id, deliveries.task_title, deliveries.message
    )
    SELECT id, task_title AS "taskTitle", message FROM claimed
  `;
  const parsedRows = browserClaimSchema.safeParse(rows);

  if (!parsedRows.success) {
    throw new Error(
      "The database returned invalid browser notification records.",
    );
  }

  return parsedRows.data;
}

export async function finishBrowserDeliveryForUser(
  userId: string,
  deliveryId: string,
  delivered: boolean,
): Promise<boolean> {
  const [delivery] = await db
    .update(notificationDeliveries)
    .set(
      delivered
        ? { status: "sent", sentAt: new Date(), failureReason: null }
        : {
            status: "failed",
            failureReason: "The browser could not display this notification.",
          },
    )
    .where(
      and(
        eq(notificationDeliveries.id, deliveryId),
        eq(notificationDeliveries.userId, userId),
        eq(notificationDeliveries.channel, "browser"),
        eq(notificationDeliveries.status, "sending"),
      ),
    )
    .returning({ id: notificationDeliveries.id });

  return delivery !== undefined;
}

export async function finishEmailDelivery(
  deliveryId: string,
  delivered: boolean,
  failureReason?: string,
): Promise<void> {
  await db
    .update(notificationDeliveries)
    .set(
      delivered
        ? { status: "sent", sentAt: new Date(), failureReason: null }
        : {
            status: "failed",
            failureReason:
              failureReason ?? "The SMTP relay did not accept this email.",
          },
    )
    .where(
      and(
        eq(notificationDeliveries.id, deliveryId),
        eq(notificationDeliveries.status, "sending"),
      ),
    );
}
