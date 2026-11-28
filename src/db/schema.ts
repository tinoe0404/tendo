import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  dailyPlanTaskStatuses,
  taskPriorities,
  taskStatuses,
} from "@/schemas/task";

export const taskPriorityEnum = pgEnum("task_priority", taskPriorities);
export const taskStatusEnum = pgEnum("task_status", taskStatuses);
export const dailyPlanTaskStatusEnum = pgEnum(
  "daily_plan_task_status",
  dailyPlanTaskStatuses,
);
export const notificationChannelEnum = pgEnum("notification_channel", [
  "browser",
  "email",
]);
export const notificationDeliveryStatusEnum = pgEnum(
  "notification_delivery_status",
  ["pending", "sending", "sent", "failed", "cancelled"],
);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow();

const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow();

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("users_email_unique_idx").on(sql`lower(${table.email})`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_unique_idx").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const authLoginRateLimits = pgTable(
  "auth_login_rate_limits",
  {
    keyHash: text("key_hash").primaryKey(),
    windowStartedAt: timestamp("window_started_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    attempts: integer("attempts").notNull(),
  },
  (table) => [
    check(
      "auth_login_rate_limits_attempts_positive_check",
      sql`${table.attempts} > 0`,
    ),
    index("auth_login_rate_limits_window_started_at_idx").on(
      table.windowStartedAt,
    ),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    priority: taskPriorityEnum("priority").notNull().default("medium"),
    status: taskStatusEnum("status").notNull().default("open"),
    dueDate: date("due_date", { mode: "string" }),
    estimatedDuration: integer("estimated_duration"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    completedAt: timestamp("completed_at", {
      withTimezone: true,
      mode: "date",
    }),
  },
  (table) => [
    check(
      "tasks_estimated_duration_positive_check",
      sql`${table.estimatedDuration} is null or ${table.estimatedDuration} > 0`,
    ),
    index("tasks_user_id_idx").on(table.userId),
    index("tasks_user_status_idx").on(table.userId, table.status),
    index("tasks_user_due_date_idx").on(table.userId, table.dueDate),
    unique("tasks_id_user_id_unique").on(table.id, table.userId),
  ],
);

export const dailyPlans = pgTable(
  "daily_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planDate: date("plan_date", { mode: "string" }).notNull(),
    availableMinutes: integer("available_minutes").notNull(),
    confirmedAt: timestamp("confirmed_at", {
      withTimezone: true,
      mode: "date",
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      "daily_plans_available_minutes_nonnegative_check",
      sql`${table.availableMinutes} >= 0`,
    ),
    uniqueIndex("daily_plans_user_date_unique_idx").on(
      table.userId,
      table.planDate,
    ),
    unique("daily_plans_id_user_id_unique").on(table.id, table.userId),
  ],
);

export const dailyPlanTasks = pgTable(
  "daily_plan_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    dailyPlanId: uuid("daily_plan_id").notNull(),
    taskId: uuid("task_id").notNull(),
    userId: uuid("user_id").notNull(),
    position: integer("position").notNull(),
    planStatus: dailyPlanTaskStatusEnum("plan_status")
      .notNull()
      .default("planned"),
    carriedForward: boolean("carried_forward").notNull().default(false),
    taskTitle: text("task_title").notNull(),
    taskDescription: text("task_description"),
    taskPriority: taskPriorityEnum("task_priority").notNull(),
    taskDueDate: date("task_due_date", { mode: "string" }),
    taskEstimatedDuration: integer("task_estimated_duration"),
    completedAt: timestamp("completed_at", {
      withTimezone: true,
      mode: "date",
    }),
    createdAt: createdAt(),
  },
  (table) => [
    check(
      "daily_plan_tasks_position_nonnegative_check",
      sql`${table.position} >= 0`,
    ),
    foreignKey({
      name: "daily_plan_tasks_plan_owner_fk",
      columns: [table.dailyPlanId, table.userId],
      foreignColumns: [dailyPlans.id, dailyPlans.userId],
    }).onDelete("cascade"),
    check(
      "daily_plan_tasks_task_estimated_duration_positive_check",
      sql`${table.taskEstimatedDuration} is null or ${table.taskEstimatedDuration} > 0`,
    ),
    uniqueIndex("daily_plan_tasks_plan_task_unique_idx").on(
      table.dailyPlanId,
      table.taskId,
    ),
    uniqueIndex("daily_plan_tasks_plan_position_unique_idx").on(
      table.dailyPlanId,
      table.position,
    ),
    index("daily_plan_tasks_task_id_idx").on(table.taskId),
  ],
);

export const taskCompletionHistory = pgTable(
  "task_completion_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: uuid("task_id").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    priority: taskPriorityEnum("priority").notNull(),
    dueDate: date("due_date", { mode: "string" }),
    estimatedDuration: integer("estimated_duration"),
    completedAt: timestamp("completed_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
  },
  (table) => [
    check(
      "task_completion_history_estimated_duration_positive_check",
      sql`${table.estimatedDuration} is null or ${table.estimatedDuration} > 0`,
    ),
    index("task_completion_history_user_completed_idx").on(
      table.userId,
      table.completedAt,
      table.id,
    ),
  ],
);

export const notificationPreferences = pgTable(
  "notification_preferences",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(false),
    browserEnabled: boolean("browser_enabled").notNull().default(false),
    emailEnabled: boolean("email_enabled").notNull().default(false),
    dueDateReminders: boolean("due_date_reminders").notNull().default(false),
    dueDateLeadDays: integer("due_date_lead_days").notNull().default(1),
    plannedTaskReminders: boolean("planned_task_reminders")
      .notNull()
      .default(false),
    overdueReminders: boolean("overdue_reminders").notNull().default(false),
    dailyReminderTime: text("daily_reminder_time").notNull().default("09:00"),
    timeZone: text("time_zone").notNull().default("UTC"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      "notification_preferences_due_date_lead_days_check",
      sql`${table.dueDateLeadDays} in (0, 1, 3)`,
    ),
    check(
      "notification_preferences_daily_reminder_time_check",
      sql`${table.dailyReminderTime} ~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$'`,
    ),
  ],
);

export const notificationDeliveries = pgTable(
  "notification_deliveries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: uuid("task_id"),
    taskTitle: text("task_title").notNull(),
    message: text("message").notNull(),
    reminderDate: date("reminder_date", { mode: "string" }).notNull(),
    scheduledAt: timestamp("scheduled_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    channel: notificationChannelEnum("channel").notNull(),
    status: notificationDeliveryStatusEnum("status")
      .notNull()
      .default("pending"),
    failureReason: text("failure_reason"),
    createdAt: createdAt(),
    sentAt: timestamp("sent_at", { withTimezone: true, mode: "date" }),
    dedupeKey: text("dedupe_key").notNull(),
  },
  (table) => [
    uniqueIndex("notification_deliveries_dedupe_key_unique_idx").on(
      table.dedupeKey,
    ),
    index("notification_deliveries_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
    index("notification_deliveries_pending_idx").on(
      table.status,
      table.channel,
      table.scheduledAt,
    ),
  ],
);
