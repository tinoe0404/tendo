export type WorkloadTask = {
  estimatedDuration: number | null;
};

export type WorkloadStatus =
  "unconfigured" | "over_capacity" | "uncertain" | "within_capacity";

export type CapacityFit =
  "fits" | "uncertain" | "not_configured" | "exceeds_capacity";

export type CapacityAware<T> = T & {
  capacityFit: CapacityFit;
  carriedForward?: boolean;
};

export function isValidEstimatedDuration(
  duration: number | null,
): duration is number {
  return duration !== null && Number.isSafeInteger(duration) && duration > 0;
}

export function calculateEstimatedDurationTotals(
  tasks: readonly WorkloadTask[],
) {
  let estimatedMinutes = 0;
  let unknownDurationCount = 0;
  let invalidDurationCount = 0;

  for (const task of tasks) {
    if (task.estimatedDuration === null) {
      unknownDurationCount += 1;
    } else if (isValidEstimatedDuration(task.estimatedDuration)) {
      estimatedMinutes += task.estimatedDuration;
    } else {
      invalidDurationCount += 1;
    }
  }

  return { estimatedMinutes, unknownDurationCount, invalidDurationCount };
}

export function calculateWorkload(
  availableMinutes: number,
  tasks: readonly WorkloadTask[],
) {
  const totals = calculateEstimatedDurationTotals(tasks);
  const capacityConfigured =
    Number.isSafeInteger(availableMinutes) && availableMinutes > 0;
  const remainingMinutes = capacityConfigured
    ? Math.max(0, availableMinutes - totals.estimatedMinutes)
    : null;
  const overCapacityMinutes = capacityConfigured
    ? Math.max(0, totals.estimatedMinutes - availableMinutes)
    : 0;

  let status: WorkloadStatus = "unconfigured";

  if (capacityConfigured) {
    if (overCapacityMinutes > 0) {
      status = "over_capacity";
    } else if (
      totals.unknownDurationCount > 0 ||
      totals.invalidDurationCount > 0
    ) {
      status = "uncertain";
    } else {
      status = "within_capacity";
    }
  }

  return {
    ...totals,
    availableMinutes: capacityConfigured ? availableMinutes : null,
    remainingMinutes,
    overCapacityMinutes,
    capacityConfigured,
    status,
  };
}

export function applyWorkloadToRecommendations<
  T extends WorkloadTask & {
    reasons: string[];
    carriedForward?: boolean;
  },
>(
  rankedRecommendations: readonly T[],
  availableMinutes: number,
  plannedTasks: readonly WorkloadTask[],
) {
  const workload = calculateWorkload(availableMinutes, plannedTasks);
  let remainingMinutes = workload.remainingMinutes;
  let excludedForCapacity = 0;
  const recommendations: CapacityAware<T>[] = [];

  for (const recommendation of rankedRecommendations) {
    const duration = recommendation.estimatedDuration;
    const hasKnownDuration = isValidEstimatedDuration(duration);

    if (!workload.capacityConfigured) {
      recommendations.push({
        ...recommendation,
        capacityFit: hasKnownDuration ? "not_configured" : "uncertain",
        reasons: [
          ...recommendation.reasons,
          "Set available time to assess capacity for this task.",
        ],
      });
      continue;
    }

    if (!hasKnownDuration) {
      const estimateReason =
        duration === null
          ? "Add a time estimate to check whether this task fits."
          : "This estimate is invalid; update it to check capacity.";
      recommendations.push({
        ...recommendation,
        capacityFit: "uncertain",
        reasons: [...recommendation.reasons, estimateReason],
      });
      continue;
    }

    if (remainingMinutes === null || duration > remainingMinutes) {
      if (recommendation.carriedForward === true) {
        recommendations.push({
          ...recommendation,
          capacityFit: "exceeds_capacity",
          reasons: [
            ...recommendation.reasons,
            "This carried-forward task exceeds remaining estimated capacity; review before adding.",
          ],
        });
        continue;
      }

      excludedForCapacity += 1;
      continue;
    }

    const plannedDurationsKnown =
      workload.unknownDurationCount === 0 &&
      workload.invalidDurationCount === 0;
    recommendations.push({
      ...recommendation,
      capacityFit: plannedDurationsKnown ? "fits" : "uncertain",
      reasons: [
        ...recommendation.reasons,
        plannedDurationsKnown
          ? "Fits within the remaining estimated time."
          : "Other planned tasks lack valid estimates, so capacity fit is uncertain.",
      ],
    });
    remainingMinutes -= duration;
  }

  return { recommendations, excludedForCapacity };
}
