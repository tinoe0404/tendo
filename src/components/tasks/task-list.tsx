import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { listActiveTasksForUser } from "@/db/queries/tasks";

type ActiveTask = Awaited<ReturnType<typeof listActiveTasksForUser>>[number];

function formatDueDate(dueDate: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${dueDate}T00:00:00Z`));
}

function TaskRow({ task }: { task: ActiveTask }) {
  return (
    <li>
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
          <div className="min-w-0 space-y-1">
            <h2 className="font-medium break-words">{task.title}</h2>
            {task.description && (
              <p className="text-muted-foreground text-sm leading-6 whitespace-pre-wrap">
                {task.description}
              </p>
            )}
            <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs">
              {task.dueDate && <span>Due {formatDueDate(task.dueDate)}</span>}
              {task.estimatedDuration !== null && (
                <span>{task.estimatedDuration} min</span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Badge
              variant={
                task.priority === "high"
                  ? "destructive"
                  : task.priority === "medium"
                    ? "warning"
                    : "secondary"
              }
            >
              {task.priority}
            </Badge>
            <Badge variant="outline">
              {task.status === "in_progress" ? "In progress" : "Open"}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </li>
  );
}

export function TaskList({
  tasks,
  error,
}: {
  tasks: ActiveTask[];
  error?: string;
}) {
  if (error) {
    return (
      <Card>
        <EmptyState title="Tasks couldn't be loaded" description={error} />
      </Card>
    );
  }

  if (tasks.length === 0) {
    return (
      <Card>
        <EmptyState
          title="No active tasks yet"
          description="Tasks you create will be collected here. Add one to get started."
        />
      </Card>
    );
  }

  return (
    <ul className="space-y-3" aria-label="Active tasks">
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} />
      ))}
    </ul>
  );
}
