import { describe, expect, it } from "vitest";
import { getDueDateCategory, getUtcDateString, getUtcTomorrow } from "./dates";

describe("task due-date helpers", () => {
  it("derives calendar dates in UTC", () => {
    expect(getUtcDateString(new Date("2026-11-28T23:30:00.000Z"))).toBe(
      "2026-11-28",
    );
    expect(getUtcTomorrow("2026-12-31")).toBe("2027-01-01");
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
});
