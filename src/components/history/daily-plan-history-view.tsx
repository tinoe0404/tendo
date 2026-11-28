import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { calculateDailyReviewStatistics } from "@/planning/daily-review";
import type { getDailyPlanHistoryForUser } from "@/db/queries/daily-plans";

type HistoricalPlan = NonNullable<
  Awaited<ReturnType<typeof getDailyPlanHistoryForUser>>
>;

function formatPlanDate(planDate: string) {
  const date = new Date(`${planDate}T12:00:00.000Z`);

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(date);
}

function formatTimestamp(timestamp: Date) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(timestamp);
}

export function DailyPlanHistoryView({
  plan,
}: {
  plan: HistoricalPlan | null;
}) {
  if (!plan) {
    return (
      <Card>
        <EmptyState
          title="No plan recorded for this date"
          description="Choose another date or select one of your previous plans."
        />
      </Card>
    );
  }

  const statistics = calculateDailyReviewStatistics(
    plan.planDate,
    plan.availableMinutes,
    plan.tasks,
  );

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          Read-only historical record
        </p>
        <h2 className="text-xl font-semibold tracking-tight">
          {formatPlanDate(plan.planDate)}
        </h2>
        <p className="text-muted-foreground text-sm">
          This view uses the task details and completion state recorded for this
          plan. Browsing it does not change the plan or its tasks.
        </p>
      </header>

      <section
        aria-label="Daily plan completion summary"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Card>
          <CardContent className="p-4">
            <p className="text-muted-foreground text-xs">Available time</p>
            <p className="mt-1 text-lg font-semibold">
              {plan.availableMinutes} min
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-muted-foreground text-xs">Completed</p>
            <p className="mt-1 text-lg font-semibold">
              {statistics.completedTaskCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-muted-foreground text-xs">Unfinished</p>
            <p className="mt-1 text-lg font-semibold">
              {statistics.unfinishedTaskCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-muted-foreground text-xs">Completion</p>
            <p className="mt-1 text-lg font-semibold">
              {statistics.completionPercentage}%
            </p>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Plan details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            Plan confirmation:{" "}
            <strong>
              {plan.confirmedAt
                ? `Confirmed ${formatTimestamp(plan.confirmedAt)}`
                : "Not confirmed"}
            </strong>
          </p>
          <p>
            {statistics.totalTaskCount} task
            {statistics.totalTaskCount === 1 ? "" : "s"} counted in the
            completion summary
            {statistics.carriedForwardTaskCount > 0
              ? `; ${statistics.carriedForwardTaskCount} carried forward`
              : ""}
            .
          </p>
        </CardContent>
      </Card>

      {plan.tasks.length === 0 ? (
        <Card>
          <EmptyState
            title="This plan had no recorded tasks"
            description="Its available time and confirmation state are still shown above."
          />
        </Card>
      ) : (
        <ol className="space-y-3" aria-label="Tasks in historical plan">
          {plan.tasks.map((task) => (
            <li key={task.taskId}>
              <Card>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-muted-foreground text-xs font-medium">
                        {task.position + 1}.
                      </span>
                      <h3 className="font-medium break-words">{task.title}</h3>
                    </div>
                    {task.description && (
                      <p className="text-muted-foreground text-sm leading-6 whitespace-pre-wrap">
                        {task.description}
                      </p>
                    )}
                    <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      {task.dueDate && (
                        <span>Original due date {task.dueDate}</span>
                      )}
                      {task.estimatedDuration !== null && (
                        <span>{task.estimatedDuration} min estimate</span>
                      )}
                      {task.completedAt && (
                        <span>
                          Completed {formatTimestamp(task.completedAt)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Badge
                      variant={
                        task.priority === "high"
                          ? "destructive"
                          : task.priority === "medium"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {task.priority} priority
                    </Badge>
                    {task.planStatus === "completed" ? (
                      <Badge variant="success">Completed</Badge>
                    ) : task.planStatus === "skipped" ? (
                      <Badge variant="outline">Removed from plan</Badge>
                    ) : (
                      <Badge variant="warning">Unfinished</Badge>
                    )}
                    {task.carriedForward && (
                      <Badge variant="warning">Carried forward</Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
