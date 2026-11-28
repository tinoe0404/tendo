import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function TasksLoading() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading task inbox"
      className="mx-auto max-w-6xl space-y-8"
    >
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-5 w-64 max-w-full" />
        </div>
        <Skeleton className="h-11 w-32" />
      </div>
      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-5">
          <Skeleton className="h-16 sm:col-span-2 xl:col-span-1" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-11" />
        </CardContent>
      </Card>
      <ul className="space-y-3">
        {[0, 1, 2].map((item) => (
          <li key={item}>
            <Card>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-5 w-2/3 max-w-80" />
                <Skeleton className="h-4 w-1/3 max-w-48" />
                <Skeleton className="h-10 w-full sm:w-64" />
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
