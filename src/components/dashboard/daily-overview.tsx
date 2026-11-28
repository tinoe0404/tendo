import { CircleCheck, ListTodo, Timer, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const overviewItems: {
  label: string;
  detail: string;
  icon: LucideIcon;
}[] = [
  {
    label: "Planned",
    detail: "Today's plan will be available in a later phase.",
    icon: ListTodo,
  },
  {
    label: "Completed",
    detail: "Completion counts will use today's planned tasks.",
    icon: CircleCheck,
  },
  {
    label: "Remaining",
    detail: "Unfinished planned tasks will appear here.",
    icon: Timer,
  },
];

export function DailyOverview() {
  return (
    <section aria-labelledby="daily-overview-title" className="space-y-4">
      <div className="space-y-1">
        <h2
          id="daily-overview-title"
          className="text-lg font-semibold tracking-tight"
        >
          Daily overview
        </h2>
        <p className="text-muted-foreground text-sm">
          Task and planning data isn&apos;t connected yet. Counts are
          intentionally unavailable.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {overviewItems.map(({ label, detail, icon: Icon }) => (
          <Card key={label} className="min-w-0">
            <CardHeader className="flex-row items-center justify-between gap-3">
              <CardTitle className="text-muted-foreground text-sm font-medium">
                {label}
              </CardTitle>
              <Icon
                aria-hidden="true"
                className="text-muted-foreground size-4 shrink-0"
              />
            </CardHeader>
            <CardContent className="space-y-2 pb-4">
              <p
                aria-label={`${label} count not available yet`}
                className="text-3xl leading-none font-semibold tracking-tight"
              >
                <span aria-hidden="true">—</span>
              </p>
              <p className="text-muted-foreground text-xs leading-5">
                {detail}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">Today&apos;s progress</h3>
            <span className="text-muted-foreground text-xs">
              Available with daily planning
            </span>
          </div>
          <div
            aria-hidden="true"
            className="bg-muted h-2 w-full overflow-hidden rounded-full"
          >
            <div className="bg-primary h-full w-0 rounded-full" />
          </div>
          <p className="text-muted-foreground text-xs leading-5">
            Progress will appear when a daily plan can be created.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
