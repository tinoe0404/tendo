import { z } from "zod";

const pageSchema = z
  .string()
  .regex(/^[1-9]\d{0,3}$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(9999))
  .optional()
  .transform((page) => page ?? 1);
const optionalDateSchema = z
  .union([z.literal(""), z.iso.date()])
  .optional()
  .transform((date) => date || undefined);

export const completedTaskHistoryFiltersSchema = z
  .object({
    q: z
      .string()
      .trim()
      .max(100, "Search must be 100 characters or fewer.")
      .optional()
      .transform((query) => query || undefined),
    from: optionalDateSchema,
    to: optionalDateSchema,
    sort: z.enum(["newest", "oldest"]).optional().default("newest"),
    page: pageSchema,
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    message: "The start date must be on or before the end date.",
    path: ["from"],
  });

export const planHistoryPageSchema = z.object({
  date: z.iso.date().optional(),
  page: pageSchema,
});
