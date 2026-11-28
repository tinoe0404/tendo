import { Badge } from "@/components/ui/badge";
import { getDueDateCategory, type TaskOverdueStatus } from "@/tasks/dates";

function formatDueDate(dueDate: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${dueDate}T00:00:00Z`));
}

export function DueDateBadge({
  dueDate,
  todayDate,
  status = "open",
}: {
  dueDate: string | null;
  todayDate?: string;
  status?: TaskOverdueStatus;
}) {
  if (dueDate === null) {
    return <Badge variant="outline">No due date</Badge>;
  }

  if (!todayDate) {
    return <Badge variant="outline">Due {formatDueDate(dueDate)}</Badge>;
  }

  const category = getDueDateCategory(dueDate, todayDate, status);
  const text =
    category === "overdue"
      ? `Overdue · ${formatDueDate(dueDate)}`
      : category === "today"
        ? "Due today"
        : category === "tomorrow"
          ? "Due tomorrow"
          : `Due ${formatDueDate(dueDate)}`;
  const variant =
    category === "overdue"
      ? "destructive"
      : category === "today" || category === "tomorrow"
        ? "warning"
        : "outline";

  return <Badge variant={variant}>{text}</Badge>;
}
