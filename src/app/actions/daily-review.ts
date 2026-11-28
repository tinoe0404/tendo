"use server";

import { getCurrentSession } from "@/auth/session";
import { carryForwardDailyPlanTaskForUser } from "@/db/queries/daily-plans";
import { getDailyReviewForUser } from "@/db/queries/daily-review";
import {
  carryForwardDailyPlanTaskSchema,
  dailyPlanDateSchema,
} from "@/schemas/daily-plan";
import { calculateDailyReviewStatistics } from "@/planning/daily-review";
import { logTaskFailure } from "@/tasks/log";

type DailyReviewResult =
  | {
      ok: true;
      review: Awaited<ReturnType<typeof getDailyReviewForUser>>;
      statistics: ReturnType<typeof calculateDailyReviewStatistics>;
    }
  | { ok: false; error: string };

type DailyReviewMutationResult = { ok: true } | { ok: false; error: string };

export async function getDailyReviewAction(
  planDate: string,
): Promise<DailyReviewResult> {
  const parsedDate = dailyPlanDateSchema.safeParse(planDate);

  if (!parsedDate.success) {
    return { ok: false, error: "The date is invalid. Please try again." };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to view your daily review." };
    }

    const review = await getDailyReviewForUser(
      session.user.id,
      parsedDate.data,
    );

    return {
      ok: true,
      review,
      statistics: calculateDailyReviewStatistics(
        parsedDate.data,
        review?.availableMinutes ?? null,
        review?.tasks ?? [],
      ),
    };
  } catch (error) {
    logTaskFailure("daily-review-load", error);
    return {
      ok: false,
      error: "This daily review couldn't be loaded. Please try again.",
    };
  }
}

export async function carryForwardReviewTaskAction(input: {
  sourceDate: string;
  targetDate: string;
  planTaskId: string;
}): Promise<DailyReviewMutationResult> {
  const parsed = carryForwardDailyPlanTaskSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: "Choose a valid future day for this task.",
    };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to carry forward this task." };
    }

    const carriedForward = await carryForwardDailyPlanTaskForUser(
      session.user.id,
      parsed.data.sourceDate,
      parsed.data.targetDate,
      parsed.data.planTaskId,
    );

    if (!carriedForward) {
      return {
        ok: false,
        error:
          "This task is no longer unfinished in that plan, or it is already planned for the selected day.",
      };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("daily-review-carry-forward", error);
    return {
      ok: false,
      error: "This task couldn't be carried forward. Please try again.",
    };
  }
}
