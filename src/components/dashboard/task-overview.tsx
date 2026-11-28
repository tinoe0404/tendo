import { CircleCheck, ListTodo, Layers3, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { getTaskCountsForUser } from "@/db/queries/tasks";

type TaskCounts = Awaited<ReturnType<typeof getTaskCountsForUser>>;

const overviewItems: {
  key: keyof TaskCounts;
  label: string;
  detail: string;
  icon: LucideIcon;
}[] = [
  {
    key: "active",
    label: "Active",
    detail: "Tasks that still need attention.",
    icon: ListTodo,
  },
  {
    key: "completed",
    label: "Completed",
    detail: "Finished tasks kept in your history.",
    icon: CircleCheck,
  },
  {
    key: "total",
    label: "Total tracked",
    detail: "Active and completed tasks.",
    icon: Layers3,
  },
];

export function TaskOverview({ counts }: { counts: TaskCounts | null }) {
  const percentage =
    counts && counts.total > 0
      ? Math.round((counts.completed / counts.total) * 100)
      : 0;

  return (
    <section aria-labelledby="task-overview-title" className="space-y-4">
      <div className="space-y-1">
        <h2
          id="task-overview-title"
          className="text-lg font-semibold tracking-tight"
        >
          Task overview
        </h2>
        <p className="text-muted-foreground text-sm">
          Overall task counts; daily planning stats will be available later.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {overviewItems.map(({ key, label, detail, icon: Icon }) => {
          const value = counts?.[key];

          return (
            <Card key={key} className="min-w-0">
              <CardHeader className="flex-row items-center justify-between gap-3">
                <CardTitle className="text-muted-foreground text-sm font-medium">
                  {label}
                </CardTitle>
                <Icon
                  aria-hidden="true"
                  className="text-muted-foreground size-4 shrink-0"
                />
              </CardHeader>
              <CardContent className="space-y-2 pb-4">
                <p
                  aria-label={
                    value === undefined ? `${label} count unavailable` : label
                  }
                  className="text-3xl leading-none font-semibold tracking-tight"
                >
                  {value ?? "—"}
                </p>
                <p className="text-muted-foreground text-xs leading-5">
                  {value === undefined
                    ? "Count unavailable right now."
                    : detail}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardContent className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">Overall completion</h3>
            <span className="text-muted-foreground text-xs">
              {counts ? `${percentage}%` : "Unavailable"}
            </span>
          </div>
          <div
            role={counts ? "progressbar" : undefined}
            aria-label={counts ? "Overall task completion" : undefined}
            aria-valuemin={counts ? 0 : undefined}
            aria-valuemax={counts ? 100 : undefined}
            aria-valuenow={counts ? percentage : undefined}
            aria-valuetext={
              counts
                ? counts.total === 0
                  ? "No active or completed tasks yet"
                  : `${counts.completed} of ${counts.total} tasks completed`
                : undefined
            }
            className="bg-muted h-2 w-full overflow-hidden rounded-full"
          >
            <div
              aria-hidden="true"
              className="bg-primary h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none"
              style={{ width: `${percentage}%` }}
            />
          </div>
          <p className="text-muted-foreground text-xs leading-5">
            {counts
              ? counts.total === 0
                ? "Create a task to start tracking completion."
                : `${counts.completed} of ${counts.total} active or completed tasks completed.`
              : "Task progress is unavailable right now."}
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
