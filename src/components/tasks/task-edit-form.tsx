"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { updateTaskAction } from "@/app/actions/tasks";
import type { listActiveTasksForUser } from "@/db/queries/tasks";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { TaskFormFields } from "./task-form-fields";

type ActiveTask = Awaited<ReturnType<typeof listActiveTasksForUser>>[number];

export function TaskEditForm({
  task,
  onSaved,
  onCancel,
  onPendingChange,
}: {
  task: ActiveTask;
  onSaved: () => void;
  onCancel: () => void;
  onPendingChange: (pending: boolean) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);

    const formData = new FormData(event.currentTarget);
    onPendingChange(true);
    startTransition(async () => {
      try {
        const result = await updateTaskAction(formData);

        if (!result.ok) {
          setError(result.error);
          return;
        }

        router.refresh();
        onSaved();
      } catch {
        setError("We couldn't update that task. Please try again.");
      } finally {
        onPendingChange(false);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <input type="hidden" name="taskId" value={task.id} />
      <TaskFormFields
        idPrefix={`edit-${task.id}`}
        defaultValues={{
          title: task.title,
          description: task.description,
          priority: task.priority,
          dueDate: task.dueDate,
          estimatedDuration: task.estimatedDuration,
        }}
        detailsOpen
        disabled={pending}
      />
      {error && (
        <p
          role="alert"
          className="border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-3 py-2 text-sm"
        >
          {error}
        </p>
      )}
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={pending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : "Save changes"}
        </Button>
      </DialogFooter>
    </form>
  );
}
