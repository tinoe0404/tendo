"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { deleteTaskAction } from "@/app/actions/tasks";
import type { listActiveTasksForUser } from "@/db/queries/tasks";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { TaskEditForm } from "./task-edit-form";
import { TaskRescheduleDialog } from "./task-reschedule-dialog";

type ActiveTask = Awaited<ReturnType<typeof listActiveTasksForUser>>[number];

export function TaskActions({
  task,
  todayDate,
  onDeleted,
}: {
  task: ActiveTask;
  todayDate?: string;
  onDeleted: (title: string) => void;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editFormKey, setEditFormKey] = useState(0);
  const [editPending, setEditPending] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const [deletePending, startDeleteTransition] = useTransition();
  const [status, setStatus] = useState<string>();

  function handleEditOpenChange(open: boolean) {
    if (editPending) {
      return;
    }

    setEditOpen(open);

    if (open) {
      setStatus(undefined);
      setEditFormKey((key) => key + 1);
    }
  }

  function handleDeleteOpenChange(open: boolean) {
    if (deletePending) {
      return;
    }

    setDeleteOpen(open);

    if (open) {
      setDeleteError(undefined);
      setStatus(undefined);
    }
  }

  function handleDelete() {
    setDeleteError(undefined);
    startDeleteTransition(async () => {
      try {
        const result = await deleteTaskAction(task.id);

        if (!result.ok) {
          setDeleteError(result.error);
          return;
        }

        setDeleteOpen(false);
        onDeleted(task.title);
        router.refresh();
      } catch {
        setDeleteError("We couldn't delete that task. Please try again.");
      }
    });
  }

  function handleSaved() {
    setEditOpen(false);
    setStatus("Task updated.");
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {todayDate && (
        <TaskRescheduleDialog
          task={task}
          todayDate={todayDate}
          onSaved={() => {
            setStatus("Due date updated.");
            router.refresh();
          }}
        />
      )}
      <Dialog open={editOpen} onOpenChange={handleEditOpenChange}>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              aria-label={`Edit ${task.title}`}
            >
              <Pencil aria-hidden="true" />
              Edit
            </Button>
          }
        />
        <DialogContent>
          <DialogHeader className="pr-8">
            <DialogTitle>Edit task</DialogTitle>
            <DialogDescription className="break-words">
              Update the details for: {task.title}.
            </DialogDescription>
          </DialogHeader>
          <TaskEditForm
            key={editFormKey}
            task={task}
            onSaved={handleSaved}
            onCancel={() => setEditOpen(false)}
            onPendingChange={setEditPending}
          />
        </DialogContent>
      </Dialog>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="text-destructive hover:bg-destructive/5 min-h-11"
        aria-label={`Delete ${task.title}`}
        onClick={() => handleDeleteOpenChange(true)}
      >
        <Trash2 aria-hidden="true" />
        Delete
      </Button>

      <ConfirmationDialog
        open={deleteOpen}
        onOpenChange={handleDeleteOpenChange}
        title="Delete task permanently?"
        description={`"${task.title}" will be permanently deleted. Any daily-plan entries that reference it will also be removed. This can't be undone.`}
        confirmLabel="Delete permanently"
        destructive
        pending={deletePending}
        pendingLabel="Deleting..."
        error={deleteError}
        closeOnConfirm={false}
        onConfirm={handleDelete}
      />
      {status && (
        <span role="status" className="text-success text-sm">
          {status}
        </span>
      )}
    </div>
  );
}
