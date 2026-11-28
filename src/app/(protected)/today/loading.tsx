import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function TodayLoading() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading today"
      className="mx-auto max-w-4xl space-y-8"
    >
      <header className="space-y-2">
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-5 w-56" />
      </header>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <Card key={item}>
            <CardContent className="space-y-3 p-5">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-8 w-12" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="space-y-3 p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-4 w-48" />
        </CardContent>
      </Card>
      <ul className="space-y-3">
        {[0, 1, 2].map((item) => (
          <li key={item}>
            <Card>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-3">
                  <Skeleton className="h-5 w-56 max-w-full" />
                  <Skeleton className="h-5 w-40" />
                </div>
                <Skeleton className="h-11 w-full sm:w-28" />
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
