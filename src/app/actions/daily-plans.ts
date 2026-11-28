"use server";

import { getCurrentSession } from "@/auth/session";
import {
  completeDailyPlanTaskForUser,
  getDailyPlanForUser,
} from "@/db/queries/daily-plans";
import {
  completeDailyPlanTaskSchema,
  dailyPlanDateSchema,
} from "@/schemas/daily-plan";
import { logTaskFailure } from "@/tasks/log";

type TodayPlanResult =
  | {
      ok: true;
      plan: Awaited<ReturnType<typeof getDailyPlanForUser>>;
    }
  | { ok: false; error: string };

type DailyPlanMutationResult = { ok: true } | { ok: false; error: string };

export async function getTodayPlanAction(
  planDate: string,
): Promise<TodayPlanResult> {
  const parsedDate = dailyPlanDateSchema.safeParse(planDate);

  if (!parsedDate.success) {
    return { ok: false, error: "The date is invalid. Please try again." };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to view your daily plan." };
    }

    const plan = await getDailyPlanForUser(session.user.id, parsedDate.data);
    return { ok: true, plan };
  } catch (error) {
    logTaskFailure("today-plan", error);
    return {
      ok: false,
      error: "Your daily plan couldn't be loaded. Please try again.",
    };
  }
}

export async function completeTodayPlanTaskAction(input: {
  planDate: string;
  planTaskId: string;
}): Promise<DailyPlanMutationResult> {
  const parsed = completeDailyPlanTaskSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: "This planned task is no longer available.",
    };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to update your daily plan." };
    }

    const completed = await completeDailyPlanTaskForUser(
      session.user.id,
      parsed.data.planDate,
      parsed.data.planTaskId,
    );

    if (!completed) {
      return {
        ok: false,
        error: "This planned task is no longer available.",
      };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("today-plan-completion", error);
    return {
      ok: false,
      error: "That task couldn't be completed. Please try again.",
    };
  }
}
