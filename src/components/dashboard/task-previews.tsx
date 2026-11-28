import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

function SectionLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="text-primary focus-visible:ring-ring inline-flex min-h-10 items-center gap-1 rounded-md text-sm font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
    >
      {children}
      <ArrowRight aria-hidden="true" className="size-4" />
    </Link>
  );
}

function TaskWindowCard({
  title,
  description,
  href,
  icon,
  available,
}: {
  title: string;
  description: string;
  href: string;
  icon: ReactNode;
  available: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent className="pb-4">
        <EmptyState
          className="py-8"
          title={
            available
              ? `No ${title.toLowerCase()} tasks`
              : `${title} tasks aren't available yet`
          }
          description={description}
          action={<SectionLink href={href}>View {title}</SectionLink>}
        />
      </CardContent>
    </Card>
  );
}

export function UpcomingOverduePreview() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-1">
      <TaskWindowCard
        title="Upcoming"
        description="Future task details will appear here once task data is connected."
        href="/upcoming"
        icon={
          <CalendarDays
            aria-hidden="true"
            className="text-muted-foreground size-4 shrink-0"
          />
        }
        available={false}
      />
      <TaskWindowCard
        title="Overdue"
        description="Overdue work will appear here once task data is connected."
        href="/upcoming"
        icon={
          <Clock3
            aria-hidden="true"
            className="text-muted-foreground size-4 shrink-0"
          />
        }
        available={false}
      />
    </div>
  );
}
