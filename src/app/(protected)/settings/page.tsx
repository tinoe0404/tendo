import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/auth/session";
import { PasswordChangeForm } from "@/components/auth/password-change-form";
import { NotificationSettings } from "@/components/notifications/notification-settings";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getNotificationPreferencesForUser,
  listNotificationHistoryForUser,
} from "@/db/queries/notifications";

export default async function SettingsPage() {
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
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted-foreground max-w-2xl text-sm leading-6">
          Manage your profile, password, and task reminder preferences.
        </p>
      </header>

      <nav aria-label="Settings sections" className="flex flex-wrap gap-2">
        {[
          ["profile", "Profile"],
          ["password", "Password"],
          ["notifications", "Notifications"],
        ].map(([id, label]) => (
          <Link
            key={id}
            href={`#${id}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {label}
          </Link>
        ))}
      </nav>

      <section id="profile" aria-labelledby="profile-settings-title">
        <Card>
          <CardHeader>
            <CardTitle id="profile-settings-title">Profile</CardTitle>
            <p className="text-muted-foreground text-sm">
              Update the name shown in Tendo.
            </p>
          </CardHeader>
          <CardContent>
            <ProfileSettingsForm
              key={session.user.name}
              name={session.user.name}
              email={session.user.email}
            />
          </CardContent>
        </Card>
      </section>

      <section id="password" aria-labelledby="password-settings-title">
        <Card>
          <CardHeader>
            <CardTitle id="password-settings-title">
              Password management
            </CardTitle>
            <p className="text-muted-foreground text-sm leading-6">
              Use at least 12 characters. Changing your password signs out your
              other active sessions.
            </p>
          </CardHeader>
          <CardContent>
            <PasswordChangeForm />
          </CardContent>
        </Card>
      </section>

      <section
        id="notifications"
        aria-labelledby="notification-settings-title"
        className="space-y-4"
      >
        <div className="space-y-1">
          <h2
            id="notification-settings-title"
            className="text-xl font-semibold tracking-tight"
          >
            Notification preferences
          </h2>
          <p className="text-muted-foreground text-sm leading-6">
            Control reminders, delivery channels, and your time zone.
          </p>
        </div>
        <NotificationSettings
          initialPreferences={preferences}
          history={history.map((entry) => ({
            ...entry,
            scheduledAtLabel: timeFormatter.format(entry.scheduledAt),
            createdAtLabel: timeFormatter.format(entry.createdAt),
          }))}
        />
      </section>
    </div>
  );
}
