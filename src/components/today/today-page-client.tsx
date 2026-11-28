"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Check,
  CircleCheck,
} from "lucide-react";
import {
  addTodayPlanTaskAction,
  addTodayRecommendationAction,
  completeTodayPlanTaskAction,
  confirmTodayPlanAction,
  createTodayPlanAction,
  getTodayPlanAction,
  removeTodayPlanTaskAction,
  reorderTodayPlanTasksAction,
  updateTodayPlanAvailabilityAction,
} from "@/app/actions/daily-plans";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DueDateBadge } from "@/components/tasks/due-date-badge";
import { TaskRescheduleDialog } from "@/components/tasks/task-reschedule-dialog";
import type {
  getDailyPlanForUser,
  listAvailableDailyPlanTasksForUser,
} from "@/db/queries/daily-plans";
import type { TaskRecommendation } from "@/planning/recommendations";
import {
  calculateEstimatedDurationTotals,
  calculateWorkload,
  isValidEstimatedDuration,
  type CapacityAware,
} from "@/planning/workload";
import { MAX_DAILY_AVAILABLE_MINUTES } from "@/schemas/daily-plan";
import { formatLocalDateString, getLocalDateString } from "@/tasks/dates";

type TodayPlan = NonNullable<Awaited<ReturnType<typeof getDailyPlanForUser>>>;
type PlannedTask = TodayPlan["tasks"][number];
type AvailableTask = Awaited<
  ReturnType<typeof listAvailableDailyPlanTasksForUser>
>[number];

function AddTaskFromInbox({
  planDate,
  availableTasks,
  workload,
  disabled,
  onAdded,
}: {
  planDate: string;
  availableTasks: AvailableTask[];
  workload: ReturnType<typeof calculateWorkload> | null;
  disabled: boolean;
  onAdded: (task: AvailableTask, planTaskId: string) => void;
}) {
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const selectedTask = availableTasks.find(
    (item) => item.id === selectedTaskId,
  );
  const duration = selectedTask?.estimatedDuration ?? null;
  const exceedsKnownCapacity =
    workload?.capacityConfigured &&
    isValidEstimatedDuration(duration) &&
    workload.remainingMinutes !== null &&
    duration > workload.remainingMinutes;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const task = availableTasks.find((item) => item.id === selectedTaskId);

    if (!task) {
      setError("Choose an active task from your inbox.");
      return;
    }

    setError(undefined);
    startTransition(async () => {
      try {
        const result = await addTodayPlanTaskAction({
          planDate,
          taskId: task.id,
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }

        setSelectedTaskId("");
        onAdded(task, result.planTaskId);
      } catch {
        setError(
          "This task couldn't be added to today's plan. Please try again.",
        );
      }
    });
  }

  return (
    <form
      className="space-y-2"
      onSubmit={handleSubmit}
      aria-label="Add a task from My Tasks"
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="today-inbox-task">
          Choose an active task
        </label>
        <select
          id="today-inbox-task"
          className="border-input bg-background focus-visible:ring-ring h-11 min-w-0 flex-1 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          value={selectedTaskId}
          disabled={disabled || pending || availableTasks.length === 0}
          onChange={(event) => setSelectedTaskId(event.target.value)}
        >
          <option value="">
            {availableTasks.length === 0
              ? "No active tasks available"
              : "Choose a task from My Tasks"}
          </option>
          {availableTasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.title} · {task.priority}
              {task.dueDate ? ` · due ${task.dueDate}` : ""}
              {task.estimatedDuration !== null
                ? ` · ${task.estimatedDuration} min`
                : " · estimate needed"}
            </option>
          ))}
        </select>
        <Button
          type="submit"
          variant="outline"
          className="min-h-11 sm:w-auto"
          disabled={
            disabled ||
            pending ||
            availableTasks.length === 0 ||
            !selectedTaskId
          }
        >
          {pending ? "Adding..." : "Add task"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {selectedTask && (
        <p role="status" className="text-muted-foreground text-xs">
          {!isValidEstimatedDuration(duration)
            ? "This task has no valid time estimate; plan fit will remain uncertain."
            : exceedsKnownCapacity
              ? `This task exceeds the ${workload?.remainingMinutes} known minutes remaining. You can still add it.`
              : workload && !workload.capacityConfigured
                ? "Set available time to assess whether this task fits."
                : workload &&
                    (workload.unknownDurationCount > 0 ||
                      workload.invalidDurationCount > 0)
                  ? "Other planned tasks need estimates, so remaining capacity is uncertain."
                  : ""}
        </p>
      )}
    </form>
  );
}

