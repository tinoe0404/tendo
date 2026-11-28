"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createTaskAction } from "@/app/actions/tasks";
import { Button } from "@/components/ui/button";
import { TaskFormFields } from "./task-form-fields";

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
      <TaskFormFields idPrefix="create-task" />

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
