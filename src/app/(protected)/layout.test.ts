import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  connection: vi.fn(),
  getCurrentSession: vi.fn(),
  getNotificationPreferencesForUser: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("next/server", () => ({
  connection: mocks.connection,
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("@/auth/session", () => ({
  getCurrentSession: mocks.getCurrentSession,
}));

vi.mock("@/db/queries/notifications", () => ({
  getNotificationPreferencesForUser: mocks.getNotificationPreferencesForUser,
}));

vi.mock("@/components/app/application-shell", () => ({
  ApplicationShell: vi.fn(),
}));

import ProtectedLayout from "./layout";

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";
const session = {
  id: "session-id",
  userId: USER_ID,
  expiresAt: new Date("2027-01-01T00:00:00Z"),
  user: { id: USER_ID, name: "Test User", email: "user@example.com" },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.connection.mockResolvedValue(undefined);
  mocks.getCurrentSession.mockResolvedValue(session);
  mocks.getNotificationPreferencesForUser.mockResolvedValue({
    enabled: true,
    browserEnabled: true,
    emailEnabled: false,
    dueDateReminders: true,
    dueDateLeadDays: 1,
    plannedTaskReminders: true,
    overdueReminders: false,
    dailyReminderTime: "09:00",
    timeZone: "UTC",
  });
  mocks.redirect.mockImplementation((destination: string) => {
    throw new Error(`redirect:${destination}`);
  });
});

describe("protected application layout", () => {
  it("redirects unauthenticated requests before loading user settings", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    await expect(
      ProtectedLayout({ children: "protected content" }),
    ).rejects.toThrow("redirect:/login");
    expect(mocks.getNotificationPreferencesForUser).not.toHaveBeenCalled();
  });

  it("provides only the current authenticated user's shell and notification state", async () => {
    const children = "protected content";
    const result = await ProtectedLayout({ children });

    expect(result.props.user).toEqual(session.user);
    expect(result.props.browserNotificationsEnabled).toBe(true);
    expect(result.props.children).toBe(children);
    expect(mocks.getNotificationPreferencesForUser).toHaveBeenCalledWith(
      USER_ID,
    );
  });
});
