import { z } from "zod";

export const dailyPlanDateSchema = z.iso.date();
export const MAX_DAILY_AVAILABLE_MINUTES = 1440;

export const updateDailyPlanAvailabilitySchema = z.object({
  planDate: dailyPlanDateSchema,
  availableMinutes: z
    .number()
    .int("Available time must be a whole number of minutes.")
    .min(1, "Enter at least one available minute.")
    .max(
      MAX_DAILY_AVAILABLE_MINUTES,
      `Available time must be ${MAX_DAILY_AVAILABLE_MINUTES} minutes or less.`,
    ),
});

export const completeDailyPlanTaskSchema = z.object({
  planDate: dailyPlanDateSchema,
  planTaskId: z.uuid(),
});

export const addDailyPlanTaskSchema = z.object({
  planDate: dailyPlanDateSchema,
  taskId: z.uuid(),
});

export const carryForwardDailyPlanTaskSchema = z
  .object({
    sourceDate: dailyPlanDateSchema,
    targetDate: dailyPlanDateSchema,
    planTaskId: z.uuid(),
  })
  .refine(({ sourceDate, targetDate }) => targetDate > sourceDate, {
    message: "Choose a future date for the carried-forward task.",
    path: ["targetDate"],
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
