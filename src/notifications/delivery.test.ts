import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cancelStaleNotificationDeliveries: vi.fn(),
  claimPendingEmailDeliveries: vi.fn(),
  finishEmailDelivery: vi.fn(),
  insertNotificationDeliveries: vi.fn(),
  listEnabledNotificationUsers: vi.fn(),
  listReminderCandidatesForUser: vi.fn(),
  logTaskFailure: vi.fn(),
  send: vi.fn(),
  close: vi.fn(),
  createTaskReminderEmailSender: vi.fn(),
}));

vi.mock("@/db/queries/notifications", () => ({
  REMINDER_CANDIDATE_PAGE_SIZE: 200,
  cancelStaleNotificationDeliveries: mocks.cancelStaleNotificationDeliveries,
  claimPendingEmailDeliveries: mocks.claimPendingEmailDeliveries,
  finishEmailDelivery: mocks.finishEmailDelivery,
  insertNotificationDeliveries: mocks.insertNotificationDeliveries,
  listEnabledNotificationUsers: mocks.listEnabledNotificationUsers,
  listReminderCandidatesForUser: mocks.listReminderCandidatesForUser,
}));

vi.mock("@/tasks/log", () => ({
  logTaskFailure: mocks.logTaskFailure,
}));

vi.mock("./email", () => ({
  createTaskReminderEmailSender: mocks.createTaskReminderEmailSender,
}));

import { runScheduledNotifications } from "./delivery";

const userId = "550e8400-e29b-41d4-a716-446655440000";
const taskId = "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4";
const now = new Date("2025-01-10T09:05:00.000Z");
const preferences = {
  userId,
  browserEnabled: true,
  emailEnabled: true,
  dueDateReminders: true,
  dueDateLeadDays: 1,
  plannedTaskReminders: true,
  overdueReminders: false,
  dailyReminderTime: "09:00",
  timeZone: "UTC",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listEnabledNotificationUsers.mockResolvedValue([preferences]);
  mocks.listReminderCandidatesForUser.mockResolvedValue([
    {
      taskId,
      title: "Prepare report",
      dueDate: "2025-01-11",
      dueReminder: true,
      overdueReminder: false,
      plannedReminder: true,
    },
  ]);
  mocks.insertNotificationDeliveries.mockImplementation(
    async (records: unknown[]) => records.length,
  );
  mocks.claimPendingEmailDeliveries.mockResolvedValue([]);
  mocks.createTaskReminderEmailSender.mockReturnValue({
    send: mocks.send,
    close: mocks.close,
  });
  mocks.send.mockResolvedValue(undefined);
});

describe("scheduled notification delivery", () => {
  it("creates one idempotent reminder per task and opted-in channel", async () => {
    const result = await runScheduledNotifications(now);

    expect(result).toEqual({ created: 2, emailProcessed: 0 });
    expect(mocks.listReminderCandidatesForUser).toHaveBeenCalledWith(
      userId,
      "2025-01-10",
      "2025-01-11",
      undefined,
      preferences,
    );
    expect(mocks.insertNotificationDeliveries).toHaveBeenCalledWith([
      expect.objectContaining({
        taskId,
        userId,
        channel: "browser",
        message: "Due 2025-01-11 · On today's confirmed plan",
        dedupeKey: `${userId}:${taskId}:2025-01-10:browser`,
      }),
      expect.objectContaining({
        taskId,
        userId,
        channel: "email",
        dedupeKey: `${userId}:${taskId}:2025-01-10:email`,
      }),
    ]);
  });

  it("does not create reminders outside the user's configured time window", async () => {
    await runScheduledNotifications(new Date("2025-01-10T10:00:00.000Z"));

    expect(mocks.listReminderCandidatesForUser).not.toHaveBeenCalled();
    expect(mocks.insertNotificationDeliveries).not.toHaveBeenCalled();
  });

  it("records SMTP failures without retrying or claiming delivery", async () => {
    const failure = new Error("SMTP connection refused");
    mocks.claimPendingEmailDeliveries.mockResolvedValue([
      {
        id: "90210c1e-e47a-4ee7-b4ec-461f4256f5f9",
        email: "owner@example.com",
        taskTitle: "Prepare report",
        message: "Due 2025-01-11",
      },
    ]);
    mocks.send.mockRejectedValue(failure);

    const result = await runScheduledNotifications(now);

    expect(result.emailProcessed).toBe(1);
    expect(mocks.finishEmailDelivery).toHaveBeenCalledWith(
      "90210c1e-e47a-4ee7-b4ec-461f4256f5f9",
      false,
      "The configured SMTP relay did not accept this email.",
    );
    expect(mocks.logTaskFailure).toHaveBeenCalledWith(
      "notification-email-delivery",
      failure,
    );
    expect(mocks.close).toHaveBeenCalledOnce();
  });
});
