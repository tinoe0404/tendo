"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { TaskCreateForm } from "./task-create-form";

export function QuickAddTaskDialog({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [createdTitle, setCreatedTitle] = useState<string>();
  const [formKey, setFormKey] = useState(0);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);

    if (nextOpen) {
      setCreatedTitle(undefined);
    }
  }

  function handleCreated(title: string) {
    setOpen(false);
    setCreatedTitle(title);
    setFormKey((key) => key + 1);
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger
          render={
            <Button className={className}>
              <Plus aria-hidden="true" />
              Add a task
            </Button>
          }
        />
        <DialogContent>
          <DialogHeader className="pr-8">
            <DialogTitle>Add a task</DialogTitle>
            <DialogDescription>
              Start with a title. Add optional details whenever you need them.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-6">
            <TaskCreateForm key={formKey} onCreated={handleCreated} />
          </div>
        </DialogContent>
      </Dialog>
      {createdTitle && (
        <p role="status" className="text-success max-w-sm text-sm">
          <span className="font-medium break-words">{createdTitle}</span> added.{" "}
          <Link
            href="/tasks"
            className="font-medium underline underline-offset-4"
          >
            View My Tasks
          </Link>
        </p>
      )}
    </div>
  );
}
