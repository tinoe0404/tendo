import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  runScheduledNotifications: vi.fn(),
  logTaskFailure: vi.fn(),
}));

vi.mock("@/notifications/delivery", () => ({
  runScheduledNotifications: mocks.runScheduledNotifications,
}));

vi.mock("@/tasks/log", () => ({
  logTaskFailure: mocks.logTaskFailure,
}));

import { POST } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CRON_SECRET", "0123456789abcdef0123456789abcdef");
  mocks.runScheduledNotifications.mockResolvedValue({
    created: 0,
    emailProcessed: 0,
  });
});

describe("notification scheduler route", () => {
  it("rejects requests without the Vercel scheduler secret", async () => {
    const response = await POST(
      new Request("https://tendo.example/api/notifications/run", {
        method: "POST",
      }),
    );

    expect(response.status).toBe(401);
    expect(mocks.runScheduledNotifications).not.toHaveBeenCalled();
  });

  it("runs reminders only with the configured bearer secret", async () => {
    const response = await POST(
      new Request("https://tendo.example/api/notifications/run", {
        method: "POST",
        headers: {
          authorization: "Bearer 0123456789abcdef0123456789abcdef",
        },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true });
    expect(mocks.runScheduledNotifications).toHaveBeenCalledOnce();
  });
});
