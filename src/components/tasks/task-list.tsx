"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { TaskInboxFilters } from "@/schemas/task";
import { TaskCompletionControl } from "./task-completion-control";
import { TaskActions } from "./task-actions";
import type { listActiveTasksForUser } from "@/db/queries/tasks";
import { getDueDateCategory, type DueDateCategory } from "@/tasks/dates";

type ActiveTask = Awaited<ReturnType<typeof listActiveTasksForUser>>[number];

const dueDateGroups: {
  key: DueDateCategory | "upcoming";
  label: string;
}[] = [
  { key: "overdue", label: "Overdue" },
  { key: "today", label: "Today" },
  { key: "upcoming", label: "Upcoming" },
  { key: "no-date", label: "No due date" },
];

function formatDueDate(dueDate: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${dueDate}T00:00:00Z`));
}

function DueDateBadge({
  dueDate,
  todayDate,
}: {
  dueDate: string | null;
  todayDate: string;
}) {
  if (dueDate === null) {
    return <Badge variant="outline">No due date</Badge>;
  }

  const category = getDueDateCategory(dueDate, todayDate);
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

function TaskRow({
  task,
  todayDate,
  onDeleted,
  onChanged,
}: {
  task: ActiveTask;
  todayDate: string;
  onDeleted: (title: string) => void;
  onChanged: (title: string, completed: boolean) => void;
}) {
  return (
    <li>
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
          <div className="min-w-0 space-y-1">
            <h3 className="font-medium break-words">{task.title}</h3>
            {task.description && (
              <p className="text-muted-foreground text-sm leading-6 whitespace-pre-wrap">
                {task.description}
              </p>
            )}
            <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs">
              <DueDateBadge dueDate={task.dueDate} todayDate={todayDate} />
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
  filters,
  todayDate,
}: {
  tasks: ActiveTask[];
  error?: string;
  filters: TaskInboxFilters;
  todayDate: string;
}) {
  const [notice, setNotice] = useState("");
  const hasFilters =
    Boolean(filters.q) || filters.priority !== "all" || filters.due !== "all";
  const groupedByDueDate = filters.sort === "due-date" && filters.due === "all";

  function renderTaskRows(taskRows: ActiveTask[]) {
    return taskRows.map((task) => (
      <TaskRow
        key={task.id}
        task={task}
        todayDate={todayDate}
        onDeleted={(title) => setNotice(`Task deleted: ${title}.`)}
        onChanged={(title, completed) =>
          setNotice(
            completed
              ? `Task completed: ${title}.`
              : `Task reopened: ${title}.`,
          )
        }
      />
    ));
  }

  if (error) {
    return (
      <>
        <Card>
          <EmptyState
            title="Task results are unavailable"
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
            title={
              hasFilters
                ? "No tasks match those options"
                : "No active tasks yet"
            }
            description={
              hasFilters
                ? "Try changing the search or filters above."
                : "Tasks you create will be collected here. Add one to get started."
            }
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
      {groupedByDueDate ? (
        <div className="space-y-6">
          {dueDateGroups.map((group) => {
            const groupTasks = tasks.filter((task) => {
              const category = getDueDateCategory(task.dueDate, todayDate);
              return group.key === "upcoming"
                ? category === "tomorrow" || category === "future"
                : category === group.key;
            });

            if (groupTasks.length === 0) {
              return null;
            }

            return (
              <section
                key={group.key}
                aria-labelledby={`task-group-${group.key}`}
                className="space-y-3"
              >
                <h2
                  id={`task-group-${group.key}`}
                  className="text-sm font-semibold"
                >
                  {group.label}
                </h2>
                <ul className="space-y-3" aria-label={`${group.label} tasks`}>
                  {renderTaskRows(groupTasks)}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <ul className="space-y-3" aria-label="Active tasks">
          {renderTaskRows(tasks)}
        </ul>
      )}
      <p role="status" aria-live="polite" className="text-success mt-4 text-sm">
        {notice}
      </p>
    </>
  );
}
