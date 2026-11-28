"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { TaskCompletionControl } from "./task-completion-control";
import type { listCompletedTasksForUser } from "@/db/queries/tasks";

type CompletedTask = Awaited<
  ReturnType<typeof listCompletedTasksForUser>
>[number];

function formatCompletedAt(completedAt: Date | null) {
  if (!completedAt) {
    return "Completion time unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(completedAt);
}

function CompletedTaskRow({
  task,
  onChanged,
}: {
  task: CompletedTask;
  onChanged: (title: string, completed: boolean) => void;
}) {
  return (
    <li>
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
          <div className="min-w-0 space-y-1">
            <h2 className="text-muted-foreground font-medium break-words line-through">
              {task.title}
            </h2>
            {task.description && (
              <p className="text-muted-foreground text-sm leading-6 whitespace-pre-wrap">
                {task.description}
              </p>
            )}
            <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs">
              <span>Completed {formatCompletedAt(task.completedAt)}</span>
              {task.dueDate && <span>Due {task.dueDate}</span>}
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
            <Badge variant="success">Completed</Badge>
            <TaskCompletionControl
              taskId={task.id}
              title={task.title}
              completed
              onChanged={onChanged}
            />
          </div>
        </CardContent>
      </Card>
    </li>
  );
}

export function CompletedTaskList({
  tasks,
  error,
}: {
  tasks: CompletedTask[];
  error?: string;
}) {
  const [notice, setNotice] = useState("");

  if (error) {
    return (
      <>
        <Card>
          <EmptyState
            title="Completed tasks couldn't be loaded"
            description={error}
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

  if (tasks.length === 0) {
    return (
      <>
        <Card>
          <EmptyState
            title="No completed tasks yet"
            description="Tasks you finish will be kept here. Reopen one whenever it needs more work."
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
      <ul className="space-y-3" aria-label="Completed tasks">
        {tasks.map((task) => (
          <CompletedTaskRow
            key={task.id}
            task={task}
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
