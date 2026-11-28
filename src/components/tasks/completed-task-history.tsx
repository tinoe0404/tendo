import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import type { CompletedTaskHistoryFilters } from "@/db/queries/tasks";
import type { listCompletedTaskHistoryForUser } from "@/db/queries/tasks";

type History = Awaited<ReturnType<typeof listCompletedTaskHistoryForUser>>;

function formatCompletedAt(completedAt: Date) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(completedAt);
}

function pageHref(filters: CompletedTaskHistoryFilters, page: number) {
  const params = new URLSearchParams();

  if (filters.q) params.set("q", filters.q);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  params.set("page", String(page));

  return `/completed-history?${params.toString()}`;
}

export function CompletedTaskHistory({
  history,
  filters,
  error,
}: {
  history?: History;
  filters: CompletedTaskHistoryFilters;
  error?: string;
}) {
  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-2">
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          Historical records
        </p>
        <h1 className="text-title font-semibold tracking-tight">
          Completed Task History
        </h1>
        <p className="text-muted-foreground text-sm leading-6">
          A read-only record of each time you completed a task. Later task
          edits, reopening, or deletion do not change these entries.
        </p>
      </header>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            action="/completed-history"
            method="get"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="space-y-2 sm:col-span-2 lg:col-span-2">
              <label htmlFor="history-search" className="text-sm font-medium">
                Search title
              </label>
              <Input
                id="history-search"
                name="q"
                type="search"
                maxLength={100}
                defaultValue={filters.q}
                placeholder="Search completed tasks"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="history-from" className="text-sm font-medium">
                Completed from
              </label>
              <Input
                id="history-from"
                name="from"
                type="date"
                defaultValue={filters.from}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="history-to" className="text-sm font-medium">
                Completed through
              </label>
              <Input
                id="history-to"
                name="to"
                type="date"
                defaultValue={filters.to}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="history-sort" className="text-sm font-medium">
                Sort by
              </label>
              <select
                id="history-sort"
                name="sort"
                defaultValue={filters.sort}
                className="rounded-input border-input bg-background focus-visible:ring-ring h-10 w-full border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
              >
                <option value="newest">Most recently completed</option>
                <option value="oldest">Oldest completed</option>
              </select>
            </div>
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-5">
              <Button type="submit" className="min-h-11">
                Apply filters
              </Button>
              <Button
                variant="outline"
                className="min-h-11"
                render={<Link href="/completed-history" />}
              >
                Clear
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {error ? (
        <Card>
          <EmptyState
            title="Completed history couldn't be loaded"
            description={error}
          />
        </Card>
      ) : !history || history.total === 0 ? (
        <Card>
          <EmptyState
            title={
              filters.q || filters.from || filters.to
                ? "No matching completions"
                : "No completed tasks yet"
            }
            description={
              filters.q || filters.from || filters.to
                ? "Try changing the title search or completion date range."
                : "Completed task records will appear here and remain available if a task is reopened or deleted."
            }
          />
        </Card>
      ) : (
        <>
          <p className="text-muted-foreground text-sm" role="status">
            {history.total} completion{history.total === 1 ? "" : "s"}
          </p>
          <ol className="space-y-3" aria-label="Completed task history">
            {history.completions.map((completion) => (
              <li key={completion.id}>
                <Card>
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                    <div className="min-w-0 space-y-1">
                      <h2 className="font-medium break-words">
                        {completion.title}
                      </h2>
                      {completion.description && (
                        <p className="text-muted-foreground text-sm leading-6 whitespace-pre-wrap">
                          {completion.description}
                        </p>
                      )}
                      <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs">
                        <span>
                          Completed {formatCompletedAt(completion.completedAt)}
                        </span>
                        {completion.dueDate && (
                          <span>Original due date {completion.dueDate}</span>
                        )}
                        {completion.estimatedDuration !== null && (
                          <span>
                            {completion.estimatedDuration} min estimate
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Badge
                        variant={
                          completion.priority === "high"
                            ? "destructive"
                            : completion.priority === "medium"
                              ? "warning"
                              : "secondary"
                        }
                      >
                        {completion.priority} priority
                      </Badge>
                      <Badge variant="success">Completed</Badge>
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ol>
          {history.pageCount > 1 && (
            <nav
              aria-label="Completed task history pages"
              className="flex items-center justify-between gap-3"
            >
              {history.page > 1 ? (
                <Button
                  variant="outline"
                  className="min-h-11"
                  render={<Link href={pageHref(filters, history.page - 1)} />}
                >
                  Previous page
                </Button>
              ) : (
                <span />
              )}
              <span className="text-muted-foreground text-sm">
                Page {history.page} of {history.pageCount}
              </span>
              {history.page < history.pageCount ? (
                <Button
                  variant="outline"
                  className="min-h-11"
                  render={<Link href={pageHref(filters, history.page + 1)} />}
                >
                  Next page
                </Button>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </section>
  );
}
