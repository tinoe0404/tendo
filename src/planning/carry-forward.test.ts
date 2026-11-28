import { describe, expect, it } from "vitest";
import { identifyCarryForwardTaskIds } from "./carry-forward";

describe("carry-forward candidate selection", () => {
  it("keeps unique active tasks with persisted unfinished-plan evidence", () => {
    const taskIds = identifyCarryForwardTaskIds([
      { id: "unfinished", status: "open", carriedForward: true },
      { id: "unfinished", status: "in_progress", carriedForward: true },
      { id: "ordinary", status: "open", carriedForward: false },
      { id: "completed", status: "completed", carriedForward: true },
      { id: "cancelled", status: "cancelled", carriedForward: true },
    ]);

    expect([...taskIds]).toEqual(["unfinished"]);
  });
});
