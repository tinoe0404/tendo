import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/auth/session";
import { CompletedTaskList } from "@/components/tasks/completed-task-list";
import { Button } from "@/components/ui/button";
import { listCompletedTasksForUser } from "@/db/queries/tasks";
import { logTaskFailure } from "@/tasks/log";

type CompletedTask = Awaited<
  ReturnType<typeof listCompletedTasksForUser>
>[number];

export default async function CompletedPage() {
  await connection();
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
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="text-title font-semibold tracking-tight">
            Completed Tasks
          </h1>
          <p className="text-muted-foreground text-sm leading-6">
            Your currently completed tasks. Reopen a task if it needs more work.
          </p>
        </div>
        <Button
          variant="outline"
          className="min-h-11"
          render={<Link href="/completed-history" />}
        >
          View completion history
        </Button>
      </header>
      <CompletedTaskList tasks={tasks} error={error} />
    </section>
  );
}
