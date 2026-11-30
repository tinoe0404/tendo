import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/auth/session";
import { CompletedTaskHistory } from "@/components/tasks/completed-task-history";
import { listCompletedTaskHistoryForUser } from "@/db/queries/tasks";
import { completedTaskHistoryFiltersSchema } from "@/schemas/history";
import { logTaskFailure } from "@/tasks/log";

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CompletedTaskHistoryPage({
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
  const parsed = completedTaskHistoryFiltersSchema.safeParse({
    q: firstValue(params.q),
    from: firstValue(params.from),
    to: firstValue(params.to),
    sort: firstValue(params.sort),
    page: firstValue(params.page),
  });
  let filters = parsed.success
    ? parsed.data
    : {
        q: undefined,
        from: undefined,
        to: undefined,
        sort: "newest" as const,
        page: 1,
      };
  let history:
    Awaited<ReturnType<typeof listCompletedTaskHistoryForUser>> | undefined;
  let error: string | undefined;

  if (!parsed.success) {
    error = "The search filters are invalid. Clear them and try again.";
  } else {
    try {
      history = await listCompletedTaskHistoryForUser(session.user.id, {
        ...filters,
        pageSize: 20,
      });
      if (history.pageCount > 0 && filters.page > history.pageCount) {
        filters = { ...filters, page: history.pageCount };
        history = await listCompletedTaskHistoryForUser(session.user.id, {
          ...filters,
          pageSize: 20,
        });
      }
    } catch (cause) {
      logTaskFailure("completed-history", cause);
      error = "Please try again in a moment.";
    }
  }

  return (
    <CompletedTaskHistory
      history={history}
      filters={{ ...filters, pageSize: 20 }}
      error={error}
    />
  );
}
