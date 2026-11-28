import { z } from "zod";

export const taskPriorities = ["low", "medium", "high"] as const;
export const taskStatuses = [
  "open",
  "in_progress",
  "completed",
  "cancelled",
] as const;
export const dailyPlanTaskStatuses = [
  "planned",
  "completed",
  "skipped",
] as const;
export const taskPriorityFilters = ["all", "high", "medium", "low"] as const;
export const taskDueDateFilters = [
  "all",
  "overdue",
  "today",
  "upcoming",
  "no-date",
] as const;
export const taskSortOptions = [
  "recent",
  "oldest",
  "due-date",
  "priority",
  "duration",
] as const;

export const TASK_TITLE_MAX_LENGTH = 200;
export const TASK_DESCRIPTION_MAX_LENGTH = 5_000;
export const TASK_SEARCH_MAX_LENGTH = 100;

export const taskPrioritySchema = z.enum(taskPriorities);
export const taskStatusSchema = z.enum(taskStatuses);
export const dailyPlanTaskStatusSchema = z.enum(dailyPlanTaskStatuses);
export const taskIdSchema = z.uuid();

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a task title.")
    .max(
      TASK_TITLE_MAX_LENGTH,
      `Task titles must be ${TASK_TITLE_MAX_LENGTH} characters or fewer.`,
    ),
  description: z
    .string()
    .trim()
    .max(
      TASK_DESCRIPTION_MAX_LENGTH,
      `Descriptions must be ${TASK_DESCRIPTION_MAX_LENGTH} characters or fewer.`,
    )
    .optional()
    .transform((value) => value || undefined),
  priority: z.preprocess(
    (value) => (value === "" ? undefined : value),
    taskPrioritySchema.optional(),
  ),
  dueDate: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.iso.date().optional(),
  ),
  estimatedDuration: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce
      .number()
      .int("Estimated duration must be a whole number of minutes.")
      .positive("Estimated duration must be greater than zero.")
      .max(2_147_483_647, "Estimated duration is too large.")
      .optional(),
  ),
});

export const updateTaskSchema = createTaskSchema.extend({
  taskId: taskIdSchema,
});

export const rescheduleTaskSchema = z.object({
  taskId: taskIdSchema,
  dueDate: z.iso.date(),
});

export const taskCompletionSchema = z.object({
  taskId: taskIdSchema,
  completed: z.boolean(),
});

export const taskInboxFiltersSchema = z.object({
  q: z
    .string()
    .trim()
    .max(
      TASK_SEARCH_MAX_LENGTH,
      `Search must be ${TASK_SEARCH_MAX_LENGTH} characters or fewer.`,
    )
    .default(""),
  priority: z.enum(taskPriorityFilters).default("all"),
  due: z.enum(taskDueDateFilters).default("all"),
  sort: z.enum(taskSortOptions).default("recent"),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TaskInboxFilters = z.infer<typeof taskInboxFiltersSchema>;
