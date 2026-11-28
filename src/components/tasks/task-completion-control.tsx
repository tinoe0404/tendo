"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, RotateCcw } from "lucide-react";
import { setTaskCompletionAction } from "@/app/actions/tasks";
import { Button } from "@/components/ui/button";

export function TaskCompletionControl({
  taskId,
  title,
  completed,
  onChanged,
}: {
  taskId: string;
  title: string;
  completed: boolean;
  onChanged: (title: string, completed: boolean) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function handleChange() {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await setTaskCompletionAction(taskId, !completed);

        if (!result.ok) {
          setError(result.error);
          return;
        }

        onChanged(title, !completed);
        router.refresh();
      } catch {
        setError("We couldn't update that task. Please try again.");
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant={completed ? "secondary" : "outline"}
        className="min-h-11"
        disabled={pending}
        aria-label={`${completed ? "Reopen" : "Complete"} task: ${title}`}
        onClick={handleChange}
      >
        {completed ? (
          <RotateCcw aria-hidden="true" />
        ) : (
          <Check aria-hidden="true" />
        )}
        {pending
          ? completed
            ? "Reopening..."
            : "Completing..."
          : completed
            ? "Reopen"
            : "Complete"}
      </Button>
      {error && (
        <p role="alert" className="text-destructive max-w-48 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
