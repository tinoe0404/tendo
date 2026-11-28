import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentSession: vi.fn(),
  claimPendingBrowserDeliveries: vi.fn(),
  finishBrowserDeliveryForUser: vi.fn(),
  getNotificationPreferencesForUser: vi.fn(),
  saveNotificationPreferencesForUser: vi.fn(),
  logTaskFailure: vi.fn(),
}));

vi.mock("@/auth/session", () => ({
  getCurrentSession: mocks.getCurrentSession,
}));

vi.mock("@/db/queries/notifications", () => ({
  claimPendingBrowserDeliveries: mocks.claimPendingBrowserDeliveries,
  finishBrowserDeliveryForUser: mocks.finishBrowserDeliveryForUser,
  getNotificationPreferencesForUser: mocks.getNotificationPreferencesForUser,
  saveNotificationPreferencesForUser: mocks.saveNotificationPreferencesForUser,
}));

vi.mock("@/tasks/log", () => ({
  logTaskFailure: mocks.logTaskFailure,
}));

import {
  claimBrowserNotificationsAction,
  finishBrowserNotificationAction,
  saveNotificationPreferencesAction,
} from "./notifications";
import { getLocalDateTime } from "@/notifications/schedule";

const userId = "550e8400-e29b-41d4-a716-446655440000";
const deliveryId = "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4";
const preferences = {
  enabled: true,
  browserEnabled: true,
  emailEnabled: false,
  dueDateReminders: true,
  dueDateLeadDays: 1 as const,
  plannedTaskReminders: true,
  overdueReminders: false,
  dailyReminderTime: "09:00",
  timeZone: "UTC",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentSession.mockResolvedValue({
    user: { id: userId, name: "Test User", email: "user@example.com" },
  });
  mocks.getNotificationPreferencesForUser.mockResolvedValue(preferences);
  mocks.claimPendingBrowserDeliveries.mockResolvedValue([
    { id: deliveryId, taskTitle: "Prepare report", message: "Due tomorrow" },
  ]);
  mocks.finishBrowserDeliveryForUser.mockResolvedValue(true);
});

describe("notification server actions", () => {
  it("validates settings before saving them", async () => {
    const result = await saveNotificationPreferencesAction({
      ...preferences,
      timeZone: "Not/A_Zone",
    });

    expect(result.ok).toBe(false);
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.saveNotificationPreferencesForUser).not.toHaveBeenCalled();
  });

  it("saves preferences under the authenticated user's ID", async () => {
    const result = await saveNotificationPreferencesAction(preferences);

    expect(result).toEqual({ ok: true });
    expect(mocks.saveNotificationPreferencesForUser).toHaveBeenCalledWith(
      userId,
      preferences,
    );
  });

  it("persists disabling and re-enabling notifications without sending them", async () => {
    const disabledPreferences = {
      ...preferences,
      enabled: false,
      browserEnabled: false,
      emailEnabled: false,
    };

    await expect(
      saveNotificationPreferencesAction(disabledPreferences),
    ).resolves.toEqual({ ok: true });
    await expect(
      saveNotificationPreferencesAction(preferences),
    ).resolves.toEqual({ ok: true });

    expect(mocks.saveNotificationPreferencesForUser).toHaveBeenNthCalledWith(
      1,
      userId,
      disabledPreferences,
    );
    expect(mocks.saveNotificationPreferencesForUser).toHaveBeenNthCalledWith(
      2,
      userId,
      preferences,
    );
    expect(mocks.claimPendingBrowserDeliveries).not.toHaveBeenCalled();
  });

  it("does not read browser reminders without an authenticated session", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await claimBrowserNotificationsAction();

    expect(result.ok).toBe(false);
    expect(mocks.getNotificationPreferencesForUser).not.toHaveBeenCalled();
    expect(mocks.claimPendingBrowserDeliveries).not.toHaveBeenCalled();
  });

  it("claims browser reminders only for the authenticated user's local date", async () => {
    const expectedDate = getLocalDateTime(new Date(), "UTC").date;

    const result = await claimBrowserNotificationsAction();

    expect(result).toEqual({
      ok: true,
      notifications: [
        { id: deliveryId, title: "Prepare report", message: "Due tomorrow" },
      ],
    });
    expect(mocks.claimPendingBrowserDeliveries).toHaveBeenCalledWith(
      userId,
      expectedDate,
    );
  });

  it("finishes a browser delivery within the authenticated user's scope", async () => {
    const result = await finishBrowserNotificationAction(deliveryId, true);

    expect(result).toEqual({ ok: true });
    expect(mocks.finishBrowserDeliveryForUser).toHaveBeenCalledWith(
      userId,
      deliveryId,
      true,
    );
  });
});
