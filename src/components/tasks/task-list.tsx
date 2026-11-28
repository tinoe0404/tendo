"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { TaskCompletionControl } from "./task-completion-control";
import { TaskActions } from "./task-actions";
import type { listActiveTasksForUser } from "@/db/queries/tasks";

type ActiveTask = Awaited<ReturnType<typeof listActiveTasksForUser>>[number];

function formatDueDate(dueDate: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${dueDate}T00:00:00Z`));
}

function TaskRow({
  task,
  onDeleted,
  onChanged,
}: {
  task: ActiveTask;
  onDeleted: (title: string) => void;
  onChanged: (title: string, completed: boolean) => void;
}) {
  return (
    <li>
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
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
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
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
            <TaskCompletionControl
              taskId={task.id}
              title={task.title}
              completed={false}
              onChanged={onChanged}
            />
            <TaskActions task={task} onDeleted={onDeleted} />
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
  const [notice, setNotice] = useState("");

  if (error) {
    return (
      <>
        <Card>
          <EmptyState title="Tasks couldn't be loaded" description={error} />
        </Card>
        <p
          role="status"
          aria-live="polite"
          className="text-success mt-4 text-sm"
        >
          {notice}
        </p>
      </>
    );
  }

  if (tasks.length === 0) {
    return (
      <>
        <Card>
          <EmptyState
            title="No active tasks yet"
            description="Tasks you create will be collected here. Add one to get started."
          />
        </Card>
        <p
          role="status"
          aria-live="polite"
          className="text-success mt-4 text-sm"
        >
          {notice}
        </p>
      </>
    );
  }

  return (
    <>
      <ul className="space-y-3" aria-label="Active tasks">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            onDeleted={(title) => setNotice(`Task deleted: ${title}.`)}
            onChanged={(title, completed) =>
              setNotice(
                completed
                  ? `Task completed: ${title}.`
                  : `Task reopened: ${title}.`,
              )
            }
          />
        ))}
      </ul>
      <p role="status" aria-live="polite" className="text-success mt-4 text-sm">
        {notice}
      </p>
    </>
  );
}
