export type CarryForwardSignal = {
  id: string;
  status: string;
  carriedForward: boolean;
};

export function identifyCarryForwardTaskIds(
  candidates: readonly CarryForwardSignal[],
): ReadonlySet<string> {
  const taskIds = new Set<string>();

  for (const candidate of candidates) {
    if (
      candidate.carriedForward &&
      (candidate.status === "open" || candidate.status === "in_progress")
    ) {
      taskIds.add(candidate.id);
    }
  }

  return taskIds;
}
