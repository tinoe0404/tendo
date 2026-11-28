import { redirect } from "next/navigation";
import { getCurrentSession } from "@/auth/session";
import { QuickAddTaskDialog } from "@/components/tasks/quick-add-task-dialog";
import { TaskList } from "@/components/tasks/task-list";
import { listActiveTasksForUser } from "@/db/queries/tasks";
import { logTaskFailure } from "@/tasks/log";

type ActiveTask = Awaited<ReturnType<typeof listActiveTasksForUser>>[number];

export default async function TasksPage() {
  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  let tasks: ActiveTask[] = [];
  let error: string | undefined;

  try {
    tasks = await listActiveTasksForUser(session.user.id);
  } catch (cause) {
    logTaskFailure("list", cause);
    error = "Please try again in a moment.";
  }

  return (
    <section className="mx-auto max-w-4xl space-y-8">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="text-title font-semibold tracking-tight">My Tasks</h1>
          <p className="text-muted-foreground text-sm leading-6">
            Capture and keep track of your active tasks.
          </p>
        </div>
        <QuickAddTaskDialog />
      </header>
      <TaskList tasks={tasks} error={error} />
    </section>
  );
}
