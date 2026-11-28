import "server-only";

import {
  cancelStaleNotificationDeliveries,
  claimPendingEmailDeliveries,
  finishEmailDelivery,
  insertNotificationDeliveries,
  listEnabledNotificationUsers,
  listReminderCandidatesForUser,
  REMINDER_CANDIDATE_PAGE_SIZE,
} from "@/db/queries/notifications";
import { logTaskFailure } from "@/tasks/log";
import {
  addDaysToDate,
  getLocalDateTime,
  isReminderWindowOpen,
} from "./schedule";
import { createTaskReminderEmailSender } from "./email";

const EMAIL_CONFIGURATION_FAILURE =
  "Email reminders could not be sent because SMTP is not configured.";
const EMAIL_DELIVERY_FAILURE =
  "The configured SMTP relay did not accept this email.";

export async function runScheduledNotifications(now = new Date()) {
  await cancelStaleNotificationDeliveries();
  const enabledUsers = await listEnabledNotificationUsers();
  let created = 0;

  for (const preferences of enabledUsers) {
    const localDateTime = getLocalDateTime(now, preferences.timeZone);

    if (
      !isReminderWindowOpen(
        localDateTime.minutesAfterMidnight,
        preferences.dailyReminderTime,
      )
    ) {
      continue;
    }

    const dueDate = addDaysToDate(
      localDateTime.date,
      preferences.dueDateLeadDays,
    );
    const channels = [
      ...(preferences.browserEnabled ? (["browser"] as const) : []),
      ...(preferences.emailEnabled ? (["email"] as const) : []),
    ];
    let afterTaskId: string | undefined;

    while (true) {
      const candidates = await listReminderCandidatesForUser(
        preferences.userId,
        localDateTime.date,
        dueDate,
        afterTaskId,
        preferences,
      );
      const records = candidates.flatMap((candidate) => {
        const reasons = [
          candidate.dueReminder
            ? candidate.dueDate === localDateTime.date
              ? "Due today"
              : `Due ${candidate.dueDate}`
            : null,
          candidate.overdueReminder ? "Overdue" : null,
          candidate.plannedReminder ? "On today's confirmed plan" : null,
        ].filter((reason): reason is string => reason !== null);

        if (reasons.length === 0) {
          return [];
        }

        const message = reasons.join(" · ");

        return channels.map((channel) => ({
          userId: preferences.userId,
          taskId: candidate.taskId,
          taskTitle: candidate.title,
          message,
          reminderDate: localDateTime.date,
          scheduledAt: now,
          channel,
          status: "pending" as const,
          dedupeKey: `${preferences.userId}:${candidate.taskId}:${localDateTime.date}:${channel}`,
        }));
      });

      created += await insertNotificationDeliveries(records);

      if (candidates.length < REMINDER_CANDIDATE_PAGE_SIZE) {
        break;
      }

      afterTaskId = candidates.at(-1)?.taskId;

      if (!afterTaskId) {
        throw new Error("The notification candidate page did not advance.");
      }
    }
  }

  const emailDeliveries = await claimPendingEmailDeliveries();

  if (emailDeliveries.length === 0) {
    return { created, emailProcessed: 0 };
  }

  let sender: ReturnType<typeof createTaskReminderEmailSender>;

  try {
    sender = createTaskReminderEmailSender();
  } catch (error) {
    logTaskFailure("notification-email-configuration", error);
    for (const delivery of emailDeliveries) {
      await finishEmailDelivery(
        delivery.id,
        false,
        EMAIL_CONFIGURATION_FAILURE,
      );
    }
    return { created, emailProcessed: emailDeliveries.length };
  }

  try {
    for (const delivery of emailDeliveries) {
      try {
        await sender.send({
          to: delivery.email,
          title: delivery.taskTitle,
          message: delivery.message,
        });
        await finishEmailDelivery(delivery.id, true);
      } catch (error) {
        logTaskFailure("notification-email-delivery", error);
        await finishEmailDelivery(delivery.id, false, EMAIL_DELIVERY_FAILURE);
      }
    }
  } finally {
    sender.close();
  }

  return { created, emailProcessed: emailDeliveries.length };
}
