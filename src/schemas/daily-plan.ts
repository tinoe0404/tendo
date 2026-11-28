import { z } from "zod";

export const dailyPlanDateSchema = z.iso.date();

export const completeDailyPlanTaskSchema = z.object({
  planDate: dailyPlanDateSchema,
  planTaskId: z.uuid(),
});

export const addDailyPlanTaskSchema = z.object({
  planDate: dailyPlanDateSchema,
  taskId: z.uuid(),
});
