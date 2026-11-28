import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Circle,
  CircleCheck,
  Clock3,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

type DashboardTaskPreview = {
  id: string;
  title: string;
  priority: "low" | "medium" | "high";
  estimatedDuration: number | null;
  planStatus: "planned" | "completed" | "skipped";
};

function TaskPreviewItem({ task }: { task: DashboardTaskPreview }) {
  const StatusIcon = task.planStatus === "completed" ? CircleCheck : Circle;
  const priorityVariant =
    task.priority === "high"
      ? "destructive"
      : task.priority === "medium"
        ? "warning"
        : "secondary";
  const statusLabel =
    task.planStatus === "completed"
      ? "Completed"
      : task.planStatus === "skipped"
        ? "Skipped"
        : "Planned";

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b py-4 last:border-b-0">
      <div className="flex min-w-0 items-center gap-3">
        <StatusIcon
          aria-hidden="true"
          className={`size-5 shrink-0 ${
            task.planStatus === "completed"
              ? "text-success"
              : "text-muted-foreground"
          }`}
        />
        <span className="min-w-0 text-sm font-medium break-words">
          {task.title}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-8 sm:pl-0">
        <Badge variant={priorityVariant}>{task.priority}</Badge>
        {task.estimatedDuration !== null && (
          <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
            <Clock3 aria-hidden="true" className="size-3.5" />
            {task.estimatedDuration} min
          </span>
        )}
        <Badge
          variant={task.planStatus === "completed" ? "success" : "outline"}
        >
          {statusLabel}
        </Badge>
      </div>
    </li>
  );
}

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

export function TodayTasksPreview({
  tasks,
}: {
  tasks: readonly DashboardTaskPreview[] | null;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div className="space-y-1">
          <CardTitle className="text-base font-semibold">
            Today&apos;s tasks
          </CardTitle>
          <p className="text-muted-foreground text-sm">Your plan for the day</p>
        </div>
        <SectionLink href="/today">View Today</SectionLink>
      </CardHeader>
      <CardContent className="pb-4">
        {tasks === null ? (
          <EmptyState
            icon={<CalendarDays />}
            title="Today's plan isn't connected yet"
            description="Task titles, priorities, durations, and completion status will appear here when daily planning is available."
          />
        ) : tasks.length === 0 ? (
          <EmptyState
            icon={<CalendarDays />}
            title="No tasks planned for today"
            description="Visit Today to see your daily plan and decide what to work on."
            action={<SectionLink href="/today">Go to Today</SectionLink>}
          />
        ) : (
          <ul aria-label="Today's planned tasks">
            {tasks.map((task) => (
              <TaskPreviewItem key={task.id} task={task} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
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
