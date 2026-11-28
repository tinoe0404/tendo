import { isValidEstimatedDuration } from "./workload";
import { identifyCarryForwardTaskIds } from "./carry-forward";
import { isTaskOverdue } from "@/tasks/dates";

export type RecommendationCandidate = {
  id: string;
  title: string;
  priority: "low" | "medium" | "high";
  dueDate: string | null;
  estimatedDuration: number | null;
  createdAt: Date;
  carriedForward: boolean;
  status: "open" | "in_progress" | "completed" | "cancelled";
};

export type TaskRecommendation = {
  taskId: string;
  title: string;
  priority: RecommendationCandidate["priority"];
  dueDate: string | null;
  estimatedDuration: number | null;
  status: RecommendationCandidate["status"];
  carriedForward: boolean;
  score: number;
  reasons: string[];
};

function getPriorityScore(priority: RecommendationCandidate["priority"]) {
  switch (priority) {
    case "high":
      return 30;
    case "medium":
    case "low":
      return 0;
  }
}

function getDurationScore(estimatedDuration: number | null) {
  if (!isValidEstimatedDuration(estimatedDuration)) {
    return 0;
  }

  if (estimatedDuration <= 30) {
    return 10;
  }

  if (estimatedDuration <= 60) {
    return 5;
  }

  return 0;
}

function getRecommendation(candidate: RecommendationCandidate, today: string) {
  let score = getPriorityScore(candidate.priority);
  const reasons: string[] = [];
  const hasValidDuration = isValidEstimatedDuration(
    candidate.estimatedDuration,
  );

  if (isTaskOverdue(candidate.dueDate, today, candidate.status)) {
    score += 100;
    reasons.push("This task is overdue.");
  } else if (candidate.dueDate === today) {
    score += 70;
    reasons.push("This task is due today.");
  } else if (candidate.dueDate === null) {
    reasons.push("No due date is set.");
  }

  if (candidate.priority === "high") {
    reasons.push("High-priority task.");
  }

  if (candidate.carriedForward) {
    score += 20;
    reasons.push("Carried forward from a previous plan.");
  }

  score += getDurationScore(candidate.estimatedDuration);
  if (candidate.estimatedDuration === null) {
    reasons.push("No time estimate is available.");
  } else if (!hasValidDuration) {
    reasons.push("The saved time estimate is invalid and should be updated.");
  } else if (candidate.estimatedDuration <= 30) {
    reasons.push("A short task that may fit easily into today.");
  } else if (candidate.estimatedDuration <= 60) {
    reasons.push("A moderate-length task to consider for today.");
  } else {
    reasons.push("Consider whether this longer task fits today's schedule.");
  }

  return {
    taskId: candidate.id,
    title: candidate.title,
    priority: candidate.priority,
    dueDate: candidate.dueDate,
    estimatedDuration: hasValidDuration ? candidate.estimatedDuration : null,
    status: candidate.status,
    carriedForward: candidate.carriedForward,
    score,
    reasons,
    dueSort: candidate.dueDate,
    durationSort: candidate.estimatedDuration,
    createdAt: candidate.createdAt.getTime(),
  };
}

function compareNullableNumbers(a: number | null, b: number | null) {
  if (a === null) {
    return b === null ? 0 : 1;
  }

  if (b === null) {
    return -1;
  }

  return a - b;
}

function compareNullableDates(a: string | null, b: string | null) {
  if (a === null) {
    return b === null ? 0 : 1;
  }

  if (b === null) {
    return -1;
  }

  return a < b ? -1 : a > b ? 1 : 0;
}

function getPriorityRank(priority: RecommendationCandidate["priority"]) {
  switch (priority) {
    case "high":
      return 0;
    case "medium":
      return 1;
    case "low":
      return 2;
  }
}

export function recommendTasks(
  candidates: RecommendationCandidate[],
  today: string,
): TaskRecommendation[] {
  const carryForwardTaskIds = identifyCarryForwardTaskIds(candidates);
  const uniqueCandidates = new Map<string, RecommendationCandidate>();

  for (const candidate of candidates) {
    if (candidate.status !== "open" && candidate.status !== "in_progress") {
      continue;
    }

    const existing = uniqueCandidates.get(candidate.id);
    uniqueCandidates.set(
      candidate.id,
      existing
        ? {
            ...existing,
            carriedForward:
              carryForwardTaskIds.has(candidate.id) ||
              existing.carriedForward ||
              candidate.carriedForward,
          }
        : {
            ...candidate,
            carriedForward:
              carryForwardTaskIds.has(candidate.id) || candidate.carriedForward,
          },
    );
  }

  const rankedRecommendations = [...uniqueCandidates.values()]
    .map((candidate) => getRecommendation(candidate, today))
    .sort(
      (a, b) =>
        b.score - a.score ||
        compareNullableDates(a.dueSort, b.dueSort) ||
        getPriorityRank(a.priority) - getPriorityRank(b.priority) ||
        compareNullableNumbers(a.durationSort, b.durationSort) ||
        a.createdAt - b.createdAt ||
        (a.taskId < b.taskId ? -1 : a.taskId > b.taskId ? 1 : 0),
    );

  return rankedRecommendations.map((recommendation) => ({
    taskId: recommendation.taskId,
    title: recommendation.title,
    priority: recommendation.priority,
    dueDate: recommendation.dueDate,
    estimatedDuration: recommendation.estimatedDuration,
    status: recommendation.status,
    carriedForward: recommendation.carriedForward,
    score: recommendation.score,
    reasons: recommendation.reasons,
  }));
}
