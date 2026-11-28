"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveNotificationPreferencesAction } from "@/app/actions/notifications";
import type { NotificationPreferencesInput } from "@/schemas/notifications";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type HistoryEntry = {
  id: string;
  taskTitle: string;
  message: string;
  reminderDate: string;
  scheduledAt: Date;
  channel: "browser" | "email";
  status: "pending" | "sending" | "sent" | "failed" | "cancelled";
  failureReason: string | null;
  createdAt: Date;
  sentAt: Date | null;
  scheduledAtLabel: string;
  createdAtLabel: string;
};

function getBrowserPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }

  return Notification.permission;
}

function subscribeToBrowserPermission(onChange: () => void) {
  if (
    typeof navigator === "undefined" ||
    !navigator.permissions?.query ||
    !("Notification" in window)
  ) {
    return () => {};
  }

  let active = true;
  let permissionStatus: PermissionStatus | undefined;

  void navigator.permissions
    .query({ name: "notifications" })
    .then((status) => {
      if (!active) {
        return;
      }

      permissionStatus = status;
      permissionStatus.addEventListener("change", onChange);
    })
    .catch(() => {
      console.error("Browser permission status subscription failed.");
    });

  return () => {
    active = false;
    permissionStatus?.removeEventListener("change", onChange);
  };
}

