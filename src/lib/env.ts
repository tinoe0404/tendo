const appUrl = process.env.NEXT_PUBLIC_APP_URL;

export const env = {
  appUrl: appUrl ? new URL(appUrl) : undefined,
} as const;
