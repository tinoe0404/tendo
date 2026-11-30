import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/auth/session";
import { DailyPlanHistoryView } from "@/components/history/daily-plan-history-view";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getDailyPlanHistoryForUser,
  listDailyPlanHistoryDatesForUser,
} from "@/db/queries/daily-plans";
import { planHistoryPageSchema } from "@/schemas/history";
import { getUtcDateString } from "@/tasks/dates";
import { logTaskFailure } from "@/tasks/log";

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function pageHref(page: number) {
  return `/plan-history?page=${page}`;
}

function formatPlanDate(planDate: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${planDate}T12:00:00.000Z`));
}

export default async function PlanHistoryPage({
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
  const parsed = planHistoryPageSchema.safeParse({
    date: firstValue(params.date),
    page: firstValue(params.page),
  });
  const today = getUtcDateString();
  let page = parsed.success ? parsed.data.page : 1;
  let error: string | undefined = parsed.success
    ? undefined
    : "The selected date or page is invalid.";
  let date = parsed.success ? parsed.data.date : undefined;

  if (date && date >= today) {
    error = "Choose a date before today to view plan history.";
    date = undefined;
  }

  let historyDates: Awaited<
    ReturnType<typeof listDailyPlanHistoryDatesForUser>
  > = { plans: [], total: 0 };
  let plan: Awaited<ReturnType<typeof getDailyPlanHistoryForUser>> = null;

  if (!error) {
    try {
      historyDates = await listDailyPlanHistoryDatesForUser(
        session.user.id,
        today,
        page,
      );
      const lastPage = Math.ceil(historyDates.total / 20);
      if (lastPage > 0 && page > lastPage) {
        page = lastPage;
        historyDates = await listDailyPlanHistoryDatesForUser(
          session.user.id,
          today,
          page,
        );
      }
      const selectedDate = date ?? historyDates.plans[0]?.planDate;

      if (selectedDate) {
        plan = await getDailyPlanHistoryForUser(session.user.id, selectedDate);
      }
    } catch (cause) {
      logTaskFailure("plan-history", cause);
      error = "Plan history couldn't be loaded. Please try again.";
    }
  }

  const previousDate = new Date(`${today}T00:00:00.000Z`);
  previousDate.setUTCDate(previousDate.getUTCDate() - 1);
  const maxDate = previousDate.toISOString().slice(0, 10);
  const pageCount = Math.ceil(historyDates.total / 20);

  return (
    <section className="mx-auto max-w-5xl space-y-8">
      <header className="space-y-2">
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          Historical records
        </p>
        <h1 className="text-title font-semibold tracking-tight">
          Daily Plan History
        </h1>
        <p className="text-muted-foreground text-sm leading-6">
          Review the tasks, order, time available, and outcome recorded for
          previous plans. Historical plans are read-only.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="order-2 space-y-6 lg:order-1">
          {error ? (
            <Card>
              <CardContent
                className="text-destructive p-5 text-sm"
                role="alert"
              >
                {error}
              </CardContent>
            </Card>
          ) : (
            <DailyPlanHistoryView plan={plan} />
          )}
        </div>

        <aside className="order-1 space-y-5 lg:order-2">
          <Card>
            <CardContent className="p-4 sm:p-5">
              <form action="/plan-history" method="get" className="space-y-3">
                <label
                  htmlFor="plan-history-date"
                  className="text-sm font-medium"
                >
                  Choose a previous date
                </label>
                <Input
                  id="plan-history-date"
                  name="date"
                  type="date"
                  max={maxDate}
                  defaultValue={date ?? plan?.planDate ?? ""}
                  required
                />
                <Button type="submit" className="min-h-11 w-full">
                  View plan
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-4 sm:p-5">
              <h2 className="text-sm font-semibold">Previous plans</h2>
              {historyDates.plans.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No previous daily plans yet.
                </p>
              ) : (
                <ul className="space-y-1">
                  {historyDates.plans.map(({ planDate }) => (
                    <li key={planDate}>
                      <Link
                        href={`/plan-history?date=${planDate}&page=${page}`}
                        aria-current={
                          (date ?? plan?.planDate) === planDate
                            ? "page"
                            : undefined
                        }
                        className="focus-visible:ring-ring hover:bg-accent flex min-h-11 items-center rounded-md px-2 text-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                      >
                        {formatPlanDate(planDate)}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {pageCount > 1 && (
                <nav
                  aria-label="Previous plan history pages"
                  className="flex items-center justify-between gap-2 border-t pt-3"
                >
                  {page > 1 ? (
                    <Button
                      variant="outline"
                      size="sm"
                      render={<Link href={pageHref(page - 1)} />}
                    >
                      Newer
                    </Button>
                  ) : (
                    <span />
                  )}
                  <span className="text-muted-foreground text-xs">
                    {page} / {pageCount}
                  </span>
                  {page < pageCount ? (
                    <Button
                      variant="outline"
                      size="sm"
                      render={<Link href={pageHref(page + 1)} />}
                    >
                      Older
                    </Button>
                  ) : (
                    <span />
                  )}
                </nav>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </section>
  );
}
