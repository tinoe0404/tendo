export type DueDateCategory =
  "no-date" | "overdue" | "today" | "tomorrow" | "future";

export function getUtcDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getUtcTomorrow(today: string): string {
  const date = new Date(`${today}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return getUtcDateString(date);
}

export function getDueDateCategory(
  dueDate: string | null,
  today: string,
): DueDateCategory {
  if (dueDate === null) {
    return "no-date";
  }

  if (dueDate < today) {
    return "overdue";
  }

  if (dueDate === today) {
    return "today";
  }

  if (dueDate === getUtcTomorrow(today)) {
    return "tomorrow";
  }

  return "future";
}
