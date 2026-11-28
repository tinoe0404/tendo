"use server";

import { z } from "zod";
import { getCurrentSession } from "@/auth/session";
import {
  claimPendingBrowserDeliveries,
  finishBrowserDeliveryForUser,
  getNotificationPreferencesForUser,
  saveNotificationPreferencesForUser,
} from "@/db/queries/notifications";
import { notificationPreferencesSchema } from "@/schemas/notifications";
import { logTaskFailure } from "@/tasks/log";
import { getLocalDateTime } from "@/notifications/schedule";

type SettingsActionResult = { ok: true } | { ok: false; error: string };

export async function saveNotificationPreferencesAction(
  input: unknown,
): Promise<SettingsActionResult> {
  const parsed = notificationPreferencesSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Check the notification settings and try again.",
    };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return {
        ok: false,
        error: "Sign in to update notification settings.",
      };
    }

    await saveNotificationPreferencesForUser(session.user.id, parsed.data);
    return { ok: true };
  } catch (error) {
    logTaskFailure("notification-preferences-save", error);
    return {
      ok: false,
      error: "Notification settings couldn't be saved. Please try again.",
    };
  }
}

export async function claimBrowserNotificationsAction(): Promise<
  | {
      ok: true;
      notifications: Array<{ id: string; title: string; message: string }>;
    }
  | { ok: false; error: string }
> {
  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to receive browser reminders." };
    }

    const preferences = await getNotificationPreferencesForUser(
      session.user.id,
    );

    if (!preferences.enabled || !preferences.browserEnabled) {
      return { ok: true, notifications: [] };
    }

    const { date } = getLocalDateTime(new Date(), preferences.timeZone);
    const notifications = await claimPendingBrowserDeliveries(
      session.user.id,
      date,
    );

    return {
      ok: true,
      notifications: notifications.map((notification) => ({
        id: notification.id,
        title: notification.taskTitle,
        message: notification.message,
      })),
    };
  } catch (error) {
    logTaskFailure("browser-notifications-claim", error);
    return {
      ok: false,
      error: "Browser reminders couldn't be loaded.",
    };
  }
}

export async function finishBrowserNotificationAction(
  deliveryId: string,
  delivered: boolean,
): Promise<SettingsActionResult> {
  const parsedInput = z
    .object({ deliveryId: z.uuid(), delivered: z.boolean() })
    .safeParse({ deliveryId, delivered });

  if (!parsedInput.success) {
    return { ok: false, error: "The notification ID is invalid." };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to update this notification." };
    }

    const updated = await finishBrowserDeliveryForUser(
      session.user.id,
      parsedInput.data.deliveryId,
      parsedInput.data.delivered,
    );

    if (!updated) {
      return {
        ok: false,
        error: "This notification is no longer available.",
      };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("browser-notification-finish", error);
    return {
      ok: false,
      error: "This notification couldn't be updated.",
    };
  }
}
