import { describe, expect, it } from "vitest";
import {
  completedTaskHistoryFiltersSchema,
  planHistoryPageSchema,
} from "./history";

describe("history query schemas", () => {
  it("trims and validates completed-task history filters", () => {
    expect(
      completedTaskHistoryFiltersSchema.parse({
        q: "  planning  ",
        from: "2026-11-01",
        to: "2026-11-28",
        sort: "oldest",
        page: "3",
      }),
    ).toEqual({
      q: "planning",
      from: "2026-11-01",
      to: "2026-11-28",
      sort: "oldest",
      page: 3,
    });
  });

  it("accepts cleared date filters from the native filter form", () => {
    expect(
      completedTaskHistoryFiltersSchema.parse({ from: "", to: "" }),
    ).toEqual({
      q: undefined,
      from: undefined,
      to: undefined,
      sort: "newest",
      page: 1,
    });
  });

  it("rejects invalid date ranges, sort values, and page numbers", () => {
    expect(
      completedTaskHistoryFiltersSchema.safeParse({
        from: "2026-11-29",
        to: "2026-11-28",
      }).success,
    ).toBe(false);
    expect(
      completedTaskHistoryFiltersSchema.safeParse({ sort: "random" }).success,
    ).toBe(false);
    expect(
      completedTaskHistoryFiltersSchema.safeParse({ page: "0" }).success,
    ).toBe(false);
  });

  it("applies safe defaults and validates plan-history pagination", () => {
    expect(planHistoryPageSchema.parse({})).toEqual({
      date: undefined,
      page: 1,
    });
    expect(
      planHistoryPageSchema.safeParse({ date: "2026-02-30", page: "10000" })
        .success,
    ).toBe(false);
  });
});
