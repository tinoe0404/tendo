import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runScheduledNotifications } from "@/notifications/delivery";
import { logTaskFailure } from "@/tasks/log";

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");

  if (!secret || secret.length < 16 || !authorization) {
    return false;
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization);

  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const result = await runScheduledNotifications();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    logTaskFailure("notification-schedule", error);
    return NextResponse.json(
      { error: "Notification processing failed." },
      { status: 500 },
    );
  }
}
