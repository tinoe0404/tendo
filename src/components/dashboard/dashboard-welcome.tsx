"use client";

import { useSyncExternalStore } from "react";

function getGreeting(hour: number) {
  if (hour < 12) {
    return "Good morning";
  }

  if (hour < 18) {
    return "Good afternoon";
  }

  return "Good evening";
}

function getLocalPresentation() {
  const now = new Date();
  const date = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);

  return `${getGreeting(now.getHours())}\n${date}`;
}

function subscribeToLocalTime() {
  return () => {};
}

function getServerPresentation() {
  return "Hello\nToday";
}

export function DashboardWelcome({ userName }: { userName: string }) {
  const [greeting, localDate] = useSyncExternalStore(
    subscribeToLocalTime,
    getLocalPresentation,
    getServerPresentation,
  ).split("\n");

  return (
    <div className="space-y-2">
      <time className="text-muted-foreground text-sm font-medium">
        {localDate}
      </time>
      <h1 className="text-display font-semibold tracking-tight">
        {greeting}, {userName}
      </h1>
      <p className="text-muted-foreground leading-6">
        Here&apos;s what your day looks like.
      </p>
    </div>
  );
}