function RecommendationRow({
  recommendation,
  planDate,
  canAdd,
  onAdded,
  onDismiss,
  onRescheduled,
}: {
  recommendation: CapacityAware<TaskRecommendation>;
  planDate: string;
  canAdd: boolean;
  onAdded: (recommendation: TaskRecommendation, planTaskId: string) => void;
  onDismiss: (recommendation: TaskRecommendation) => void;
  onRescheduled: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function handleAdd() {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await addTodayRecommendationAction({
          planDate,
          taskId: recommendation.taskId,
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }

        onAdded(recommendation, result.planTaskId);
      } catch {
        setError(
          "This task couldn't be added to today's plan. Please try again.",
        );
      }
    });
  }

  return (
    <li>
      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-2">
              <h3 className="font-medium break-words">
                {recommendation.title}
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Badge
                  variant={
                    recommendation.priority === "high"
                      ? "destructive"
                      : recommendation.priority === "medium"
                        ? "warning"
                        : "secondary"
                  }
                >
                  {recommendation.priority}
                </Badge>
                {recommendation.carriedForward && (
                  <Badge variant="warning">Carried forward</Badge>
                )}
                <DueDateBadge
                  dueDate={recommendation.dueDate}
                  todayDate={planDate}
                  status={recommendation.status}
                />
                {recommendation.estimatedDuration !== null && (
                  <span className="text-muted-foreground text-xs">
                    {recommendation.estimatedDuration} min
                  </span>
                )}
                {recommendation.estimatedDuration === null && (
                  <Badge variant="outline">Estimate needed</Badge>
                )}
                <Badge
                  variant={
                    recommendation.capacityFit === "fits"
                      ? "success"
                      : recommendation.capacityFit === "exceeds_capacity"
                        ? "destructive"
                        : recommendation.capacityFit === "uncertain"
                          ? "warning"
                          : "secondary"
                  }
                >
                  {recommendation.capacityFit === "fits"
                    ? "Fits estimated time"
                    : recommendation.capacityFit === "exceeds_capacity"
                      ? "Exceeds remaining time"
                      : recommendation.capacityFit === "uncertain"
                        ? "Fit uncertain"
                        : "Capacity not set"}
                </Badge>
              </div>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
              <Button
                type="button"
                className="min-h-11 flex-1 sm:flex-none"
                disabled={!canAdd || pending}
                onClick={handleAdd}
              >
                {pending ? "Adding..." : "Add to today's plan"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 flex-1 sm:flex-none"
                disabled={pending}
                onClick={() => onDismiss(recommendation)}
              >
                Dismiss
              </Button>
              <TaskRescheduleDialog
                task={{
                  id: recommendation.taskId,
                  title: recommendation.title,
                  dueDate: recommendation.dueDate,
                  status: recommendation.status,
                }}
                todayDate={planDate}
                onSaved={onRescheduled}
              />
            </div>
          </div>
          <ul
            aria-label={`Why ${recommendation.title} is recommended`}
            className="text-muted-foreground list-inside list-disc space-y-1 text-sm"
          >
            {recommendation.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {!canAdd && (
            <p className="text-muted-foreground text-xs">
              A daily plan must exist before a recommendation can be added.
            </p>
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </CardContent>
      </Card>
    </li>
  );
}

function PlannedTaskRow({
  task,
  planDate,
  position,
  taskCount,
  actionsPending,
  onCompleted,
  onRemoved,
  onMove,
  onRescheduled,
}: {
  task: PlannedTask;
  planDate: string;
  position: number;
  taskCount: number;
  actionsPending: boolean;
  onCompleted: (planTaskId: string, title: string) => void;
  onRemoved: (task: PlannedTask) => void;
  onMove: (planTaskId: string, direction: -1 | 1) => void;
  onRescheduled: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const completed = task.status === "completed";

  function handleComplete() {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await completeTodayPlanTaskAction({
          planDate,
          planTaskId: task.planTaskId,
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }

        onCompleted(task.planTaskId, task.title);
      } catch {
        setError("That task couldn't be completed. Please try again.");
      }
    });
  }

  return (
    <li>
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0 space-y-2">
            <h3
              className={
                completed
                  ? "text-muted-foreground font-medium break-words line-through"
                  : "font-medium break-words"
              }
            >
              {task.title}
            </h3>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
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
              <DueDateBadge
                dueDate={task.dueDate}
                todayDate={planDate}
                status={task.status}
              />
              {task.estimatedDuration !== null && (
                <span className="text-muted-foreground text-xs">
                  {task.estimatedDuration} min
                </span>
              )}
              {task.estimatedDuration === null && (
                <Badge variant="outline">Estimate needed</Badge>
              )}
            </div>
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <Button
              type="button"
              variant={completed ? "secondary" : "outline"}
              className="min-h-11 flex-1 sm:flex-none"
              disabled={completed || pending || actionsPending}
              aria-label={
                completed
                  ? `Completed task: ${task.title}`
                  : `Complete task: ${task.title}`
              }
              onClick={handleComplete}
            >
              {completed ? (
                <CircleCheck aria-hidden="true" />
              ) : (
                <Check aria-hidden="true" />
              )}
              {pending ? "Completing..." : completed ? "Completed" : "Complete"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              aria-label={`Move ${task.title} up`}
              disabled={pending || actionsPending || position === 0}
              onClick={() => onMove(task.planTaskId, -1)}
            >
              <ArrowUp aria-hidden="true" />
              <span className="sr-only">Move up</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              aria-label={`Move ${task.title} down`}
              disabled={pending || actionsPending || position === taskCount - 1}
              onClick={() => onMove(task.planTaskId, 1)}
            >
              <ArrowDown aria-hidden="true" />
              <span className="sr-only">Move down</span>
            </Button>
            <TaskRescheduleDialog
              task={{
                id: task.taskId,
                title: task.title,
                dueDate: task.dueDate,
                status: task.status,
              }}
              todayDate={planDate}
              onSaved={onRescheduled}
            />
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1 sm:flex-none"
              disabled={pending || actionsPending}
              onClick={() => setRemoveDialogOpen(true)}
            >
              Remove from plan
            </Button>
          </div>
        </CardContent>
      </Card>
      <ConfirmationDialog
        open={removeDialogOpen}
        onOpenChange={setRemoveDialogOpen}
        title="Remove from today's plan?"
        description={`This removes today's plan link for ${task.title}. The task and its previous plan history will remain in My Tasks.`}
        confirmLabel="Remove from plan"
        pending={pending || actionsPending}
        closeOnConfirm={false}
        onConfirm={() => {
          onRemoved(task);
          setRemoveDialogOpen(false);
        }}
      />
    </li>
  );
}

function Overview({
  plan,
  unavailable,
}: {
  plan: TodayPlan | null;
  unavailable: boolean;
}) {
  const planned = unavailable ? null : (plan?.tasks.length ?? 0);
  const completed = unavailable
    ? null
    : (plan?.tasks.filter((task) => task.status === "completed").length ?? 0);
  const remaining =
    planned === null || completed === null ? null : planned - completed;
  const progress =
    planned !== null && planned > 0 && completed !== null
      ? Math.round((completed / planned) * 100)
      : 0;
  const counts = [
    { label: "Planned", value: planned },
    { label: "Completed", value: completed },
    { label: "Remaining", value: remaining },
  ];

  return (
    <section aria-labelledby="today-overview-heading" className="space-y-4">
      <h2
        id="today-overview-heading"
        className="text-lg font-semibold tracking-tight"
      >
        Today at a glance
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {counts.map(({ label, value }) => (
          <Card key={label} className="min-w-0">
            <CardHeader>
              <CardTitle className="text-muted-foreground text-sm font-medium">
                {label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p
                aria-label={
                  value === null ? `${label} count unavailable` : label
                }
                className="text-3xl leading-none font-semibold tracking-tight"
              >
                {value ?? "—"}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">Daily progress</h3>
            <span className="text-muted-foreground text-xs">
              {planned === null || completed === null
                ? "Unavailable"
                : `${progress}%`}
            </span>
          </div>
          <div
            role={planned === null ? undefined : "progressbar"}
            aria-label={
              planned === null ? undefined : "Today's planned task progress"
            }
            aria-valuemin={planned === null ? undefined : 0}
            aria-valuemax={planned === null ? undefined : 100}
            aria-valuenow={planned === null ? undefined : progress}
            aria-valuetext={
              planned === null || completed === null
                ? undefined
                : planned === 0
                  ? "No tasks planned"
                  : `${completed} of ${planned} tasks completed`
            }
            className="bg-muted h-2 w-full overflow-hidden rounded-full"
          >
            <div
              aria-hidden="true"
              className="bg-primary h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-muted-foreground text-xs leading-5">
            {planned === null || completed === null
              ? "Daily progress is unavailable right now."
              : planned === 0
                ? "Add tasks to a daily plan to track today's progress."
                : `${remaining} ${remaining === 1 ? "task" : "tasks"} remaining.`}
          </p>
        </CardContent>
      </Card>
    </section>
  );
}

function AvailableTimeForm({
  planDate,
  availableMinutes,
  onSaved,
}: {
  planDate: string;
  availableMinutes: number;
  onSaved: () => Promise<void>;
}) {
  const [value, setValue] = useState(
    availableMinutes > 0 ? String(availableMinutes) : "",
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await updateTodayPlanAvailabilityAction({
          planDate,
          availableMinutes: Number(value),
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }

        await onSaved();
      } catch {
        setError("Available time couldn't be saved. Please try again.");
      }
    });
  }

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-end"
      onSubmit={handleSubmit}
    >
      <div className="min-w-0 flex-1 space-y-2">
        <label
          htmlFor="today-available-minutes"
          className="text-sm font-medium"
        >
          Available time (minutes)
        </label>
        <Input
          id="today-available-minutes"
          type="number"
          min={1}
          max={MAX_DAILY_AVAILABLE_MINUTES}
          step={1}
          required
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-describedby="today-available-minutes-hint"
          disabled={pending}
        />
        <p
          id="today-available-minutes-hint"
          className="text-muted-foreground text-xs"
        >
          Enter 1–{MAX_DAILY_AVAILABLE_MINUTES} minutes for today.
        </p>
      </div>
      <Button
        type="submit"
        variant="outline"
        className="min-h-11"
        disabled={
          pending ||
          value === String(availableMinutes) ||
          Number(value) < 1 ||
          Number(value) > MAX_DAILY_AVAILABLE_MINUTES ||
          !Number.isInteger(Number(value))
        }
      >
        {pending ? "Saving..." : "Save available time"}
      </Button>
      {error && (
        <p role="alert" className="text-destructive text-sm sm:basis-full">
          {error}
        </p>
      )}
    </form>
  );
}

function WorkloadCard({
  plan,
  planDate,
  onSaved,
}: {
  plan: TodayPlan;
  planDate: string;
  onSaved: () => Promise<void>;
}) {
  const workload = calculateWorkload(plan.availableMinutes, plan.tasks);
  const unknownCount =
    workload.unknownDurationCount + workload.invalidDurationCount;
  const progress = workload.capacityConfigured
    ? Math.min(
        100,
        Math.round(
          (workload.estimatedMinutes / (workload.availableMinutes ?? 1)) * 100,
        ),
      )
    : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Daily time capacity</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <AvailableTimeForm
          key={plan.availableMinutes}
          planDate={planDate}
          availableMinutes={plan.availableMinutes}
          onSaved={onSaved}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border p-3">
            <p className="text-muted-foreground text-xs">Available</p>
            <p className="mt-1 font-semibold">
              {workload.capacityConfigured
                ? `${workload.availableMinutes} min`
                : "Not set"}
            </p>
          </div>
          <div className="rounded-md border p-3">
            <p className="text-muted-foreground text-xs">Estimated planned</p>
            <p className="mt-1 font-semibold">
              {workload.estimatedMinutes} min
            </p>
          </div>
          <div className="rounded-md border p-3">
            <p className="text-muted-foreground text-xs">
              {unknownCount > 0 ? "Known time remaining" : "Time remaining"}
            </p>
            <p className="mt-1 font-semibold">
              {workload.remainingMinutes === null
                ? "—"
                : `${workload.remainingMinutes} min`}
            </p>
          </div>
          <div className="rounded-md border p-3">
            <p className="text-muted-foreground text-xs">Estimates needed</p>
            <p className="mt-1 font-semibold">
              {unknownCount} {unknownCount === 1 ? "task" : "tasks"}
            </p>
          </div>
        </div>
        <div className="space-y-2">
          <div
            role={workload.capacityConfigured ? "progressbar" : undefined}
            aria-label={
              workload.capacityConfigured
                ? "Estimated planned time against available time"
                : undefined
            }
            aria-valuemin={workload.capacityConfigured ? 0 : undefined}
            aria-valuemax={workload.capacityConfigured ? 100 : undefined}
            aria-valuenow={workload.capacityConfigured ? progress : undefined}
            aria-valuetext={
              workload.capacityConfigured
                ? `${workload.estimatedMinutes} of ${workload.availableMinutes} estimated minutes allocated`
                : undefined
            }
            className="bg-muted h-2 w-full overflow-hidden rounded-full"
          >
            <div
              aria-hidden="true"
              className={
                workload.status === "over_capacity"
                  ? "bg-destructive h-full rounded-full transition-[width] motion-reduce:transition-none"
                  : "bg-primary h-full rounded-full transition-[width] motion-reduce:transition-none"
              }
              style={{ width: `${progress}%` }}
            />
          </div>
          <p
            role={
              workload.status === "over_capacity" || unknownCount > 0
                ? "status"
                : undefined
            }
            className={
              workload.status === "over_capacity"
                ? "text-destructive text-sm"
                : "text-muted-foreground text-sm"
            }
          >
            {workload.status === "unconfigured"
              ? "Set available time to check how well your plan fits."
              : workload.status === "over_capacity"
                ? `Your plan exceeds available time by ${workload.overCapacityMinutes} minutes based on estimates.${unknownCount > 0 ? ` ${unknownCount} task${unknownCount === 1 ? " also needs" : "s also need"} an estimate.` : ""}`
                : unknownCount > 0
                  ? `${unknownCount} planned ${unknownCount === 1 ? "task needs" : "tasks need"} a valid time estimate; the plan's fit cannot be confirmed.`
                  : "All planned task estimates fit within your available time."}
          </p>
          {unknownCount > 0 && (
            <p className="text-muted-foreground text-sm">
              <Link
                href="/tasks"
                className="text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                Open My Tasks
              </Link>{" "}
              to add or edit task estimates.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function TodayPageClient() {
  const [todayDate, setTodayDate] = useState<string>();
  const [plan, setPlan] = useState<TodayPlan | null>(null);
  const [recommendations, setRecommendations] = useState<
    CapacityAware<TaskRecommendation>[]
  >([]);
  const [excludedRecommendationCount, setExcludedRecommendationCount] =
    useState(0);
  const [availableTasks, setAvailableTasks] = useState<AvailableTask[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [mutationError, setMutationError] = useState<string>();
  const [notice, setNotice] = useState("");
  const [actionsPending, startActionsTransition] = useTransition();
  const currentDate = useRef<string | null>(null);

  const loadPlan = useCallback(async (planDate: string) => {
    setLoading(true);
    setError(undefined);

    try {
      const result = await getTodayPlanAction(planDate);

      if (!result.ok) {
        setPlan(null);
        setRecommendations([]);
        setExcludedRecommendationCount(0);
        setAvailableTasks([]);
        setError(result.error);
      } else {
        setPlan(result.plan);
        setRecommendations(result.recommendations);
        setExcludedRecommendationCount(result.excludedRecommendationCount);
        setAvailableTasks(result.availableTasks);
      }
    } catch {
      setPlan(null);
      setRecommendations([]);
      setExcludedRecommendationCount(0);
      setAvailableTasks([]);
      setError("Your daily plan couldn't be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const checkLocalDate = useCallback(() => {
    const localDate = getLocalDateString();

    if (currentDate.current !== localDate) {
      currentDate.current = localDate;
      setTodayDate(localDate);
      setNotice("");
      setDismissedIds(new Set());
      void loadPlan(localDate);
    }
  }, [loadPlan]);

  useEffect(() => {
    checkLocalDate();
    const timer = window.setInterval(checkLocalDate, 60_000);
    window.addEventListener("focus", checkLocalDate);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", checkLocalDate);
    };
  }, [checkLocalDate]);

  const plannedCount = plan?.tasks.length ?? 0;
  const workload = plan
    ? calculateWorkload(plan.availableMinutes, plan.tasks)
    : null;

  function handleCompleted(planTaskId: string, title: string) {
    setPlan((currentPlan) =>
      currentPlan
        ? {
            ...currentPlan,
            tasks: currentPlan.tasks.map((task) =>
              task.planTaskId === planTaskId
                ? { ...task, status: "completed" }
                : task,
            ),
          }
        : currentPlan,
    );
    setNotice(`Task completed: ${title}.`);
  }

  function handleAdded(recommendation: TaskRecommendation, planTaskId: string) {
    const plannedTask: PlannedTask = {
      planTaskId,
      taskId: recommendation.taskId,
      title: recommendation.title,
      priority: recommendation.priority,
      dueDate: recommendation.dueDate,
      estimatedDuration: recommendation.estimatedDuration,
      status: recommendation.status,
    };

    setPlan((currentPlan) =>
      currentPlan
        ? { ...currentPlan, tasks: [...currentPlan.tasks, plannedTask] }
        : currentPlan,
    );
    setAvailableTasks((current) =>
      current.filter((task) => task.id !== recommendation.taskId),
    );
    setRecommendations((current) =>
      current.filter((item) => item.taskId !== recommendation.taskId),
    );
    setNotice(`Added to today's plan: ${recommendation.title}.`);
    if (todayDate) {
      void loadPlan(todayDate);
    }
  }

  function handleInboxTaskAdded(task: AvailableTask, planTaskId: string) {
    const plannedTask: PlannedTask = {
      planTaskId,
      taskId: task.id,
      title: task.title,
      priority: task.priority,
      dueDate: task.dueDate,
      estimatedDuration: task.estimatedDuration,
      status: task.status,
    };

    setPlan((currentPlan) =>
      currentPlan
        ? { ...currentPlan, tasks: [...currentPlan.tasks, plannedTask] }
        : currentPlan,
    );
    setAvailableTasks((current) =>
      current.filter((item) => item.id !== task.id),
    );
    setRecommendations((current) =>
      current.filter((recommendation) => recommendation.taskId !== task.id),
    );
    setNotice(`Added to today's plan: ${task.title}.`);
    if (todayDate) {
      void loadPlan(todayDate);
    }
  }

  function handleCreatePlan() {
    if (!todayDate) {
      return;
    }

    setMutationError(undefined);
    startActionsTransition(async () => {
      try {
        const result = await createTodayPlanAction(todayDate);

        if (!result.ok) {
          setMutationError(result.error);
          return;
        }

        await loadPlan(todayDate);
        setNotice("Today's plan is ready.");
      } catch {
        setMutationError("Today's plan couldn't be created. Please try again.");
      }
    });
  }

  function handleRemoved(task: PlannedTask) {
    if (!todayDate) {
      return;
    }

    setMutationError(undefined);
    startActionsTransition(async () => {
      try {
        const result = await removeTodayPlanTaskAction({
          planDate: todayDate,
          planTaskId: task.planTaskId,
        });

        if (!result.ok) {
          setMutationError(result.error);
          return;
        }

        setPlan((currentPlan) =>
          currentPlan
            ? {
                ...currentPlan,
                tasks: currentPlan.tasks.filter(
                  (item) => item.planTaskId !== task.planTaskId,
                ),
              }
            : currentPlan,
        );
        setNotice(`Removed from today's plan: ${task.title}.`);
        await loadPlan(todayDate);
      } catch {
        setMutationError(
          "This task couldn't be removed from today's plan. Please try again.",
        );
      }
    });
  }

  function handleMoveTask(planTaskId: string, direction: -1 | 1) {
    if (!todayDate || !plan) {
      return;
    }

    const currentIndex = plan.tasks.findIndex(
      (task) => task.planTaskId === planTaskId,
    );
    const nextIndex = currentIndex + direction;

    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= plan.tasks.length) {
      return;
    }

    const orderedTasks = [...plan.tasks];
    const currentTask = orderedTasks[currentIndex];
    const nextTask = orderedTasks[nextIndex];

    if (!currentTask || !nextTask) {
      return;
    }

    orderedTasks[currentIndex] = nextTask;
    orderedTasks[nextIndex] = currentTask;
    const planTaskIds = orderedTasks.map((task) => task.planTaskId);
    setMutationError(undefined);
    startActionsTransition(async () => {
      try {
        const result = await reorderTodayPlanTasksAction({
          planDate: todayDate,
          planTaskIds,
        });

        if (!result.ok) {
          setMutationError(result.error);
          return;
        }

        setPlan((currentPlan) =>
          currentPlan ? { ...currentPlan, tasks: orderedTasks } : currentPlan,
        );
        setNotice("Task order saved.");
      } catch {
        setMutationError("The task order couldn't be saved. Please try again.");
      }
    });
  }

  async function handleAvailabilitySaved() {
    if (!todayDate) {
      return;
    }

    await loadPlan(todayDate);
    setNotice("Available time saved.");
  }

  function handleTaskRescheduled(title: string) {
    if (!todayDate) {
      return;
    }

    void loadPlan(todayDate);
    setNotice(`Due date updated for ${title}.`);
  }

  function handleConfirmPlan() {
    if (!todayDate) {
      return;
    }

    setMutationError(undefined);
    startActionsTransition(async () => {
      try {
        const result = await confirmTodayPlanAction({ planDate: todayDate });

        if (!result.ok) {
          setMutationError(result.error);
          return;
        }

        await loadPlan(todayDate);
        setNotice(
          plan?.confirmedAt
            ? "Your confirmed plan has been updated."
            : "Today's plan is confirmed.",
        );
      } catch {
        setMutationError(
          "Today's plan couldn't be confirmed. Please try again.",
        );
      }
    });
  }

  function handleDismiss(recommendation: TaskRecommendation) {
    setDismissedIds((current) => new Set(current).add(recommendation.taskId));
    setNotice(`Recommendation dismissed: ${recommendation.title}.`);
  }

  const visibleRecommendations = recommendations.filter(
    (recommendation) => !dismissedIds.has(recommendation.taskId),
  );
  const recommendationDurations = calculateEstimatedDurationTotals(
    visibleRecommendations,
  );

  return (
    <section className="mx-auto max-w-4xl space-y-8 md:space-y-10">
      <header className="space-y-2">
        <h1 className="text-title font-semibold tracking-tight">Today</h1>
        <p className="text-muted-foreground flex items-center gap-2 text-sm leading-6">
          <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
          {todayDate ? (
            <time dateTime={todayDate}>{formatLocalDateString(todayDate)}</time>
          ) : (
            <Skeleton className="h-4 w-48" />
          )}
        </p>
      </header>

      <Overview plan={plan} unavailable={loading || Boolean(error)} />

      {plan && !loading && !error && (
        <div className="space-y-4">
          <WorkloadCard
            plan={plan}
            planDate={todayDate ?? ""}
            onSaved={handleAvailabilitySaved}
          />
          <Card>
            <CardContent className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <h2 className="font-semibold">Daily plan status</h2>
                  <p className="text-muted-foreground text-sm">
                    {plan.confirmedAt
                      ? "Confirmed. Changes are saved immediately and keep the plan."
                      : "Review your selected tasks, then confirm when ready."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={plan.confirmedAt ? "success" : "secondary"}>
                    {plan.confirmedAt ? "Confirmed" : "Not confirmed"}
                  </Badge>
                  <Button
                    type="button"
                    className="min-h-11"
                    disabled={actionsPending || plan.tasks.length === 0}
                    onClick={handleConfirmPlan}
                  >
                    {actionsPending
                      ? "Saving..."
                      : plan.confirmedAt
                        ? "Update confirmed plan"
                        : "Confirm plan"}
                  </Button>
                </div>
              </div>
              {plan.confirmedAt && (
                <p className="text-muted-foreground text-xs">
                  Confirmed{" "}
                  <time dateTime={plan.confirmedAt.toISOString()}>
                    {new Intl.DateTimeFormat(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(plan.confirmedAt)}
                  </time>
                </p>
              )}
              <AddTaskFromInbox
                planDate={todayDate ?? ""}
                availableTasks={availableTasks}
                workload={workload}
                disabled={actionsPending || !todayDate}
                onAdded={handleInboxTaskAdded}
              />
              {mutationError && (
                <p role="alert" className="text-destructive text-sm">
                  {mutationError}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!plan && !loading && !error && todayDate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daily time capacity</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4 text-sm">
              Set how much time you have today. This creates an empty plan that
              you can fill when ready.
            </p>
            <AvailableTimeForm
              key={`${todayDate}-unconfigured-capacity`}
              planDate={todayDate}
              availableMinutes={0}
              onSaved={handleAvailabilitySaved}
            />
          </CardContent>
        </Card>
      )}

      <section aria-labelledby="planned-tasks-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-1">
            <h2
              id="planned-tasks-heading"
              className="text-lg font-semibold tracking-tight"
            >
              Planned tasks
            </h2>
            {plan && (
              <p className="text-muted-foreground text-sm">
                {plannedCount} {plannedCount === 1 ? "task" : "tasks"} in your
                plan
              </p>
            )}
          </div>
        </div>

        {loading ? (
          <ul
            aria-busy="true"
            aria-label="Loading planned tasks"
            className="space-y-3"
          >
            {[0, 1, 2].map((item) => (
              <li key={item}>
                <Card>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-3">
                      <Skeleton className="h-5 w-56 max-w-full" />
                      <Skeleton className="h-5 w-40" />
                    </div>
                    <Skeleton className="h-11 w-full sm:w-28" />
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : error ? (
          <Card>
            <EmptyState
              title="Daily plan unavailable"
              description={error}
              icon={<CalendarDays />}
              action={
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => todayDate && void loadPlan(todayDate)}
                >
                  Try again
                </Button>
              }
            />
          </Card>
        ) : plan === null ? (
          <Card>
            <EmptyState
              title="No daily plan yet"
              description="Create today's plan, then choose tasks from your inbox or recommendations. Nothing is added or confirmed automatically."
              icon={<CalendarDays />}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    disabled={actionsPending || !todayDate}
                    onClick={handleCreatePlan}
                  >
                    {actionsPending ? "Creating..." : "Create today's plan"}
                  </Button>
                  <Link
                    href="/tasks"
                    className={buttonVariants({ variant: "outline" })}
                  >
                    Review My Tasks
                  </Link>
                </div>
              }
            />
          </Card>
        ) : plan.tasks.length === 0 ? (
          <Card>
            <EmptyState
              title="No tasks planned yet"
              description="Your plan is ready for tasks. Review your active tasks to decide what needs attention."
              icon={<CalendarDays />}
              action={
                <Link
                  href="/tasks"
                  className={buttonVariants({ variant: "outline" })}
                >
                  Review My Tasks
                </Link>
              }
            />
          </Card>
        ) : (
          <ul className="space-y-3" aria-label="Today's planned tasks">
            {plan.tasks.map((task, position) => (
              <PlannedTaskRow
                key={task.planTaskId}
                task={task}
                planDate={todayDate ?? ""}
                position={position}
                taskCount={plan.tasks.length}
                actionsPending={actionsPending}
                onCompleted={handleCompleted}
                onRemoved={handleRemoved}
                onMove={handleMoveTask}
                onRescheduled={() => handleTaskRescheduled(task.title)}
              />
            ))}
          </ul>
        )}
        {mutationError && !plan && (
          <p role="alert" className="text-destructive text-sm">
            {mutationError}
          </p>
        )}
        <p role="status" aria-live="polite" className="text-success text-sm">
          {notice}
        </p>
      </section>

      <section aria-labelledby="recommendations-heading" className="space-y-4">
        <div className="space-y-1">
          <h2
            id="recommendations-heading"
            className="text-lg font-semibold tracking-tight"
          >
            Recommended for today
          </h2>
          <p className="text-muted-foreground text-sm">
            Suggestions follow clear rules; you decide what belongs in your
            plan.
          </p>
          {visibleRecommendations.length > 0 && (
            <p className="text-muted-foreground text-sm">
              Known estimated time across these suggestions:{" "}
              {recommendationDurations.estimatedMinutes} minutes.
              {recommendationDurations.unknownDurationCount > 0 &&
                ` ${recommendationDurations.unknownDurationCount} ${recommendationDurations.unknownDurationCount === 1 ? "task has" : "tasks have"} no estimate, so the total is incomplete.`}
            </p>
          )}
          {excludedRecommendationCount > 0 && (
            <p className="text-muted-foreground text-sm">
              {excludedRecommendationCount}{" "}
              {excludedRecommendationCount === 1 ? "task was" : "tasks were"}{" "}
              left out because their estimates exceed the known remaining
              capacity. You can still add them manually from My Tasks.
            </p>
          )}
        </div>
        {loading ? (
          <ul aria-busy="true" className="space-y-3">
            {[0, 1].map((item) => (
              <li key={item}>
                <Card>
                  <CardContent className="space-y-3 p-5">
                    <Skeleton className="h-5 w-56 max-w-full" />
                    <Skeleton className="h-4 w-72 max-w-full" />
                    <Skeleton className="h-11 w-full sm:w-56" />
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : error ? (
          <p className="text-muted-foreground text-sm">
            Recommendations are unavailable until your plan loads.
          </p>
        ) : visibleRecommendations.length === 0 ? (
          <Card>
            <EmptyState
              title={
                recommendations.length === 0
                  ? excludedRecommendationCount > 0
                    ? "No tasks fit the known remaining time"
                    : "No recommendations right now"
                  : "All recommendations dismissed"
              }
              description={
                recommendations.length === 0
                  ? excludedRecommendationCount > 0
                    ? "Some active tasks were left out because their estimates exceed remaining capacity. You can still add them manually from My Tasks."
                    : "There are no unplanned active tasks to recommend."
                  : "Dismissed suggestions are hidden for this page view."
              }
              icon={<CalendarDays />}
            />
          </Card>
        ) : (
          <ul aria-label="Task recommendations" className="space-y-3">
            {visibleRecommendations.map((recommendation) => (
              <RecommendationRow
                key={recommendation.taskId}
                recommendation={recommendation}
                planDate={todayDate ?? ""}
                canAdd={plan !== null}
                onAdded={handleAdded}
                onDismiss={handleDismiss}
                onRescheduled={() =>
                  handleTaskRescheduled(recommendation.title)
                }
              />
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
