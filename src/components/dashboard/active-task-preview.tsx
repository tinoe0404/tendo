"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { TaskCompletionControl } from "@/components/tasks/task-completion-control";
import type { listActiveTasksForUser } from "@/db/queries/tasks";

type ActiveTask = Awaited<ReturnType<typeof listActiveTasksForUser>>[number];

export function ActiveTaskPreview({ tasks }: { tasks: ActiveTask[] | null }) {
  const [notice, setNotice] = useState("");

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div className="space-y-1">
          <CardTitle className="text-base font-semibold">
            Active tasks
          </CardTitle>
          <p className="text-muted-foreground text-sm">
            Your current work, newest first
          </p>
        </div>
        <Link
          href="/tasks"
          className="text-primary focus-visible:ring-ring inline-flex min-h-10 items-center gap-1 rounded-md text-sm font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          View tasks
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </CardHeader>
      <CardContent className="pb-4">
        {tasks === null ? (
          <EmptyState
            title="Tasks couldn't be loaded"
            description="Please try again in a moment."
          />
        ) : tasks.length === 0 ? (
          <EmptyState
            title="No active tasks"
            description="Create a task or reopen one from your completed history."
          />
        ) : (
          <ul
            className="divide-border divide-y"
            aria-label="Active task preview"
          >
            {tasks.map((task) => (
              <li
                key={task.id}
                className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-2">
                  <p className="font-medium break-words">{task.title}</p>
                  <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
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
                    {task.estimatedDuration !== null && (
                      <span>{task.estimatedDuration} min</span>
                    )}
                  </div>
                </div>
                <TaskCompletionControl
                  taskId={task.id}
                  title={task.title}
                  completed={false}
                  onChanged={(title, completed) =>
                    setNotice(
                      completed
                        ? `Task completed: ${title}.`
                        : `Task reopened: ${title}.`,
                    )
                  }
                />
              </li>
            ))}
          </ul>
        )}
        <p
          role="status"
          aria-live="polite"
          className="text-success mt-4 text-sm"
        >
          {notice}
        </p>
      </CardContent>
    </Card>
  );
}
