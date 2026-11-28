"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function QuickAddTaskDialog() {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button size="lg" className="w-full shrink-0 sm:w-auto">
            <Plus aria-hidden="true" />
            Add a task
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a task</DialogTitle>
          <DialogDescription>
            Task capture is planned for the next phase. Nothing entered here
            will be saved.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="quick-task-title">Task title</Label>
            <Input
              id="quick-task-title"
              disabled
              placeholder="What needs to get done?"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="quick-task-description">Description</Label>
            <Textarea
              id="quick-task-description"
              disabled
              placeholder="Add a few details (optional)"
            />
          </div>
        </div>
        <DialogFooter className="mt-6">
          <Button type="button" disabled>
            Save task — coming later
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
