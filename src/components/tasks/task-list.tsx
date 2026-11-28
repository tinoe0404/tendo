"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { TaskInboxFilters } from "@/schemas/task";
import {
  getDueDateCategory,
  getLocalDateString,
  isTaskOverdue,
  type DueDateCategory,
} from "@/tasks/dates";
import { DueDateBadge } from "./due-date-badge";
import { TaskCompletionControl } from "./task-completion-control";
import { TaskActions } from "./task-actions";
import type { listActiveTasksForUser } from "@/db/queries/tasks";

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

function TaskRow({
  task,
  todayDate,
  onDeleted,
  onChanged,
}: {
  task: ActiveTask;
  todayDate?: string;
  onDeleted: (title: string) => void;
  onChanged: (title: string, completed: boolean) => void;
}) {
  return (
    <li>
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:p-5">
          <div className="min-w-0 space-y-1">
            <h3 className="font-medium break-words">{task.title}</h3>
            {task.description && (
              <p className="text-muted-foreground text-sm leading-6 whitespace-pre-wrap">
                {task.description}
              </p>
            )}
            <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs">
              <DueDateBadge
                dueDate={task.dueDate}
                todayDate={todayDate}
                status={task.status}
              />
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
            <TaskActions
              task={task}
              todayDate={todayDate}
              onDeleted={onDeleted}
            />
          </div>
          {todayDate &&
            task.dueDate &&
            isTaskOverdue(task.dueDate, todayDate, task.status) && (
              <p className="text-muted-foreground text-xs sm:basis-full">
                Leave the date unchanged to keep this task overdue, or choose
                Reschedule.
              </p>
            )}
        </CardContent>
      </Card>
    </li>
  );
}

export function TaskList({
  tasks,
  error,
  filters,
  appliedLocalDate,
}: {
  tasks: ActiveTask[];
  error?: string;
  filters: TaskInboxFilters;
  appliedLocalDate?: string;
}) {
  const [notice, setNotice] = useState("");
  const [localDate, setLocalDate] = useState<string>();
  const dateFilterPending =
    filters.due !== "all" && localDate !== appliedLocalDate;
  const hasFilters =
    Boolean(filters.q) || filters.priority !== "all" || filters.due !== "all";
  const groupedByDueDate = filters.sort === "due-date" && filters.due === "all";

  useEffect(() => {
    const updateLocalDate = () => setLocalDate(getLocalDateString());
    updateLocalDate();
    const timer = window.setInterval(updateLocalDate, 60_000);
    window.addEventListener("focus", updateLocalDate);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", updateLocalDate);
    };
  }, []);

  function renderTaskRows(taskRows: ActiveTask[]) {
    return taskRows.map((task) => (
      <TaskRow
        key={task.id}
        task={task}
        todayDate={localDate}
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

  if (dateFilterPending) {
    return (
      <Card>
        <EmptyState
          title="Updating due-date filter"
          description="Applying today's date in your local time zone."
        />
      </Card>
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
      {groupedByDueDate && localDate ? (
        <div className="space-y-6">
          {dueDateGroups.map((group) => {
            const groupTasks = tasks.filter((task) => {
              const category = getDueDateCategory(
                task.dueDate,
                localDate,
                task.status,
              );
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
