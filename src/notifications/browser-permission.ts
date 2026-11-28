export type BrowserNotificationApi = {
  permission: NotificationPermission;
  requestPermission: () => Promise<NotificationPermission>;
};

export type BrowserPermissionRequest = {
  permission: NotificationPermission | "unsupported";
  message?: string;
};

export async function requestBrowserNotificationPermission(
  notification: BrowserNotificationApi | undefined,
): Promise<BrowserPermissionRequest> {
  if (!notification) {
    return {
      permission: "unsupported",
      message: "This browser does not support browser notifications.",
    };
  }

  if (notification.permission === "denied") {
    return {
      permission: "denied",
      message:
        "Browser notifications are blocked. Change this site's permission in your browser settings.",
    };
  }

  try {
    const permission = await notification.requestPermission();

    return {
      permission,
      ...(permission === "granted"
        ? {}
        : {
            message:
              permission === "denied"
                ? "Permission was denied. Change this site's permission in your browser settings to enable browser notifications."
                : "Browser notification permission was not granted.",
          }),
    };
  } catch {
    return {
      permission: notification.permission,
      message: "The browser could not request notification permission.",
    };
  }
}
