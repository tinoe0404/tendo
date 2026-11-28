"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  CheckCheck,
  LayoutDashboard,
  ListTodo,
  ListChecks,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navigationItems: {
  href: string;
  label: string;
  icon: LucideIcon;
}[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tasks", label: "My Tasks", icon: ListTodo },
  { href: "/today", label: "Today", icon: CalendarDays },
  { href: "/upcoming", label: "Upcoming", icon: ListChecks },
  { href: "/completed", label: "Completed", icon: CheckCheck },
];

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function PrimaryNavigation({
  variant,
}: {
  variant: "sidebar" | "mobile";
}) {
  const pathname = usePathname();
  const isMobile = variant === "mobile";

  return (
    <nav aria-label="Primary navigation">
      <ul
        className={cn(
          "flex",
          isMobile
            ? "items-stretch justify-around gap-1 px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]"
            : "flex-col gap-1 px-3",
        )}
      >
        {navigationItems.map(({ href, label, icon: Icon }) => {
          const isActive = isActivePath(pathname, href);

          return (
            <li
              key={href}
              className={cn(isMobile ? "min-w-0 flex-1" : undefined)}
            >
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "focus-visible:ring-ring flex transition-colors focus-visible:ring-2 focus-visible:outline-none",
                  isMobile
                    ? "min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[0.7rem] leading-none"
                    : "rounded-button min-h-11 items-center gap-3 px-3 py-2 text-sm",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/75 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn(isMobile ? "size-5" : "size-[1.125rem]")}
                />
                <span className="whitespace-nowrap">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const pageTitles: { href: string; title: string }[] = [
  { href: "/dashboard", title: "Dashboard" },
  { href: "/tasks", title: "My Tasks" },
  { href: "/today", title: "Today" },
  { href: "/upcoming", title: "Upcoming" },
  { href: "/completed", title: "Completed" },
  { href: "/settings", title: "Settings" },
];

export function PageContext() {
  const pathname = usePathname();
  const currentPage = pageTitles.find(({ href }) =>
    isActivePath(pathname, href),
  );

  return (
    <p className="text-foreground text-sm font-medium">
      {currentPage?.title ?? "Tendo"}
    </p>
  );
}
