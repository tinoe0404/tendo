import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function PlanHistoryLoading() {
  return (
    <section aria-busy="true" className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-full max-w-2xl" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="order-2 space-y-4 lg:order-1">
          <Card>
            <CardContent className="space-y-3 p-5">
              <Skeleton className="h-5 w-56" />
              <Skeleton className="h-24 w-full" />
            </CardContent>
          </Card>
          {[0, 1, 2].map((item) => (
            <Card key={item}>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card className="order-1 h-fit lg:order-2">
          <CardContent className="space-y-3 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
