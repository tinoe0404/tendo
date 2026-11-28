export type DueDateCategory =
  "no-date" | "past" | "overdue" | "today" | "tomorrow" | "future";

export type TaskOverdueStatus =
  "open" | "in_progress" | "completed" | "cancelled" | "deleted";

export function getUtcDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatLocalDateString(dateString: string): string {
  const [year, month, day] = dateString.split("-").map(Number);

  return new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(
    new Date(year, month - 1, day, 12),
  );
}

export function getUtcTomorrow(today: string): string {
  const date = new Date(`${today}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return getUtcDateString(date);
}

export function isTaskOverdue(
  dueDate: string | null,
  today: string,
  status: TaskOverdueStatus = "open",
): boolean {
  return (
    dueDate !== null &&
    dueDate < today &&
    status !== "completed" &&
    status !== "cancelled" &&
    status !== "deleted"
  );
}

export function getDueDateCategory(
  dueDate: string | null,
  today: string,
  status: TaskOverdueStatus = "open",
): DueDateCategory {
  if (dueDate === null) {
    return "no-date";
  }

  if (dueDate < today) {
    return isTaskOverdue(dueDate, today, status) ? "overdue" : "past";
  }

  if (dueDate === today) {
    return "today";
  }

  if (dueDate === getUtcTomorrow(today)) {
    return "tomorrow";
  }

  return "future";
}
