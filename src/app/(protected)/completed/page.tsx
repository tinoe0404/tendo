import { redirect } from "next/navigation";
import { getCurrentSession } from "@/auth/session";
import { CompletedTaskList } from "@/components/tasks/completed-task-list";
import { listCompletedTasksForUser } from "@/db/queries/tasks";
import { logTaskFailure } from "@/tasks/log";

type CompletedTask = Awaited<
  ReturnType<typeof listCompletedTasksForUser>
>[number];

export default async function CompletedPage() {
  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  let tasks: CompletedTask[] = [];
  let error: string | undefined;

  try {
    tasks = await listCompletedTasksForUser(session.user.id);
  } catch (cause) {
    logTaskFailure("list-completed", cause);
    error = "Please try again in a moment.";
  }

  return (
    <section className="mx-auto max-w-4xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-title font-semibold tracking-tight">Completed</h1>
        <p className="text-muted-foreground text-sm leading-6">
          Your finished tasks stay here. Reopen a task if it needs more work.
        </p>
      </header>
      <CompletedTaskList tasks={tasks} error={error} />
    </section>
  );
}
