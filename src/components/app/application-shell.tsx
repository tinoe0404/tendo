import type { ReactNode } from "react";
import Link from "next/link";
import { Bell, Check, KeyRound, LogOut } from "lucide-react";
import type { AuthenticatedSession } from "@/auth/service";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { BrowserNotificationMonitor } from "@/components/notifications/browser-notification-monitor";
import { PrimaryNavigation, PageContext } from "./primary-navigation";

type AppUser = AuthenticatedSession["user"];

function Brand() {
  return (
    <Link
      href="/dashboard"
      aria-label="Tendo dashboard"
      className="focus-visible:ring-ring inline-flex items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:outline-none"
    >
      <span className="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-lg">
        <Check aria-hidden="true" className="size-5" strokeWidth={2.5} />
      </span>
      <span className="text-lg font-semibold tracking-tight">Tendo</span>
    </Link>
  );
}

function UserAvatar({ name }: { name: string }) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "T";

  return (
    <span
      aria-hidden="true"
      className="bg-secondary text-secondary-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
    >
      {initials}
    </span>
  );
}

function SidebarProfile({ user }: { user: AppUser }) {
  return (
    <div className="border-sidebar-border mt-auto border-t p-4">
      <div className="flex min-w-0 items-center gap-3">
        <UserAvatar name={user.name} />
        <div className="min-w-0">
          <p className="text-sidebar-foreground truncate text-sm font-medium">
            {user.name}
          </p>
          <p className="text-muted-foreground truncate text-xs">{user.email}</p>
        </div>
      </div>
      <Link
        href="/settings/notifications"
        className="rounded-button text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-ring mt-4 flex min-h-10 items-center gap-2 px-3 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <Bell aria-hidden="true" className="size-4" />
        Notification settings
      </Link>
      <Link
        href="/settings/password"
        className="rounded-button text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-ring mt-1 flex min-h-10 items-center gap-2 px-3 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <KeyRound aria-hidden="true" className="size-4" />
        Password settings
      </Link>
      <form action={logoutAction} className="mt-1">
        <Button
          type="submit"
          variant="ghost"
          className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground w-full justify-start"
        >
          <LogOut aria-hidden="true" />
          Sign out
        </Button>
      </form>
    </div>
  );
}

function AppHeader({ user }: { user: AppUser }) {
  return (
    <header className="border-border bg-background border-b">
      <div className="px-page mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-4">
        <div className="lg:hidden">
          <Brand />
        </div>
        <div className="hidden lg:block">
          <PageContext />
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="sr-only">{`Signed in as ${user.name}`}</span>
          <UserAvatar name={user.name} />
          <span className="hidden max-w-48 truncate text-sm font-medium sm:inline">
            {user.name}
          </span>
          <Link
            href="/settings/notifications"
            aria-label="Notification settings"
            title="Notification settings"
            className="rounded-button text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring flex size-10 items-center justify-center transition-colors focus-visible:ring-2 focus-visible:outline-none lg:hidden"
          >
            <Bell aria-hidden="true" className="size-4" />
          </Link>
          <Link
            href="/settings/password"
            aria-label="Password settings"
            title="Password settings"
            className="rounded-button text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring flex size-10 items-center justify-center transition-colors focus-visible:ring-2 focus-visible:outline-none lg:hidden"
          >
            <KeyRound aria-hidden="true" className="size-4" />
          </Link>
          <form action={logoutAction} className="lg:hidden">
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut aria-hidden="true" />
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}

export function ApplicationShell({
  user,
  browserNotificationsEnabled,
  children,
}: {
  user: AppUser;
  browserNotificationsEnabled: boolean;
  children: ReactNode;
}) {
  return (
    <div className="bg-background min-h-screen">
      <BrowserNotificationMonitor enabled={browserNotificationsEnabled} />
      <aside className="border-sidebar-border bg-sidebar fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r lg:flex">
        <div className="px-5 py-5">
          <Brand />
        </div>
        <div className="pt-4">
          <PrimaryNavigation variant="sidebar" />
        </div>
        <SidebarProfile user={user} />
      </aside>

      <div className="min-h-screen lg:pl-64">
        <AppHeader user={user} />
        <main className="px-page mx-auto w-full max-w-7xl py-8 pb-24 md:py-10 lg:pb-10">
          {children}
        </main>
      </div>

      <div className="border-border bg-card/95 fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur lg:hidden">
        <PrimaryNavigation variant="mobile" />
      </div>
    </div>
  );
}
