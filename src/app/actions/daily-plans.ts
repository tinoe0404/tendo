"use server";

import { getCurrentSession } from "@/auth/session";
import {
  addTaskToDailyPlanForUser,
  completeDailyPlanTaskForUser,
  confirmDailyPlanForUser,
  createDailyPlanForUser,
  getDailyPlanForUser,
  listAvailableDailyPlanTasksForUser,
  removeDailyPlanTaskForUser,
  reorderDailyPlanTasksForUser,
  updateDailyPlanAvailabilityForUser,
} from "@/db/queries/daily-plans";
import { listRecommendationCandidatesForUser } from "@/db/queries/recommendations";
import {
  addDailyPlanTaskSchema,
  confirmDailyPlanSchema,
  completeDailyPlanTaskSchema,
  dailyPlanDateSchema,
  removeDailyPlanTaskSchema,
  reorderDailyPlanTasksSchema,
  updateDailyPlanAvailabilitySchema,
} from "@/schemas/daily-plan";
import { logTaskFailure } from "@/tasks/log";
import { recommendTasks } from "@/planning/recommendations";
import {
  applyWorkloadToRecommendations,
  type CapacityAware,
} from "@/planning/workload";
import type { TaskRecommendation } from "@/planning/recommendations";

type TodayPlanResult =
  | {
      ok: true;
      plan: Awaited<ReturnType<typeof getDailyPlanForUser>>;
      recommendations: CapacityAware<TaskRecommendation>[];
      excludedRecommendationCount: number;
      availableTasks: Awaited<
        ReturnType<typeof listAvailableDailyPlanTasksForUser>
      >;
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

    const [plan, candidates, availableTasks] = await Promise.all([
      getDailyPlanForUser(session.user.id, parsedDate.data),
      listRecommendationCandidatesForUser(session.user.id, parsedDate.data),
      listAvailableDailyPlanTasksForUser(session.user.id, parsedDate.data),
    ]);
    const workloadRecommendations = applyWorkloadToRecommendations(
      recommendTasks(candidates, parsedDate.data),
      plan?.availableMinutes ?? 0,
      plan?.tasks ?? [],
    );

    return {
      ok: true,
      plan,
      recommendations: workloadRecommendations.recommendations,
      excludedRecommendationCount: workloadRecommendations.excludedForCapacity,
      availableTasks,
    };
  } catch (error) {
    logTaskFailure("today-plan", error);
    return {
      ok: false,
      error: "Your daily plan couldn't be loaded. Please try again.",
    };
  }
}

export async function createTodayPlanAction(
  planDate: string,
): Promise<DailyPlanMutationResult> {
  const parsedDate = dailyPlanDateSchema.safeParse(planDate);

  if (!parsedDate.success) {
    return { ok: false, error: "The date is invalid. Please try again." };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to create a daily plan." };
    }

    const created = await createDailyPlanForUser(
      session.user.id,
      parsedDate.data,
    );

    if (!created) {
      return {
        ok: false,
        error: "Today's plan couldn't be created. Please try again.",
      };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("today-plan-create", error);
    return {
      ok: false,
      error: "Today's plan couldn't be created. Please try again.",
    };
  }
}

async function addTaskToTodayPlanAction(
  input: {
    planDate: string;
    taskId: string;
  },
  actor: string,
): Promise<AddDailyPlanTaskResult> {
  const parsed = addDailyPlanTaskSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: "This task is no longer available to add to today's plan.",
    };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to update your daily plan." };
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
          "This task couldn't be added. The plan may be unavailable, or the task may already be planned or inactive.",
      };
    }

    return { ok: true, planTaskId };
  } catch (error) {
    logTaskFailure(actor, error);
    return {
      ok: false,
      error: "This task couldn't be added to today's plan. Please try again.",
    };
  }
}

export async function updateTodayPlanAvailabilityAction(input: {
  planDate: string;
  availableMinutes: number;
}): Promise<DailyPlanMutationResult> {
  const parsed = updateDailyPlanAvailabilitySchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Enter a valid available time in minutes.",
    };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to update daily availability." };
    }

    const updated = await updateDailyPlanAvailabilityForUser(
      session.user.id,
      parsed.data.planDate,
      parsed.data.availableMinutes,
    );

    if (!updated) {
      return {
        ok: false,
        error: "Available time couldn't be saved. Please try again.",
      };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("today-plan-availability", error);
    return {
      ok: false,
      error: "Available time couldn't be saved. Please try again.",
    };
  }
}

export async function addTodayRecommendationAction(input: {
  planDate: string;
  taskId: string;
}): Promise<AddDailyPlanTaskResult> {
  return addTaskToTodayPlanAction(input, "today-recommendation-add");
}

export async function addTodayPlanTaskAction(input: {
  planDate: string;
  taskId: string;
}): Promise<AddDailyPlanTaskResult> {
  return addTaskToTodayPlanAction(input, "today-inbox-add");
}

export async function removeTodayPlanTaskAction(input: {
  planDate: string;
  planTaskId: string;
}): Promise<DailyPlanMutationResult> {
  const parsed = removeDailyPlanTaskSchema.safeParse(input);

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

    const removed = await removeDailyPlanTaskForUser(
      session.user.id,
      parsed.data.planDate,
      parsed.data.planTaskId,
    );

    if (!removed) {
      return {
        ok: false,
        error: "This task is no longer part of the selected plan.",
      };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("today-plan-remove", error);
    return {
      ok: false,
      error:
        "This task couldn't be removed from the selected plan. Please try again.",
    };
  }
}

export async function reorderTodayPlanTasksAction(input: {
  planDate: string;
  planTaskIds: string[];
}): Promise<DailyPlanMutationResult> {
  const parsed = reorderDailyPlanTasksSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: "The task order is invalid or out of date. Reload and try again.",
    };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to update your daily plan." };
    }

    const reordered = await reorderDailyPlanTasksForUser(
      session.user.id,
      parsed.data.planDate,
      parsed.data.planTaskIds,
    );

    if (!reordered) {
      return {
        ok: false,
        error: "The plan changed elsewhere. Reload it before reordering.",
      };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("today-plan-reorder", error);
    return {
      ok: false,
      error: "The task order couldn't be saved. Please try again.",
    };
  }
}

export async function confirmTodayPlanAction(input: {
  planDate: string;
}): Promise<DailyPlanMutationResult> {
  const parsed = confirmDailyPlanSchema.safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "The date is invalid. Please try again." };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to confirm your daily plan." };
    }

    const confirmed = await confirmDailyPlanForUser(
      session.user.id,
      parsed.data.planDate,
    );

    if (!confirmed) {
      return {
        ok: false,
        error: "Add at least one task before confirming today's plan.",
      };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("today-plan-confirm", error);
    return {
      ok: false,
      error: "Today's plan couldn't be confirmed. Please try again.",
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
