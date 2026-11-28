"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createTaskAction } from "@/app/actions/tasks";
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
} from "@/schemas/task";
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
import { Textarea } from "@/components/ui/textarea";

export function TaskCreateForm({
  onCreated,
}: {
  onCreated: (title: string) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);

    const form = event.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const result = await createTaskAction(formData);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      form.reset();
      router.refresh();
      onCreated(result.task.title);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="task-title">Title</Label>
        <Input
          id="task-title"
          name="title"
          placeholder="What needs to get done?"
          autoComplete="off"
          maxLength={TASK_TITLE_MAX_LENGTH}
          required
        />
      </div>

      <details className="border-border rounded-lg border">
        <summary className="focus-visible:outline-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm font-medium focus-visible:outline-2">
          <span>Details (optional)</span>
          <span className="text-muted-foreground text-xs font-normal">
            Priority, due date, duration
          </span>
        </summary>
        <div className="border-border space-y-4 border-t p-3">
          <div className="space-y-2">
            <Label htmlFor="task-description">Description</Label>
            <Textarea
              id="task-description"
              name="description"
              placeholder="Add a few useful details"
              maxLength={TASK_DESCRIPTION_MAX_LENGTH}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="task-priority">Priority</Label>
            <Select name="priority" defaultValue="medium">
              <SelectTrigger id="task-priority">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="task-due-date">Due date</Label>
              <Input id="task-due-date" name="dueDate" type="date" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-estimated-duration">
                Estimated duration
              </Label>
              <div className="relative">
                <Input
                  id="task-estimated-duration"
                  name="estimatedDuration"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  aria-describedby="task-estimated-duration-hint"
                  className="pr-14"
                />
                <span
                  id="task-estimated-duration-hint"
                  className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs"
                >
                  minutes
                </span>
              </div>
            </div>
          </div>
        </div>
      </details>

      {error && (
        <p
          role="alert"
          className="border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-3 py-2 text-sm"
        >
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Creating task..." : "Create task"}
        </Button>
      </div>
    </form>
  );
}
