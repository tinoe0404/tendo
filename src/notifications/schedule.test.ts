import { describe, expect, it } from "vitest";
import {
  addDaysToDate,
  getLocalDateTime,
  isReminderWindowOpen,
} from "./schedule";

describe("notification schedule helpers", () => {
  it("uses the user's local date and time across daylight-saving changes", () => {
    expect(
      getLocalDateTime(
        new Date("2025-03-09T06:59:00.000Z"),
        "America/New_York",
      ),
    ).toEqual({ date: "2025-03-09", minutesAfterMidnight: 119 });
    expect(
      getLocalDateTime(
        new Date("2025-03-09T07:00:00.000Z"),
        "America/New_York",
      ),
    ).toEqual({ date: "2025-03-09", minutesAfterMidnight: 180 });
    expect(
      getLocalDateTime(
        new Date("2025-11-02T06:30:00.000Z"),
        "America/New_York",
      ),
    ).toEqual({ date: "2025-11-02", minutesAfterMidnight: 90 });
  });

  it("calculates lead dates and supports the configured scheduler jitter window", () => {
    expect(addDaysToDate("2025-12-31", 1)).toBe("2026-01-01");
    expect(addDaysToDate("2024-02-28", 1)).toBe("2024-02-29");
    expect(isReminderWindowOpen(9 * 60, "09:00")).toBe(true);
    expect(isReminderWindowOpen(9 * 60 + 30, "09:00")).toBe(true);
    expect(isReminderWindowOpen(9 * 60 + 31, "09:00")).toBe(false);
    expect(isReminderWindowOpen(8 * 60 + 59, "09:00")).toBe(false);
  });
});
