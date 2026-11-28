"use client";

import { useEffect } from "react";
import {
  claimBrowserNotificationsAction,
  finishBrowserNotificationAction,
} from "@/app/actions/notifications";

export function BrowserNotificationMonitor({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (
      !enabled ||
      typeof window === "undefined" ||
      !("Notification" in window)
    ) {
      return;
    }

    let active = true;

    async function checkForNotifications() {
      if (Notification.permission !== "granted") {
        return;
      }

      const result = await claimBrowserNotificationsAction();

      if (!active || !result.ok) {
        return;
      }

      for (const notification of result.notifications) {
        if (!active) {
          return;
        }

        try {
          new Notification(notification.title, {
            body: notification.message,
            tag: notification.id,
          });
          await finishBrowserNotificationAction(notification.id, true);
        } catch {
          await finishBrowserNotificationAction(notification.id, false);
        }
      }
    }

    void checkForNotifications().catch(() => {
      console.error("Browser notification check failed.");
    });
    const intervalId = window.setInterval(() => {
      void checkForNotifications().catch(() => {
        console.error("Browser notification check failed.");
      });
    }, 60_000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [enabled]);

  return null;
}