function PreferenceCheckbox({
  id,
  label,
  description,
  checked,
  disabled,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-3">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
      <div className="space-y-1">
        <Label htmlFor={id} className="cursor-pointer text-sm font-medium">
          {label}
        </Label>
        {description && (
          <p className="text-muted-foreground text-sm leading-5">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

function getStatusLabel(status: HistoryEntry["status"], channel: string) {
  if (status === "sent" && channel === "email") {
    return "Accepted by SMTP relay";
  }

  if (status === "sent") {
    return "Shown by browser";
  }

  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function NotificationSettings({
  initialPreferences,
  history,
}: {
  initialPreferences: NotificationPreferencesInput;
  history: HistoryEntry[];
}) {
  const [preferences, setPreferences] = useState(initialPreferences);
  const permission = useSyncExternalStore(
    subscribeToBrowserPermission,
    getBrowserPermission,
    () => "unsupported",
  );
  const [, refreshPermission] = useState(0);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState("");
  const router = useRouter();

  function updatePreference<K extends keyof NotificationPreferencesInput>(
    key: K,
    value: NotificationPreferencesInput[K],
  ) {
    setPreferences((current) => ({ ...current, [key]: value }));
    setFeedback("");
  }

  async function setBrowserNotificationsEnabled(enabled: boolean) {
    if (!enabled) {
      updatePreference("browserEnabled", false);
      return;
    }

    if (!("Notification" in window)) {
      setFeedback("This browser does not support browser notifications.");
      return;
    }

    if (Notification.permission === "denied") {
      setFeedback(
        "Browser notifications are blocked. Change this site’s permission in your browser settings.",
      );
      return;
    }

    try {
      const result = await Notification.requestPermission();
      refreshPermission((version) => version + 1);

      if (result === "granted") {
        updatePreference("browserEnabled", true);
      } else {
        updatePreference("browserEnabled", false);
        setFeedback(
          result === "denied"
            ? "Permission was denied. Change this site's permission in your browser settings to enable browser notifications."
            : "Browser notification permission was not granted.",
        );
      }
    } catch {
      updatePreference("browserEnabled", false);
      setFeedback("The browser could not request notification permission.");
    }
  }

  function useDeviceTimeZone() {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    updatePreference("timeZone", timeZone);
  }

  function saveSettings() {
    startTransition(async () => {
      const result = await saveNotificationPreferencesAction(preferences);

      if (result.ok) {
        setFeedback("Notification settings saved.");
        router.refresh();
      } else {
        setFeedback(result.error);
      }
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Notification preferences</CardTitle>
          <p className="text-muted-foreground text-sm leading-6">
            Choose whether Tendo may remind you about upcoming tasks and your
            confirmed plan. Browser reminders require Tendo to be open in a
            browser; email reminders are processed on the server.
          </p>
        </CardHeader>
        <CardContent className="space-y-7">
          <PreferenceCheckbox
            id="notifications-enabled"
            label="Enable notifications"
            description="Turn off all reminders without losing your settings."
            checked={preferences.enabled}
            onCheckedChange={(checked) => updatePreference("enabled", checked)}
          />

          <div className="grid gap-6 border-t pt-6 sm:grid-cols-2">
            <div className="space-y-4">
              <h2 className="text-sm font-semibold">Delivery channels</h2>
              <PreferenceCheckbox
                id="browser-notifications"
                label="Browser notifications"
                description={`Permission status: ${permission}. Permission is requested only when you enable this option.`}
                checked={preferences.browserEnabled}
                disabled={!preferences.enabled}
                onCheckedChange={(checked) => {
                  void setBrowserNotificationsEnabled(checked);
                }}
              />
              <PreferenceCheckbox
                id="email-notifications"
                label="Email reminders"
                description="Sent to your registered account email address."
                checked={preferences.emailEnabled}
                disabled={!preferences.enabled}
                onCheckedChange={(checked) =>
                  updatePreference("emailEnabled", checked)
                }
              />
              <p className="text-muted-foreground text-xs leading-5">
                Email is marked accepted only when the SMTP relay accepts it;
                that does not confirm delivery to the inbox.
              </p>
            </div>

            <div className="space-y-4">
              <h2 className="text-sm font-semibold">Reminders</h2>
              <PreferenceCheckbox
                id="due-date-reminders"
                label="Upcoming due dates"
                checked={preferences.dueDateReminders}
                disabled={!preferences.enabled}
                onCheckedChange={(checked) =>
                  updatePreference("dueDateReminders", checked)
                }
              />
              <div className="max-w-sm space-y-2 pl-7">
                <Label htmlFor="due-date-lead">Remind me</Label>
                <Select
                  value={String(preferences.dueDateLeadDays)}
                  onValueChange={(value) => {
                    if (value === "0" || value === "1" || value === "3") {
                      updatePreference(
                        "dueDateLeadDays",
                        value === "0" ? 0 : value === "1" ? 1 : 3,
                      );
                    }
                  }}
                  disabled={
                    !preferences.enabled || !preferences.dueDateReminders
                  }
                >
                  <SelectTrigger id="due-date-lead">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">On the due date</SelectItem>
                    <SelectItem value="1">1 day before</SelectItem>
                    <SelectItem value="3">3 days before</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <PreferenceCheckbox
                id="planned-task-reminders"
                label="Tasks in today’s confirmed plan"
                checked={preferences.plannedTaskReminders}
                disabled={!preferences.enabled}
                onCheckedChange={(checked) =>
                  updatePreference("plannedTaskReminders", checked)
                }
              />
              <PreferenceCheckbox
                id="overdue-reminders"
                label="Overdue tasks"
                description="Remind me once each day while an eligible task remains overdue."
                checked={preferences.overdueReminders}
                disabled={!preferences.enabled}
                onCheckedChange={(checked) =>
                  updatePreference("overdueReminders", checked)
                }
              />
            </div>
          </div>

          <div className="grid gap-4 border-t pt-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="daily-reminder-time">Daily reminder time</Label>
              <Input
                id="daily-reminder-time"
                type="time"
                value={preferences.dailyReminderTime}
                disabled={!preferences.enabled}
                onChange={(event) =>
                  updatePreference("dailyReminderTime", event.target.value)
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notification-time-zone">Time zone</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="notification-time-zone"
                  value={preferences.timeZone}
                  disabled={!preferences.enabled}
                  onChange={(event) =>
                    updatePreference("timeZone", event.target.value)
                  }
                  placeholder="America/Los_Angeles"
                  autoComplete="off"
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={!preferences.enabled}
                  onClick={useDeviceTimeZone}
                >
                  Use device
                </Button>
              </div>
              <p className="text-muted-foreground text-xs leading-5">
                Use an IANA time zone, such as America/Los_Angeles. Daylight
                saving changes are handled by the selected time zone.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t pt-6 sm:flex-row sm:items-center">
            <Button type="button" disabled={isPending} onClick={saveSettings}>
              {isPending ? "Saving settings..." : "Save notification settings"}
            </Button>
            <p aria-live="polite" role="status" className="text-sm">
              {feedback}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notification history</CardTitle>
          <p className="text-muted-foreground text-sm">
            Recent reminder attempts for your account.
          </p>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-muted-foreground py-4 text-sm">
              No reminders have been scheduled yet.
            </p>
          ) : (
            <ul className="divide-border divide-y">
              {history.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-muted-foreground text-xs">
                      Task reminder
                    </p>
                    <p className="truncate text-sm font-medium">
                      {entry.taskTitle}
                    </p>
                    <p className="text-muted-foreground text-sm">
                      {entry.message}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      Scheduled{" "}
                      <time dateTime={entry.scheduledAt.toISOString()}>
                        {entry.scheduledAtLabel}
                      </time>
                    </p>
                    <p className="text-muted-foreground text-xs">
                      Created{" "}
                      <time dateTime={entry.createdAt.toISOString()}>
                        {entry.createdAtLabel}
                      </time>
                    </p>
                    {entry.failureReason && (
                      <p className="text-destructive text-xs">
                        {entry.failureReason}
                      </p>
                    )}
                  </div>
                  <div className="text-muted-foreground flex shrink-0 gap-2 text-xs">
                    <span className="capitalize">{entry.channel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getStatusLabel(entry.status, entry.channel)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
