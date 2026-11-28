import { describe, expect, it } from "vitest";
import {
  applyWorkloadToRecommendations,
  calculateEstimatedDurationTotals,
  calculateWorkload,
} from "./workload";

const task = (estimatedDuration: number | null) => ({ estimatedDuration });

describe("daily workload calculations", () => {
  it("calculates known duration, remaining capacity, and unknown estimates", () => {
    expect(calculateWorkload(240, [task(60), task(null), task(30)])).toEqual({
      estimatedMinutes: 90,
      unknownDurationCount: 1,
      invalidDurationCount: 0,
      availableMinutes: 240,
      remainingMinutes: 150,
      overCapacityMinutes: 0,
      capacityConfigured: true,
      status: "uncertain",
    });
  });

  it("does not claim capacity when no available time is configured", () => {
    const workload = calculateWorkload(0, [task(30)]);

    expect(workload.capacityConfigured).toBe(false);
    expect(workload.remainingMinutes).toBeNull();
    expect(workload.status).toBe("unconfigured");
  });

  it("reports known over-capacity minutes", () => {
    const workload = calculateWorkload(60, [task(45), task(30)]);

    expect(workload.remainingMinutes).toBe(0);
    expect(workload.overCapacityMinutes).toBe(15);
    expect(workload.status).toBe("over_capacity");
  });

  it("does not count zero or invalid estimates as zero minutes", () => {
    expect(
      calculateEstimatedDurationTotals([task(0), task(1.5), task(-5)]),
    ).toEqual({
      estimatedMinutes: 0,
      unknownDurationCount: 0,
      invalidDurationCount: 3,
    });
  });

  it("selects known-duration recommendations without exceeding remaining time", () => {
    const ranked = [
      { id: "fits", estimatedDuration: 30, reasons: [] },
      { id: "too-long", estimatedDuration: 80, reasons: [] },
      { id: "also-fits", estimatedDuration: 20, reasons: [] },
    ];

    const result = applyWorkloadToRecommendations(ranked, 100, [task(30)]);

    expect(result.recommendations.map(({ id }) => id)).toEqual([
      "fits",
      "also-fits",
    ]);
    expect(result.excludedForCapacity).toBe(1);
    expect(
      result.recommendations.reduce(
        (sum, recommendation) => sum + (recommendation.estimatedDuration ?? 0),
        0,
      ),
    ).toBeLessThanOrEqual(70);
  });

  it("keeps unknown-duration candidates visible without treating them as zero", () => {
    const result = applyWorkloadToRecommendations(
      [
        { id: "unknown", estimatedDuration: null, reasons: [] },
        { id: "known", estimatedDuration: 10, reasons: [] },
      ],
      10,
      [],
    );

    expect(result.recommendations.map(({ id }) => id)).toEqual([
      "unknown",
      "known",
    ]);
    expect(result.recommendations[0]?.capacityFit).toBe("uncertain");
    expect(result.recommendations[0]?.reasons).toContain(
      "Add a time estimate to check whether this task fits.",
    );
    expect(result.excludedForCapacity).toBe(0);
  });

  it("keeps carried-forward tasks visible when their estimates exceed capacity", () => {
    const result = applyWorkloadToRecommendations(
      [
        {
          id: "carried",
          estimatedDuration: 90,
          carriedForward: true,
          reasons: ["Carried forward from a previous plan."],
        },
        { id: "new", estimatedDuration: 90, reasons: [] },
      ],
      60,
      [],
    );

    expect(result.recommendations.map(({ id }) => id)).toEqual(["carried"]);
    expect(result.recommendations[0]?.capacityFit).toBe("exceeds_capacity");
    expect(result.excludedForCapacity).toBe(1);
  });

  it("keeps candidates visible when capacity is unset and flags the uncertainty", () => {
    const result = applyWorkloadToRecommendations(
      [{ id: "candidate", estimatedDuration: 120, reasons: [] }],
      0,
      [],
    );

    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0]?.capacityFit).toBe("not_configured");
    expect(result.excludedForCapacity).toBe(0);
  });

  it("marks a fitting estimate uncertain when planned task durations are unknown", () => {
    const result = applyWorkloadToRecommendations(
      [{ id: "candidate", estimatedDuration: 30, reasons: [] }],
      60,
      [task(null)],
    );

    expect(result.recommendations[0]?.capacityFit).toBe("uncertain");
    expect(result.recommendations[0]?.reasons).toContain(
      "Other planned tasks lack valid estimates, so capacity fit is uncertain.",
    );
  });
});
