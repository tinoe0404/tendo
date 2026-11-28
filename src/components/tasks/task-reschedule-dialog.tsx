"use client";

import { useState, useTransition, type FormEvent } from "react";
import { rescheduleTaskAction } from "@/app/actions/tasks";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import type { listActiveTasksForUser } from "@/db/queries/tasks";
import { isTaskOverdue } from "@/tasks/dates";

type ActiveTask = Awaited<ReturnType<typeof listActiveTasksForUser>>[number];

function formatDate(dateString: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${dateString}T00:00:00Z`));
}

export function TaskRescheduleDialog({
  task,
  todayDate,
  onSaved,
  allowNonOverdue = false,
}: {
  task: Pick<ActiveTask, "id" | "title" | "dueDate" | "status">;
  todayDate: string;
  onSaved: () => void;
  allowNonOverdue?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [newDueDate, setNewDueDate] = useState(todayDate);
  const [reviewedDate, setReviewedDate] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const overdue =
    task.dueDate !== null &&
    isTaskOverdue(task.dueDate, todayDate, task.status);
  const previousDate = task.dueDate ? formatDate(task.dueDate) : "no due date";

  if (!allowNonOverdue && !overdue) {
    return null;
  }

  function handleReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const selectedDate = formData.get("newDueDate");

    if (typeof selectedDate !== "string" || selectedDate < todayDate) {
      setError("Choose today or a future date.");
      return;
    }

    setError(undefined);
    setReviewedDate(selectedDate);
    setConfirmOpen(true);
  }

  function handleReschedule() {
    if (!reviewedDate) {
      setError("Choose a new due date before confirming.");
      return;
    }

    setError(undefined);
    startTransition(async () => {
      try {
        const result = await rescheduleTaskAction({
          taskId: task.id,
          dueDate: reviewedDate,
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }

        setConfirmOpen(false);
        setOpen(false);
        onSaved();
      } catch {
        setError("We couldn't update that due date. Please try again.");
      }
    });
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!pending) {
            setOpen(nextOpen);
            if (nextOpen) {
              setNewDueDate(todayDate);
              setError(undefined);
            }
          }
        }}
      >
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              aria-label={`${overdue ? "Reschedule overdue" : "Change due date for"} task: ${task.title}`}
            >
              {overdue ? "Reschedule" : "Change due date"}
            </Button>
          }
        />
        <DialogContent>
          <DialogHeader className="pr-8">
            <DialogTitle>
              {overdue ? "Reschedule overdue task" : "Change task due date"}
            </DialogTitle>
            <DialogDescription className="break-words">
              {overdue
                ? `${task.title} is overdue from ${previousDate}.`
                : task.dueDate
                  ? `Choose a new due date for ${task.title}.`
                  : `${task.title} has no due date yet.`}{" "}
              Choose a new due date, then confirm it. Close this dialog to keep
              the existing date.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReview} className="mt-5 space-y-4">
            <div className="space-y-2">
              <label
                htmlFor={`reschedule-${task.id}`}
                className="text-sm font-medium"
              >
                New due date
              </label>
              <Input
                id={`reschedule-${task.id}`}
                name="newDueDate"
                type="date"
                min={todayDate}
                required
                value={newDueDate}
                onChange={(event) => setNewDueDate(event.target.value)}
                disabled={pending}
              />
            </div>
            {error && !confirmOpen && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setOpen(false)}
                disabled={pending}
              >
                Keep current date
              </Button>
              <Button type="submit" className="min-h-11" disabled={pending}>
                Review date
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={(nextOpen) => {
          if (!pending) {
            setConfirmOpen(nextOpen);
            if (!nextOpen) {
              setError(undefined);
            }
          }
        }}
        title="Confirm new due date?"
        description={
          reviewedDate
            ? `Change ${task.title}'s due date from ${previousDate} to ${formatDate(reviewedDate)}. The existing task and its plan history will be preserved.`
            : "Choose a new due date to continue."
        }
        confirmLabel="Confirm reschedule"
        pending={pending}
        pendingLabel="Saving date..."
        error={error}
        closeOnConfirm={false}
        onConfirm={handleReschedule}
      />
    </>
  );
}
