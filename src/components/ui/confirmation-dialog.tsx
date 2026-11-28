"use client";

import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

type ConfirmationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  pending?: boolean;
  pendingLabel?: string;
  error?: string;
  closeOnConfirm?: boolean;
  onConfirm: () => void;
};

export function ConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  pending = false,
  pendingLabel = "Working...",
  error,
  closeOnConfirm = true,
  onConfirm,
}: ConfirmationDialogProps) {
  function handleConfirm() {
    if (pending) {
      return;
    }

    onConfirm();

    if (closeOnConfirm) {
      onOpenChange(false);
    }
  }

  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Backdrop className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/40 transition-opacity duration-150 motion-reduce:animate-none" />
        <AlertDialogPrimitive.Viewport className="p-page fixed inset-0 z-50 flex items-center justify-center overflow-y-auto">
          <AlertDialogPrimitive.Popup className="rounded-card bg-card text-card-foreground data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 w-full max-w-md border p-6 shadow-lg outline-none motion-reduce:animate-none">
            <div className="space-y-2">
              <AlertDialogPrimitive.Title className="text-lg leading-snug font-semibold tracking-tight">
                {title}
              </AlertDialogPrimitive.Title>
              <AlertDialogPrimitive.Description className="text-muted-foreground text-sm leading-6 break-words">
                {description}
              </AlertDialogPrimitive.Description>
            </div>
            {error && (
              <p
                role="alert"
                className="border-destructive/30 bg-destructive/5 text-destructive mt-4 rounded-md border px-3 py-2 text-sm"
              >
                {error}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={pending}
              >
                {cancelLabel}
              </Button>
              <Button
                type="button"
                variant={destructive ? "destructive" : "default"}
                className={cn(!destructive && "min-w-24")}
                disabled={pending}
                onClick={handleConfirm}
              >
                {pending ? pendingLabel : confirmLabel}
              </Button>
            </div>
          </AlertDialogPrimitive.Popup>
        </AlertDialogPrimitive.Viewport>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
