import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/auth/session";
import {
  getNotificationPreferencesForUser,
  listNotificationHistoryForUser,
} from "@/db/queries/notifications";
import { NotificationSettings } from "@/components/notifications/notification-settings";

export default async function NotificationSettingsPage() {
  await connection();
  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  const [preferences, history] = await Promise.all([
    getNotificationPreferencesForUser(session.user.id),
    listNotificationHistoryForUser(session.user.id),
  ]);
  const timeFormatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: preferences.timeZone,
  });

  return (
    <section className="space-y-8">
      <header className="space-y-2">
        <p className="text-muted-foreground text-sm font-medium">Settings</p>
        <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
        <p className="text-muted-foreground max-w-2xl text-sm leading-6">
          Control task reminders and review recent delivery attempts. Email
          status confirms SMTP acceptance only, not inbox delivery.
        </p>
      </header>
      <NotificationSettings
        initialPreferences={preferences}
        history={history.map((entry) => ({
          ...entry,
          scheduledAtLabel: timeFormatter.format(entry.scheduledAt),
          createdAtLabel: timeFormatter.format(entry.createdAt),
        }))}
      />
    </section>
  );
}
