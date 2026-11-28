"use client";

import { Button } from "@/components/ui/button";

export default function NotificationSettingsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="space-y-4" role="alert">
      <h1 className="text-2xl font-semibold tracking-tight">
        Notification settings unavailable
      </h1>
      <p className="text-muted-foreground text-sm">
        We couldn’t load your notification settings. Please try again.
      </p>
      <Button type="button" onClick={reset}>
        Try again
      </Button>
    </section>
  );
}
