import { z } from "zod";

const timeZoneSchema = z
  .string()
  .trim()
  .min(1, "Enter a time zone.")
  .max(100, "Time zone is too long.")
  .refine((timeZone) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone });
      return true;
    } catch {
      return false;
    }
  }, "Enter a valid IANA time zone.");

export const notificationPreferencesSchema = z.object({
  enabled: z.boolean(),
  browserEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  dueDateReminders: z.boolean(),
  dueDateLeadDays: z.union([z.literal(0), z.literal(1), z.literal(3)]),
  plannedTaskReminders: z.boolean(),
  overdueReminders: z.boolean(),
  dailyReminderTime: z
    .string()
    .regex(
      /^(?:[01]\d|2[0-3]):[0-5]\d$/,
      "Choose a valid daily reminder time.",
    ),
  timeZone: timeZoneSchema,
});

export type NotificationPreferencesInput = z.infer<
  typeof notificationPreferencesSchema
>;
