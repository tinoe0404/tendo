import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/auth/session";
import { DashboardWelcome } from "@/components/dashboard/dashboard-welcome";
import { ActiveTaskPreview } from "@/components/dashboard/active-task-preview";
import { ProductivityStatistics } from "@/components/dashboard/productivity-statistics";
import { TaskOverview } from "@/components/dashboard/task-overview";
import { UpcomingOverduePreview } from "@/components/dashboard/task-previews";
import { QuickAddTaskDialog } from "@/components/tasks/quick-add-task-dialog";
import {
  getTaskCountsForUser,
  listActiveTasksForUser,
} from "@/db/queries/tasks";
import { getDashboardStatisticsForUser } from "@/db/queries/dashboard-statistics";
import { logTaskFailure } from "@/tasks/log";

type TaskCounts = Awaited<ReturnType<typeof getTaskCountsForUser>>;
type ActiveTask = Awaited<ReturnType<typeof listActiveTasksForUser>>[number];

export default async function DashboardPage() {
  await connection();
  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  let counts: TaskCounts | null = null;
  let activeTasks: ActiveTask[] | null = null;
  let statistics: Awaited<
    ReturnType<typeof getDashboardStatisticsForUser>
  > | null = null;

  const [countsResult, activeTasksResult, statisticsResult] =
    await Promise.allSettled([
      getTaskCountsForUser(session.user.id),
      listActiveTasksForUser(session.user.id, { limit: 5 }),
      getDashboardStatisticsForUser(session.user.id),
    ]);

  if (countsResult.status === "fulfilled") {
    counts = countsResult.value;
  } else {
    logTaskFailure("dashboard-counts", countsResult.reason);
  }

  if (activeTasksResult.status === "fulfilled") {
    activeTasks = activeTasksResult.value;
  } else {
    logTaskFailure("dashboard-active-tasks", activeTasksResult.reason);
  }

  if (statisticsResult.status === "fulfilled") {
    statistics = statisticsResult.value;
  } else {
    logTaskFailure("dashboard-statistics", statisticsResult.reason);
  }

  return (
    <div className="space-y-8 md:space-y-10">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <DashboardWelcome userName={session.user.name} />
        <QuickAddTaskDialog className="w-full sm:w-auto" />
      </header>

      <TaskOverview counts={counts} />

      <ProductivityStatistics statistics={statistics} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]">
        <ActiveTaskPreview tasks={activeTasks} />
        <UpcomingOverduePreview />
      </div>
    </div>
  );
}
