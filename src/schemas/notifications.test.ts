import { describe, expect, it } from "vitest";
import { notificationPreferencesSchema } from "./notifications";

const validPreferences = {
  enabled: true,
  browserEnabled: false,
  emailEnabled: true,
  dueDateReminders: true,
  dueDateLeadDays: 1,
  plannedTaskReminders: true,
  overdueReminders: false,
  dailyReminderTime: "09:30",
  timeZone: "America/Los_Angeles",
};

describe("notification preference validation", () => {
  it("accepts supported delivery options and IANA time zones", () => {
    expect(
      notificationPreferencesSchema.safeParse(validPreferences).success,
    ).toBe(true);
  });

  it.each([
    { ...validPreferences, dueDateLeadDays: 2 },
    { ...validPreferences, dailyReminderTime: "24:00" },
    { ...validPreferences, timeZone: "Not/A_Zone" },
  ])("rejects invalid reminder settings", (preferences) => {
    expect(notificationPreferencesSchema.safeParse(preferences).success).toBe(
      false,
    );
  });
});
