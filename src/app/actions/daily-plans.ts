"use server";

import { getCurrentSession } from "@/auth/session";
import {
  addTaskToDailyPlanForUser,
  completeDailyPlanTaskForUser,
  getDailyPlanForUser,
} from "@/db/queries/daily-plans";
import { listRecommendationCandidatesForUser } from "@/db/queries/recommendations";
import {
  addDailyPlanTaskSchema,
  completeDailyPlanTaskSchema,
  dailyPlanDateSchema,
} from "@/schemas/daily-plan";
import { logTaskFailure } from "@/tasks/log";
import { recommendTasks } from "@/planning/recommendations";

type TodayPlanResult =
  | {
      ok: true;
      plan: Awaited<ReturnType<typeof getDailyPlanForUser>>;
      recommendations: ReturnType<typeof recommendTasks>;
    }
  | { ok: false; error: string };

type DailyPlanMutationResult = { ok: true } | { ok: false; error: string };

type AddDailyPlanTaskResult =
  { ok: true; planTaskId: string } | { ok: false; error: string };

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

    const [plan, candidates] = await Promise.all([
      getDailyPlanForUser(session.user.id, parsedDate.data),
      listRecommendationCandidatesForUser(session.user.id, parsedDate.data),
    ]);

    return {
      ok: true,
      plan,
      recommendations: recommendTasks(candidates, parsedDate.data),
    };
  } catch (error) {
    logTaskFailure("today-plan", error);
    return {
      ok: false,
      error: "Your daily plan couldn't be loaded. Please try again.",
    };
  }
}

export async function addTodayRecommendationAction(input: {
  planDate: string;
  taskId: string;
}): Promise<AddDailyPlanTaskResult> {
  const parsed = addDailyPlanTaskSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: "This recommendation is no longer available.",
    };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to add a recommendation." };
    }

    const planTaskId = await addTaskToDailyPlanForUser(
      session.user.id,
      parsed.data.planDate,
      parsed.data.taskId,
    );

    if (!planTaskId) {
      return {
        ok: false,
        error:
          "This task couldn't be added. Today's plan may be unavailable or the task may already be planned.",
      };
    }

    return { ok: true, planTaskId };
  } catch (error) {
    logTaskFailure("today-recommendation-add", error);
    return {
      ok: false,
      error: "This task couldn't be added to today's plan. Please try again.",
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
