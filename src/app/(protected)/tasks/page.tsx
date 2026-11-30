import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/auth/session";
import { TaskInboxControls } from "@/components/tasks/task-inbox-controls";
import { QuickAddTaskDialog } from "@/components/tasks/quick-add-task-dialog";
import { TaskList } from "@/components/tasks/task-list";
import { listActiveTasksForUser } from "@/db/queries/tasks";
import { dailyPlanDateSchema } from "@/schemas/daily-plan";
import { taskInboxFiltersSchema, type TaskInboxFilters } from "@/schemas/task";
import { logTaskFailure } from "@/tasks/log";

type ActiveTask = Awaited<ReturnType<typeof listActiveTasksForUser>>[number];
type SearchParams = Record<string, string | string[] | undefined>;

const defaultFilters: TaskInboxFilters = {
  q: "",
  priority: "all",
  due: "all",
  sort: "recent",
};

function firstSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();
  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  const params = await searchParams;
  const parsedLocalDate = dailyPlanDateSchema.safeParse(
    firstSearchParam(params.localDate),
  );
  const appliedLocalDate = parsedLocalDate.success
    ? parsedLocalDate.data
    : undefined;
  const parsedFilters = taskInboxFiltersSchema.safeParse({
    q: firstSearchParam(params.q),
    priority: firstSearchParam(params.priority),
    due: firstSearchParam(params.due),
    sort: firstSearchParam(params.sort),
  });
  const filters = parsedFilters.success ? parsedFilters.data : defaultFilters;
  let tasks: ActiveTask[] = [];
  let error = parsedFilters.success
    ? undefined
    : (parsedFilters.error.issues[0]?.message ??
      "Check the search and filter values.");

  if (!error && (filters.due === "all" || appliedLocalDate)) {
    try {
      tasks = await listActiveTasksForUser(session.user.id, {
        filters,
        ...(appliedLocalDate ? { todayDate: appliedLocalDate } : {}),
      });
    } catch (cause) {
      logTaskFailure("list", cause);
      error = "Please try again in a moment.";
    }
  }

  return (
    <section className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="text-title font-semibold tracking-tight">My Tasks</h1>
          <p className="text-muted-foreground text-sm leading-6">
            Search, sort, and focus on your active work.
          </p>
        </div>
        <QuickAddTaskDialog />
      </header>
      <TaskInboxControls
        key={JSON.stringify([
          filters.q,
          filters.priority,
          filters.due,
          filters.sort,
        ])}
        filters={filters}
        appliedLocalDate={appliedLocalDate}
      />
      <TaskList
        tasks={tasks}
        error={error}
        filters={filters}
        appliedLocalDate={appliedLocalDate}
      />
    </section>
  );
}
