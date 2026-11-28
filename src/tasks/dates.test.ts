import { describe, expect, it } from "vitest";
import {
  formatLocalDateString,
  getDueDateCategory,
  getLocalDateString,
  getUtcDateString,
  getUtcTomorrow,
  isTaskOverdue,
} from "./dates";

describe("task due-date helpers", () => {
  it("derives calendar dates in UTC", () => {
    expect(getUtcDateString(new Date("2026-11-28T23:30:00.000Z"))).toBe(
      "2026-11-28",
    );
    expect(getUtcTomorrow("2026-12-31")).toBe("2027-01-01");
  });

  it("derives and formats dates in the current local time zone", () => {
    const localDate = new Date(2026, 10, 28, 23, 45);
    const expected = new Intl.DateTimeFormat(undefined, {
      dateStyle: "full",
    }).format(new Date(2026, 10, 28, 12));

    expect(getLocalDateString(localDate)).toBe("2026-11-28");
    expect(formatLocalDateString("2026-11-28")).toBe(expected);
  });

  it.each([
    [null, "no-date"],
    ["2026-11-27", "overdue"],
    ["2026-11-28", "today"],
    ["2026-11-29", "tomorrow"],
    ["2026-11-30", "future"],
  ] as const)("classifies due date %s", (dueDate, expected) => {
    expect(getDueDateCategory(dueDate, "2026-11-28")).toBe(expected);
  });

  it("uses the supplied local planning date and excludes inactive tasks", () => {
    expect(isTaskOverdue("2026-11-27", "2026-11-28", "open")).toBe(true);
    expect(isTaskOverdue("2026-11-28", "2026-11-28", "open")).toBe(false);
    expect(isTaskOverdue("2026-11-29", "2026-11-28", "open")).toBe(false);
    expect(isTaskOverdue(null, "2026-11-28", "open")).toBe(false);
    expect(isTaskOverdue("2026-11-27", "2026-11-28", "completed")).toBe(false);
    expect(isTaskOverdue("2026-11-27", "2026-11-28", "cancelled")).toBe(false);
    expect(isTaskOverdue("2026-11-27", "2026-11-28", "deleted")).toBe(false);
    expect(getDueDateCategory("2026-11-27", "2026-11-28", "completed")).toBe(
      "past",
    );
  });
});
