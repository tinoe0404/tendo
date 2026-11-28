import { redirect } from "next/navigation";
import { getCurrentSession } from "@/auth/session";
import { DashboardWelcome } from "@/components/dashboard/dashboard-welcome";
import { DailyOverview } from "@/components/dashboard/daily-overview";
import {
  TodayTasksPreview,
  UpcomingOverduePreview,
} from "@/components/dashboard/task-previews";
import { QuickAddTaskDialog } from "@/components/tasks/quick-add-task-dialog";

export default async function DashboardPage() {
  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="space-y-8 md:space-y-10">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <DashboardWelcome userName={session.user.name} />
        <QuickAddTaskDialog className="w-full sm:w-auto" />
      </header>

      <DailyOverview />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]">
        <TodayTasksPreview tasks={null} />
        <UpcomingOverduePreview />
      </div>
    </div>
  );
}
