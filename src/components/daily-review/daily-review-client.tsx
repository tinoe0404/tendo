"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  CalendarDays,
  CheckCheck,
  Clock3,
  Forward,
  ListChecks,
} from "lucide-react";
import {
  carryForwardReviewTaskAction,
  getDailyReviewAction,
} from "@/app/actions/daily-review";
import { removeTodayPlanTaskAction } from "@/app/actions/daily-plans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DueDateBadge } from "@/components/tasks/due-date-badge";
import { TaskRescheduleDialog } from "@/components/tasks/task-reschedule-dialog";
import {
  formatLocalDateString,
  getLocalDateString,
  getUtcTomorrow,
} from "@/tasks/dates";

type ReviewResult = Extract<
  Awaited<ReturnType<typeof getDailyReviewAction>>,
  { ok: true }
>;
type Review = NonNullable<ReviewResult["review"]>;
type ReviewTask = Review["tasks"][number];

function formatCompletionTime(completedAt: Date | null, planDate: string) {
  if (!completedAt || getLocalDateString(completedAt) !== planDate) {
    return "Completion time unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    timeStyle: "short",
  }).format(completedAt);
}

function ReviewTaskCard({
  task,
  planDate,
  todayDate,
  onChanged,
  onNotice,
}: {
  task: ReviewTask;
  planDate: string;
  todayDate: string;
  onChanged: () => void;
  onNotice: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [carriedForward, setCarriedForward] = useState(false);
  const completed = task.planStatus === "completed";
  const active = task.status === "open" || task.status === "in_progress";

  function handleCarryForward() {
    setError(undefined);
    const targetDate = getUtcTomorrow(getLocalDateString());

    startTransition(async () => {
      try {
        const result = await carryForwardReviewTaskAction({
          sourceDate: planDate,
          targetDate,
          planTaskId: task.planTaskId,
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }

        setCarriedForward(true);
        onNotice(`${task.title} added to the ${targetDate} plan.`);
      } catch {
        setError("This task couldn't be carried forward. Please try again.");
      }
    });
  }

  function handleRemoveFromPlan() {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await removeTodayPlanTaskAction({
          planDate,
          planTaskId: task.planTaskId,
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }

        setRemoveDialogOpen(false);
        onNotice(`${task.title} was left unscheduled in My Tasks.`);
        onChanged();
      } catch {
        setError("This task couldn't be removed from the selected plan.");
      }
    });
  }

  if (completed) {
    return (
      <li>
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
            <div className="min-w-0 space-y-2">
              <h3 className="font-medium break-words">{task.title}</h3>
              <div className="text-muted-foreground flex flex-wrap gap-2 text-xs">
                <Badge variant="success">Completed</Badge>
                <span>
                  Completed {formatCompletionTime(task.completedAt, planDate)}
                </span>
                {task.estimatedDuration !== null && (
                  <span>{task.estimatedDuration} min</span>
                )}
              </div>
            </div>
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
          </CardContent>
        </Card>
      </li>
    );
  }

  return (
    <li>
      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-2">
              <h3 className="font-medium break-words">{task.title}</h3>
              <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
                <DueDateBadge
                  dueDate={task.dueDate}
                  todayDate={planDate}
                  status="open"
                />
                {task.estimatedDuration !== null ? (
                  <span>{task.estimatedDuration} min</span>
                ) : (
                  <span>No time estimate</span>
                )}
                {task.carriedForward && (
                  <Badge variant="warning">Carried forward</Badge>
                )}
              </div>
              {!active && (
                <p className="text-muted-foreground text-xs">
                  This task is no longer active. Its recorded plan status is
                  unfinished.
                </p>
              )}
            </div>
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
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              className="min-h-11"
              disabled={pending || !active || carriedForward}
              onClick={handleCarryForward}
            >
              <Forward aria-hidden="true" />
              {carriedForward
                ? "Added to tomorrow's plan"
                : "Carry forward to tomorrow"}
            </Button>
            {active && (
              <TaskRescheduleDialog
                task={{
                  id: task.taskId,
                  title: task.title,
                  dueDate: task.dueDate,
                  status: task.status,
                }}
                todayDate={todayDate}
                allowNonOverdue
                onSaved={() => {
                  onNotice(`Due date updated for ${task.title}.`);
                  onChanged();
                }}
              />
            )}
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={() =>
                onNotice(
                  `${task.title} remains in the ${formatLocalDateString(planDate)} plan.`,
                )
              }
            >
              Keep in plan
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={() => setRemoveDialogOpen(true)}
            >
              Leave unscheduled
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </CardContent>
      </Card>
      <ConfirmationDialog
        open={removeDialogOpen}
        onOpenChange={setRemoveDialogOpen}
        title="Leave this task unscheduled?"
        description={`Remove ${task.title} from the ${formatLocalDateString(planDate)} plan? The task and its other plan history will remain in My Tasks. This updates the selected day's review totals.`}
        confirmLabel="Leave unscheduled"
        pending={pending}
        pendingLabel="Updating plan..."
        error={error}
        closeOnConfirm={false}
        onConfirm={handleRemoveFromPlan}
      />
    </li>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4 sm:p-5">
        <span className="bg-secondary text-secondary-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-muted-foreground text-xs">{label}</p>
          <p className="text-lg font-semibold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function DailyReviewClient() {
  const [todayDate, setTodayDate] = useState("");
  const [planDate, setPlanDate] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [statistics, setStatistics] = useState<
    ReviewResult["statistics"] | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState("");
  const requestId = useRef(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const initializeDates = () => {
      const localDate = getLocalDateString();
      setTodayDate(localDate);
      setPlanDate((current) => current || localDate);
    };
    const initialTimer = window.setTimeout(initializeDates, 0);
    const updateToday = () => setTodayDate(getLocalDateString());
    const timer = window.setInterval(updateToday, 60_000);
    window.addEventListener("focus", updateToday);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
      window.removeEventListener("focus", updateToday);
    };
  }, []);

  useEffect(() => {
    if (!planDate) {
      return;
    }

    const currentRequestId = ++requestId.current;
    let cancelled = false;

    getDailyReviewAction(planDate)
      .then((result) => {
        if (cancelled || requestId.current !== currentRequestId) {
          return;
        }

        if (!result.ok) {
          setReview(null);
          setStatistics(null);
          setError(result.error);
          return;
        }

        setReview(result.review);
        setStatistics(result.statistics);
      })
      .catch(() => {
        if (!cancelled) {
          setReview(null);
          setStatistics(null);
          setError("This daily review couldn't be loaded. Please try again.");
        }
      })
      .finally(() => {
        if (!cancelled && requestId.current === currentRequestId) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [planDate, reloadKey]);

  function reloadReview() {
    setLoading(true);
    setError(undefined);
    setReloadKey((current) => current + 1);
  }

  const completedTasks =
    review?.tasks.filter((task) => task.planStatus === "completed") ?? [];
  const unfinishedTasks =
    review?.tasks.filter((task) => task.planStatus === "planned") ?? [];

  return (
    <section className="mx-auto max-w-5xl space-y-8">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="text-title font-semibold tracking-tight">
            Daily Review
          </h1>
          <p className="text-muted-foreground text-sm leading-6">
            Review what was recorded for a day and decide what happens next.
          </p>
        </div>
        <div className="w-full space-y-2 sm:max-w-56">
          <label htmlFor="daily-review-date" className="text-sm font-medium">
            Review date
          </label>
          <Input
            id="daily-review-date"
            type="date"
            value={planDate}
            max={todayDate || undefined}
            required
            disabled={!todayDate}
            onChange={(event) => {
              const nextDate = event.target.value;

              if (nextDate) {
                setNotice("");
                setLoading(true);
                setError(undefined);
                setPlanDate(nextDate);
              }
            }}
          />
        </div>
      </header>

      {loading ? (
        <div aria-busy="true" className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <Card key={item}>
                <CardContent className="space-y-3 p-5">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-6 w-16" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardContent className="space-y-3 p-5">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-16 w-full" />
            </CardContent>
          </Card>
        </div>
      ) : error ? (
        <Card>
          <EmptyState
            title="Daily review unavailable"
            description={error}
            icon={<CalendarDays />}
            action={
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={reloadReview}
              >
                Try again
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {statistics && (
            <>
              <section
                aria-label="Daily review statistics"
                className="space-y-4"
              >
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <StatCard
                    label="Tasks planned"
                    value={String(statistics.totalTaskCount)}
                    icon={<ListChecks aria-hidden="true" className="size-5" />}
                  />
                  <StatCard
                    label="Completed"
                    value={String(statistics.completedTaskCount)}
                    icon={<CheckCheck aria-hidden="true" className="size-5" />}
                  />
                  <StatCard
                    label="Unfinished"
                    value={String(statistics.unfinishedTaskCount)}
                    icon={<Clock3 aria-hidden="true" className="size-5" />}
                  />
                  <StatCard
                    label="Completion rate"
                    value={`${statistics.completionPercentage}%`}
                    icon={
                      <CalendarDays aria-hidden="true" className="size-5" />
                    }
                  />
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Workload and activity
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-3 text-sm sm:grid-cols-2">
                      <p>
                        Available time:{" "}
                        <strong>
                          {statistics.availableMinutes
                            ? `${statistics.availableMinutes} min`
                            : "Not configured"}
                        </strong>
                      </p>
                      <p>
                        Estimated workload:{" "}
                        <strong>{statistics.allocatedMinutes} min</strong>
                        {statistics.unknownDurationCount > 0 &&
                          `, plus ${statistics.unknownDurationCount} without an estimate`}
                      </p>
                      <p>
                        Carried-forward tasks:{" "}
                        <strong>{statistics.carriedForwardTaskCount}</strong>
                      </p>
                      <p>
                        Overdue unfinished tasks:{" "}
                        <strong>{statistics.overdueTaskCount}</strong>
                      </p>
                    </div>
                    <p className="text-muted-foreground text-xs">
                      Completion counts use each plan entry&apos;s recorded
                      status. Task titles, due dates, priorities, and estimates
                      reflect the current task record.
                    </p>
                  </CardContent>
                </Card>
              </section>

              {!review || review.tasks.length === 0 ? (
                <Card>
                  <EmptyState
                    title="No tasks were planned"
                    description={
                      review
                        ? `There are no task entries for ${formatLocalDateString(planDate)}.`
                        : `No daily plan exists for ${formatLocalDateString(planDate)}.`
                    }
                    icon={<CalendarDays />}
                  />
                </Card>
              ) : (
                <>
                  <section
                    aria-labelledby="review-completed-heading"
                    className="space-y-4"
                  >
                    <div className="space-y-1">
                      <h2
                        id="review-completed-heading"
                        className="text-lg font-semibold tracking-tight"
                      >
                        Completed
                      </h2>
                      <p className="text-muted-foreground text-sm">
                        {completedTasks.length} task
                        {completedTasks.length === 1 ? "" : "s"} recorded as
                        completed in this plan.
                      </p>
                    </div>
                    {completedTasks.length === 0 ? (
                      <Card>
                        <EmptyState
                          title="No tasks completed"
                          description="No tasks in this plan have a completed plan status."
                          icon={<CheckCheck />}
                        />
                      </Card>
                    ) : (
                      <ul className="space-y-3" aria-label="Completed tasks">
                        {completedTasks.map((task) => (
                          <ReviewTaskCard
                            key={task.planTaskId}
                            task={task}
                            planDate={planDate}
                            todayDate={todayDate}
                            onChanged={reloadReview}
                            onNotice={setNotice}
                          />
                        ))}
                      </ul>
                    )}
                  </section>

                  <section
                    aria-labelledby="review-unfinished-heading"
                    className="space-y-4"
                  >
                    <div className="space-y-1">
                      <h2
                        id="review-unfinished-heading"
                        className="text-lg font-semibold tracking-tight"
                      >
                        Unfinished
                      </h2>
                      <p className="text-muted-foreground text-sm">
                        Choose whether to carry each task forward, change its
                        date, leave it unscheduled, or keep it in this plan.
                      </p>
                    </div>
                    {unfinishedTasks.length === 0 ? (
                      <Card>
                        <EmptyState
                          title="Nothing left unfinished"
                          description="Every task in this plan has a completed plan status."
                          icon={<CheckCheck />}
                        />
                      </Card>
                    ) : (
                      <ul className="space-y-3" aria-label="Unfinished tasks">
                        {unfinishedTasks.map((task) => (
                          <ReviewTaskCard
                            key={task.planTaskId}
                            task={task}
                            planDate={planDate}
                            todayDate={todayDate}
                            onChanged={reloadReview}
                            onNotice={setNotice}
                          />
                        ))}
                      </ul>
                    )}
                  </section>
                </>
              )}
            </>
          )}
          <p role="status" aria-live="polite" className="text-success text-sm">
            {notice}
          </p>
        </>
      )}
    </section>
  );
}
