"use client";

import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  taskPriorities,
} from "@/schemas/task";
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

export type TaskFormValues = {
  title?: string;
  description?: string | null;
  priority?: (typeof taskPriorities)[number];
  dueDate?: string | null;
  estimatedDuration?: number | null;
};

export function TaskFormFields({
  idPrefix,
  defaultValues,
  detailsOpen = false,
  disabled = false,
}: {
  idPrefix: string;
  defaultValues?: TaskFormValues;
  detailsOpen?: boolean;
  disabled?: boolean;
}) {
  const titleId = `${idPrefix}-title`;
  const descriptionId = `${idPrefix}-description`;
  const priorityId = `${idPrefix}-priority`;
  const dueDateId = `${idPrefix}-due-date`;
  const durationId = `${idPrefix}-estimated-duration`;

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={titleId}>Title</Label>
        <Input
          id={titleId}
          name="title"
          placeholder="What needs to get done?"
          autoComplete="off"
          maxLength={TASK_TITLE_MAX_LENGTH}
          defaultValue={defaultValues?.title ?? ""}
          required
          disabled={disabled}
        />
      </div>

      <details open={detailsOpen} className="border-border rounded-lg border">
        <summary className="focus-visible:outline-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm font-medium focus-visible:outline-2">
          <span>Details (optional)</span>
          <span className="text-muted-foreground text-xs font-normal">
            Priority, due date, duration
          </span>
        </summary>
        <div className="border-border space-y-4 border-t p-3">
          <div className="space-y-2">
            <Label htmlFor={descriptionId}>Description</Label>
            <Textarea
              id={descriptionId}
              name="description"
              placeholder="Add a few useful details"
              maxLength={TASK_DESCRIPTION_MAX_LENGTH}
              defaultValue={defaultValues?.description ?? ""}
              disabled={disabled}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={priorityId}>Priority</Label>
            <Select
              name="priority"
              defaultValue={defaultValues?.priority ?? "medium"}
              disabled={disabled}
            >
              <SelectTrigger id={priorityId}>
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
              <Label htmlFor={dueDateId}>Due date</Label>
              <Input
                id={dueDateId}
                name="dueDate"
                type="date"
                defaultValue={defaultValues?.dueDate ?? ""}
                disabled={disabled}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={durationId}>Estimated duration</Label>
              <div className="relative">
                <Input
                  id={durationId}
                  name="estimatedDuration"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  aria-describedby={`${durationId}-hint`}
                  className="pr-14"
                  defaultValue={defaultValues?.estimatedDuration ?? ""}
                  disabled={disabled}
                />
                <span
                  id={`${durationId}-hint`}
                  className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs"
                >
                  minutes
                </span>
              </div>
            </div>
          </div>
        </div>
      </details>
    </>
  );
}
