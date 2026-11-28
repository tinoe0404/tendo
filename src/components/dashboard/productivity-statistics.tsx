import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardStatistics } from "@/planning/dashboard-statistics";

type Statistics = DashboardStatistics & { timeZone: string };

function formatDate(date: string): string {
  return new Date(`${date}T12:00:00.000Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function ProgressBar({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{label}</p>
        <span className="text-muted-foreground text-sm">{value}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={detail}
        className="bg-muted h-2 w-full overflow-hidden rounded-full"
      >
        <div
          aria-hidden="true"
          className="bg-primary h-full rounded-full"
          style={{ width: `${value}%` }}
        />
      </div>
      <p className="text-muted-foreground text-xs">{detail}</p>
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-muted-foreground text-sm font-medium">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        <p className="text-2xl leading-none font-semibold tracking-tight">
          {value}
        </p>
        <p className="text-muted-foreground text-xs leading-5">{detail}</p>
      </CardContent>
    </Card>
  );
}

function CompletionChart({ statistics }: { statistics: Statistics }) {
  const maxCompleted = Math.max(
    0,
    ...statistics.weekly.days.map((day) => day.completed),
  );
  const chartDescription = statistics.weekly.days
    .map(
      (day) =>
        `${day.dayLabel} ${formatDate(day.date)}: ${day.completed} completed`,
    )
    .join(". ");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-medium">Daily completion trend</h3>
          <p className="text-muted-foreground mt-1 text-xs">
            Completed tasks for the last seven local days
          </p>
        </div>
        <span className="text-muted-foreground text-xs">
          {formatDate(statistics.weekly.startDate)} -{" "}
          {formatDate(statistics.weekly.endDate)}
        </span>
      </div>

      <div
        role="img"
        aria-label={chartDescription}
        className="grid grid-cols-7 gap-2"
      >
        {statistics.weekly.days.map((day) => {
          const height =
            maxCompleted === 0
              ? 0
              : Math.round((day.completed / maxCompleted) * 100);

          return (
            <div
              key={day.date}
              aria-hidden="true"
              className="flex min-w-0 flex-col items-center gap-2"
            >
              <span className="text-muted-foreground text-[11px]">
                {day.completed}
              </span>
              <div className="bg-muted flex h-24 w-full items-end overflow-hidden rounded-md">
                <div
                  className="bg-primary w-full rounded-md"
                  style={{ height: `${height}%` }}
                />
              </div>
              <span className="text-muted-foreground text-center text-[11px] leading-tight">
                {day.dayLabel}
                <br />
                {formatDate(day.date)}
              </span>
            </div>
          );
        })}
      </div>
      {maxCompleted === 0 && (
        <p className="text-muted-foreground text-sm">
          No task completions were recorded during this period.
        </p>
      )}
    </div>
  );
}

export function ProductivityStatistics({
  statistics,
}: {
  statistics: Statistics | null;
}) {
  if (!statistics) {
    return (
      <section aria-labelledby="productivity-title" className="space-y-4">
        <h2 id="productivity-title" className="text-lg font-semibold">
          Productivity
        </h2>
        <Card>
          <CardContent className="p-5">
            <p role="status" className="text-muted-foreground text-sm">
              Productivity statistics are unavailable right now. Please try
              again later.
            </p>
          </CardContent>
        </Card>
      </section>
    );
  }

  const { today, weekly, comparison } = statistics;
  const difference = comparison.completedDifference;

  return (
    <section aria-labelledby="productivity-title" className="space-y-5">
      <div className="space-y-1">
        <h2 id="productivity-title" className="text-lg font-semibold">
          Productivity
        </h2>
        <p className="text-muted-foreground text-sm">
          Daily and weekly task progress, using {statistics.timeZone}.
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-medium">Today</h3>
          <span className="text-muted-foreground text-xs">
            {formatDate(statistics.timeZoneDate)} local date
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricCard
            label="Planned today"
            value={today.planned}
            detail={
              today.planned === 0
                ? "No tasks planned for this local date."
                : "Tasks in today's daily plan."
            }
          />
          <MetricCard
            label="Completed today"
            value={today.completed}
            detail={`${today.completedPlanned} from today's plan.`}
          />
          <MetricCard
            label="Remaining today"
            value={today.remaining}
            detail="Planned tasks not yet completed today."
          />
          <Card className="min-w-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-sm font-medium">
                Daily completion
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl leading-none font-semibold tracking-tight">
                {today.completionPercentage}%
              </p>
              <p className="text-muted-foreground mt-1 text-xs leading-5">
                {today.planned === 0
                  ? "No tasks planned."
                  : `${today.completedPlanned} of ${today.planned} planned tasks`}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(18rem,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Last seven days</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <MetricCard
                label="Completed"
                value={weekly.completed}
                detail="Tasks completed in this period."
              />
              <MetricCard
                label="Planned"
                value={weekly.planned}
                detail="Tasks in saved daily plans."
              />
              <MetricCard
                label="Daily average"
                value={weekly.averageCompletedPerDay}
                detail="Completed tasks per day."
              />
              <MetricCard
                label="Most productive"
                value={
                  weekly.mostProductiveDay
                    ? `${weekly.mostProductiveDay.dayLabel} ${formatDate(weekly.mostProductiveDay.date)}`
                    : "—"
                }
                detail={
                  weekly.mostProductiveDay
                    ? `${weekly.mostProductiveDay.completed} completed`
                    : "No tasks completed yet."
                }
              />
            </div>
            <ProgressBar
              label="Weekly completion rate"
              value={weekly.completionPercentage}
              detail={
                weekly.planned === 0
                  ? "No planned tasks in this period to calculate a rate."
                  : `${weekly.completedPlanned} of ${weekly.planned} planned tasks completed`
              }
            />
            <CompletionChart statistics={statistics} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Weekly comparison</CardTitle>
            <p className="text-muted-foreground text-xs">
              Compared with the previous seven local days
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-2xl leading-none font-semibold tracking-tight">
                {difference === null
                  ? "—"
                  : `${difference > 0 ? "+" : ""}${difference}`}
              </p>
              <p className="text-muted-foreground mt-2 text-sm">
                {difference === null
                  ? "Not enough previous-week activity to compare yet."
                  : "change in completed tasks"}
              </p>
            </div>
            <p className="text-muted-foreground text-xs">
              {formatDate(comparison.previousStartDate)} -{" "}
              {formatDate(comparison.previousEndDate)}:{" "}
              {comparison.previousCompleted === null
                ? "No comparison data"
                : `${comparison.previousCompleted} completed`}
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
