"use client";

import { useEffect, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TaskInboxFilters } from "@/schemas/task";
import { getLocalDateString } from "@/tasks/dates";

export function TaskInboxControls({
  filters,
  appliedLocalDate,
}: {
  filters: TaskInboxFilters;
  appliedLocalDate?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (filters.due === "all") {
      return;
    }

    let requestedLocalDate: string | undefined;
    const synchronizeLocalDate = () => {
      const localDate = getLocalDateString();

      if (appliedLocalDate === localDate || requestedLocalDate === localDate) {
        return;
      }

      requestedLocalDate = localDate;
      const params = new URLSearchParams(window.location.search);
      params.set("localDate", localDate);
      router.replace(`/tasks?${params.toString()}`, { scroll: false });
    };

    synchronizeLocalDate();
    const timer = window.setInterval(synchronizeLocalDate, 60_000);
    window.addEventListener("focus", synchronizeLocalDate);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", synchronizeLocalDate);
    };
  }, [appliedLocalDate, filters.due, router]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const params = new URLSearchParams();

    for (const key of ["q", "priority", "due", "sort"] as const) {
      const value = formData.get(key);

      if (typeof value === "string" && value !== "") {
        params.set(key, value);
      }
    }

    if (formData.get("due") !== "all") {
      params.set("localDate", getLocalDateString());
    }

    const query = params.toString();
    startTransition(() => {
      router.push(query ? `/tasks?${query}` : "/tasks");
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-card bg-card grid gap-4 border p-4 sm:grid-cols-2 xl:grid-cols-[minmax(12rem,1.5fr)_repeat(3,minmax(9rem,1fr))_auto]"
    >
      <div className="space-y-2 sm:col-span-2 xl:col-span-1">
        <Label htmlFor="task-search">Search tasks</Label>
        <Input
          id="task-search"
          name="q"
          type="search"
          placeholder="Title or description"
          maxLength={100}
          defaultValue={filters.q}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-priority-filter">Priority</Label>
        <Select name="priority" defaultValue={filters.priority}>
          <SelectTrigger id="task-priority-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-due-filter">Due date</Label>
        <Select name="due" defaultValue={filters.due}>
          <SelectTrigger id="task-due-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All due dates</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
            <SelectItem value="today">Due today</SelectItem>
            <SelectItem value="upcoming">Upcoming</SelectItem>
            <SelectItem value="no-date">No due date</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-sort">Sort by</Label>
        <Select name="sort" defaultValue={filters.sort}>
          <SelectTrigger id="task-sort">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">Recently created</SelectItem>
            <SelectItem value="oldest">Oldest created</SelectItem>
            <SelectItem value="due-date">Due date (soonest first)</SelectItem>
            <SelectItem value="priority">Priority (high first)</SelectItem>
            <SelectItem value="duration">Duration (shortest first)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-end gap-3 sm:col-span-2 xl:col-span-1">
        <Button type="submit" disabled={pending} className="min-h-11 flex-1">
          {pending ? "Applying..." : "Apply"}
        </Button>
        <Link
          href="/tasks"
          className="text-muted-foreground focus-visible:ring-ring rounded-button hover:text-foreground inline-flex min-h-11 items-center px-2 text-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          Clear
        </Link>
      </div>
    </form>
  );
}
