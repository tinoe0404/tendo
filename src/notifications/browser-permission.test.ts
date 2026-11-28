import { describe, expect, it, vi } from "vitest";
import { requestBrowserNotificationPermission } from "./browser-permission";

describe("browser notification permission request", () => {
  it("does not request permission again when it is already denied", async () => {
    const requestPermission = vi.fn();

    await expect(
      requestBrowserNotificationPermission({
        permission: "denied",
        requestPermission,
      }),
    ).resolves.toMatchObject({
      permission: "denied",
      message: expect.stringContaining("browser settings"),
    });
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("requests permission only when invoked and reports a denial", async () => {
    const requestPermission = vi.fn().mockResolvedValue("denied");

    await expect(
      requestBrowserNotificationPermission({
        permission: "default",
        requestPermission,
      }),
    ).resolves.toMatchObject({
      permission: "denied",
      message: expect.stringContaining("Permission was denied"),
    });
    expect(requestPermission).toHaveBeenCalledOnce();
  });

  it("handles unsupported browsers and API errors", async () => {
    await expect(
      requestBrowserNotificationPermission(undefined),
    ).resolves.toMatchObject({ permission: "unsupported" });

    await expect(
      requestBrowserNotificationPermission({
        permission: "default",
        requestPermission: vi.fn().mockRejectedValue(new Error("unavailable")),
      }),
    ).resolves.toMatchObject({
      permission: "default",
      message: expect.stringContaining("could not request"),
    });
  });
});
