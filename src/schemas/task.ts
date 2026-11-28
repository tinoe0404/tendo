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

export const taskPrioritySchema = z.enum(taskPriorities);
export const taskStatusSchema = z.enum(taskStatuses);
export const dailyPlanTaskStatusSchema = z.enum(dailyPlanTaskStatuses);
