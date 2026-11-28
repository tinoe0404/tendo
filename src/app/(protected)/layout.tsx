import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/auth/session";
import { getNotificationPreferencesForUser } from "@/db/queries/notifications";
import { ApplicationShell } from "@/components/app/application-shell";

export const instant = false;

export default async function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  const notificationPreferences = await getNotificationPreferencesForUser(
    session.user.id,
  );

  return (
    <ApplicationShell
      user={session.user}
      browserNotificationsEnabled={
        notificationPreferences.enabled &&
        notificationPreferences.browserEnabled
      }
    >
      {children}
    </ApplicationShell>
  );
}
