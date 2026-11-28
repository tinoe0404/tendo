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

export const removeDailyPlanTaskSchema = z.object({
  planDate: dailyPlanDateSchema,
  planTaskId: z.uuid(),
});

export const reorderDailyPlanTasksSchema = z
  .object({
    planDate: dailyPlanDateSchema,
    planTaskIds: z.array(z.uuid()).min(1),
  })
  .refine(
    ({ planTaskIds }) => new Set(planTaskIds).size === planTaskIds.length,
    "Planned tasks must not be duplicated.",
  );

export const confirmDailyPlanSchema = z.object({
  planDate: dailyPlanDateSchema,
});
