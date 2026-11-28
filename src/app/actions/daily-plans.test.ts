import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentSession: vi.fn(),
  getDailyPlanForUser: vi.fn(),
  listAvailableDailyPlanTasksForUser: vi.fn(),
  listRecommendationCandidatesForUser: vi.fn(),
  recommendTasks: vi.fn(),
  addTaskToDailyPlanForUser: vi.fn(),
  createDailyPlanForUser: vi.fn(),
  completeDailyPlanTaskForUser: vi.fn(),
  removeDailyPlanTaskForUser: vi.fn(),
  reorderDailyPlanTasksForUser: vi.fn(),
  confirmDailyPlanForUser: vi.fn(),
  updateDailyPlanAvailabilityForUser: vi.fn(),
  logTaskFailure: vi.fn(),
}));

vi.mock("@/auth/session", () => ({
  getCurrentSession: mocks.getCurrentSession,
}));

vi.mock("@/db/queries/daily-plans", () => ({
  addTaskToDailyPlanForUser: mocks.addTaskToDailyPlanForUser,
  createDailyPlanForUser: mocks.createDailyPlanForUser,
  getDailyPlanForUser: mocks.getDailyPlanForUser,
  listAvailableDailyPlanTasksForUser: mocks.listAvailableDailyPlanTasksForUser,
  removeDailyPlanTaskForUser: mocks.removeDailyPlanTaskForUser,
  reorderDailyPlanTasksForUser: mocks.reorderDailyPlanTasksForUser,
  confirmDailyPlanForUser: mocks.confirmDailyPlanForUser,
  updateDailyPlanAvailabilityForUser: mocks.updateDailyPlanAvailabilityForUser,
  completeDailyPlanTaskForUser: mocks.completeDailyPlanTaskForUser,
}));

vi.mock("@/db/queries/recommendations", () => ({
  listRecommendationCandidatesForUser:
    mocks.listRecommendationCandidatesForUser,
}));

vi.mock("@/planning/recommendations", () => ({
  recommendTasks: mocks.recommendTasks,
}));

vi.mock("@/tasks/log", () => ({
  logTaskFailure: mocks.logTaskFailure,
}));

import {
  addTodayPlanTaskAction,
  addTodayRecommendationAction,
  completeTodayPlanTaskAction,
  confirmTodayPlanAction,
  createTodayPlanAction,
  getTodayPlanAction,
  removeTodayPlanTaskAction,
  reorderTodayPlanTasksAction,
  updateTodayPlanAvailabilityAction,
} from "./daily-plans";

const USER_A_ID = "550e8400-e29b-41d4-a716-446655440000";
const USER_B_PLAN_TASK_ID = "d9428888-b0c6-4e31-8c5f-434db9f8ac3f";
const PLAN_TASK_ID = "2f1e8c17-9478-4690-8eba-3bcc9ebd0eb4";
const planDate = "2026-11-28";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentSession.mockResolvedValue({
    user: {
      id: USER_A_ID,
      name: "User A",
      email: "a@example.com",
    },
  });
  mocks.getDailyPlanForUser.mockResolvedValue(null);
  mocks.listAvailableDailyPlanTasksForUser.mockResolvedValue([]);
  mocks.listRecommendationCandidatesForUser.mockResolvedValue([]);
  mocks.recommendTasks.mockReturnValue([]);
  mocks.addTaskToDailyPlanForUser.mockResolvedValue(PLAN_TASK_ID);
  mocks.createDailyPlanForUser.mockResolvedValue(true);
  mocks.completeDailyPlanTaskForUser.mockResolvedValue(true);
  mocks.removeDailyPlanTaskForUser.mockResolvedValue(true);
  mocks.reorderDailyPlanTasksForUser.mockResolvedValue(true);
  mocks.confirmDailyPlanForUser.mockResolvedValue(true);
  mocks.updateDailyPlanAvailabilityForUser.mockResolvedValue(true);
});

describe("Today plan server actions", () => {
  it("loads the requested plan for the authenticated user", async () => {
    const result = await getTodayPlanAction(planDate);

    expect(result).toEqual({
      ok: true,
      plan: null,
      recommendations: [],
      excludedRecommendationCount: 0,
      availableTasks: [],
    });
    expect(mocks.getDailyPlanForUser).toHaveBeenCalledWith(USER_A_ID, planDate);
    expect(mocks.listRecommendationCandidatesForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
    );
    expect(mocks.recommendTasks).toHaveBeenCalledWith([], planDate);
    expect(mocks.listAvailableDailyPlanTasksForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
    );
  });

  it("uses persisted plan capacity and estimates to limit recommendations", async () => {
    mocks.getDailyPlanForUser.mockResolvedValue({
      id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      availableMinutes: 50,
      confirmedAt: null,
      tasks: [{ estimatedDuration: 20 }],
    });
    mocks.recommendTasks.mockReturnValue([
      { taskId: "too-long", estimatedDuration: 40, reasons: [] },
      { taskId: "fits", estimatedDuration: 20, reasons: [] },
      { taskId: "unknown", estimatedDuration: null, reasons: [] },
    ]);

    const result = await getTodayPlanAction(planDate);

    expect(result).toMatchObject({
      ok: true,
      excludedRecommendationCount: 1,
      recommendations: [
        { taskId: "fits", capacityFit: "fits" },
        { taskId: "unknown", capacityFit: "uncertain" },
      ],
    });
  });

  it("rejects invalid plan dates before accessing session data", async () => {
    const result = await getTodayPlanAction("2026-02-30");

    expect(result).toEqual({
      ok: false,
      error: "The date is invalid. Please try again.",
    });
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.getDailyPlanForUser).not.toHaveBeenCalled();
    expect(mocks.listRecommendationCandidatesForUser).not.toHaveBeenCalled();
    expect(mocks.listAvailableDailyPlanTasksForUser).not.toHaveBeenCalled();
  });

  it("creates a daily plan for the authenticated user and local date", async () => {
    const result = await createTodayPlanAction(planDate);

    expect(result).toEqual({ ok: true });
    expect(mocks.createDailyPlanForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
    );
  });

  it("rejects unauthenticated plan creation", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await createTodayPlanAction(planDate);

    expect(result).toEqual({
      ok: false,
      error: "Sign in to create a daily plan.",
    });
    expect(mocks.createDailyPlanForUser).not.toHaveBeenCalled();
  });

  it("saves available minutes for the authenticated user's plan", async () => {
    const result = await updateTodayPlanAvailabilityAction({
      planDate,
      availableMinutes: 240,
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.updateDailyPlanAvailabilityForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
      240,
    );
  });

  it("rejects invalid availability before database access", async () => {
    const result = await updateTodayPlanAvailabilityAction({
      planDate,
      availableMinutes: 0,
    });

    expect(result).toEqual({
      ok: false,
      error: "Enter at least one available minute.",
    });
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.updateDailyPlanAvailabilityForUser).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated availability updates", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await updateTodayPlanAvailabilityAction({
      planDate,
      availableMinutes: 240,
    });

    expect(result).toEqual({
      ok: false,
      error: "Sign in to update daily availability.",
    });
    expect(mocks.updateDailyPlanAvailabilityForUser).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated plan reads", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await getTodayPlanAction(planDate);

    expect(result).toEqual({
      ok: false,
      error: "Sign in to view your daily plan.",
    });
    expect(mocks.getDailyPlanForUser).not.toHaveBeenCalled();
    expect(mocks.listRecommendationCandidatesForUser).not.toHaveBeenCalled();
    expect(mocks.listAvailableDailyPlanTasksForUser).not.toHaveBeenCalled();
  });

  it("returns a safe error when loading the plan fails", async () => {
    const databaseError = new Error("private database detail");
    mocks.getDailyPlanForUser.mockRejectedValue(databaseError);

    const result = await getTodayPlanAction(planDate);

    expect(result).toEqual({
      ok: false,
      error: "Your daily plan couldn't be loaded. Please try again.",
    });
    expect(mocks.logTaskFailure).toHaveBeenCalledWith(
      "today-plan",
      databaseError,
    );
    expect(JSON.stringify(result)).not.toContain("private database detail");
  });

  it("adds a recommendation to the existing plan for the authenticated user", async () => {
    const result = await addTodayRecommendationAction({
      planDate,
      taskId: PLAN_TASK_ID,
    });

    expect(result).toEqual({ ok: true, planTaskId: PLAN_TASK_ID });
    expect(mocks.addTaskToDailyPlanForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
      PLAN_TASK_ID,
    );
  });

  it("rejects unauthenticated recommendation additions", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await addTodayRecommendationAction({
      planDate,
      taskId: PLAN_TASK_ID,
    });

    expect(result).toEqual({
      ok: false,
      error: "Sign in to update your daily plan.",
    });
    expect(mocks.addTaskToDailyPlanForUser).not.toHaveBeenCalled();
  });

  it("does not add a recommendation from another user", async () => {
    mocks.addTaskToDailyPlanForUser.mockResolvedValue(null);

    const result = await addTodayRecommendationAction({
      planDate,
      taskId: USER_B_PLAN_TASK_ID,
    });

    expect(result).toEqual({
      ok: false,
      error:
        "This task couldn't be added. The plan may be unavailable, or the task may already be planned or inactive.",
    });
    expect(mocks.addTaskToDailyPlanForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
      USER_B_PLAN_TASK_ID,
    );
  });

  it("returns a safe error if adding a recommendation fails", async () => {
    const databaseError = new Error("private database detail");
    mocks.addTaskToDailyPlanForUser.mockRejectedValue(databaseError);

    const result = await addTodayRecommendationAction({
      planDate,
      taskId: PLAN_TASK_ID,
    });

    expect(result).toEqual({
      ok: false,
      error: "This task couldn't be added to today's plan. Please try again.",
    });
    expect(mocks.logTaskFailure).toHaveBeenCalledWith(
      "today-recommendation-add",
      databaseError,
    );
    expect(JSON.stringify(result)).not.toContain("private database detail");
  });

  it("rejects malformed recommendation additions before database access", async () => {
    const result = await addTodayRecommendationAction({
      planDate: "not-a-date",
      taskId: "not-a-uuid",
    });

    expect(result).toEqual({
      ok: false,
      error: "This task is no longer available to add to today's plan.",
    });
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.addTaskToDailyPlanForUser).not.toHaveBeenCalled();
  });

  it("completes a plan entry for the authenticated user", async () => {
    const result = await completeTodayPlanTaskAction({
      planDate,
      planTaskId: PLAN_TASK_ID,
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.completeDailyPlanTaskForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
      PLAN_TASK_ID,
    );
  });

  it("rejects unauthenticated plan task completion", async () => {
    mocks.getCurrentSession.mockResolvedValue(null);

    const result = await completeTodayPlanTaskAction({
      planDate,
      planTaskId: PLAN_TASK_ID,
    });

    expect(result).toEqual({
      ok: false,
      error: "Sign in to update your daily plan.",
    });
    expect(mocks.completeDailyPlanTaskForUser).not.toHaveBeenCalled();
  });

  it("does not reveal a plan entry belonging to another user", async () => {
    mocks.completeDailyPlanTaskForUser.mockResolvedValue(false);

    const result = await completeTodayPlanTaskAction({
      planDate,
      planTaskId: USER_B_PLAN_TASK_ID,
    });

    expect(result).toEqual({
      ok: false,
      error: "This planned task is no longer available.",
    });
    expect(mocks.completeDailyPlanTaskForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
      USER_B_PLAN_TASK_ID,
    );
  });

  it("rejects malformed completion input before database access", async () => {
    const result = await completeTodayPlanTaskAction({
      planDate: "not-a-date",
      planTaskId: "not-a-uuid",
    });

    expect(result).toEqual({
      ok: false,
      error: "This planned task is no longer available.",
    });
    expect(mocks.getCurrentSession).not.toHaveBeenCalled();
    expect(mocks.completeDailyPlanTaskForUser).not.toHaveBeenCalled();
  });

  it("returns a safe error when plan task completion fails", async () => {
    mocks.completeDailyPlanTaskForUser.mockRejectedValue(
      new Error("private database detail"),
    );

    const result = await completeTodayPlanTaskAction({
      planDate,
      planTaskId: PLAN_TASK_ID,
    });

    expect(result).toEqual({
      ok: false,
      error: "That task couldn't be completed. Please try again.",
    });
    expect(mocks.logTaskFailure).toHaveBeenCalledWith(
      "today-plan-completion",
      expect.any(Error),
    );
  });

  it("adds an existing inbox task without trusting a client owner ID", async () => {
    const result = await addTodayPlanTaskAction({
      planDate,
      taskId: PLAN_TASK_ID,
    });

    expect(result).toEqual({ ok: true, planTaskId: PLAN_TASK_ID });
    expect(mocks.addTaskToDailyPlanForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
      PLAN_TASK_ID,
    );
  });

  it("removes a planned task for the authenticated owner", async () => {
    const result = await removeTodayPlanTaskAction({
      planDate,
      planTaskId: PLAN_TASK_ID,
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.removeDailyPlanTaskForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
      PLAN_TASK_ID,
    );
  });

  it("does not reveal a plan task belonging to another user on removal", async () => {
    mocks.removeDailyPlanTaskForUser.mockResolvedValue(false);

    const result = await removeTodayPlanTaskAction({
      planDate,
      planTaskId: USER_B_PLAN_TASK_ID,
    });

    expect(result).toEqual({
      ok: false,
      error: "This task is no longer part of the selected plan.",
    });
    expect(mocks.removeDailyPlanTaskForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
      USER_B_PLAN_TASK_ID,
    );
  });

  it("persists a validated task order for the authenticated owner", async () => {
    const planTaskIds = [PLAN_TASK_ID, USER_B_PLAN_TASK_ID];
    const result = await reorderTodayPlanTasksAction({
      planDate,
      planTaskIds,
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.reorderDailyPlanTasksForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
      planTaskIds,
    );
  });

  it("rejects duplicate task positions before database access", async () => {
    const result = await reorderTodayPlanTasksAction({
      planDate,
      planTaskIds: [PLAN_TASK_ID, PLAN_TASK_ID],
    });

    expect(result).toEqual({
      ok: false,
      error: "The task order is invalid or out of date. Reload and try again.",
    });
    expect(mocks.reorderDailyPlanTasksForUser).not.toHaveBeenCalled();
  });

  it("confirms a non-empty plan for the authenticated owner", async () => {
    const result = await confirmTodayPlanAction({ planDate });

    expect(result).toEqual({ ok: true });
    expect(mocks.confirmDailyPlanForUser).toHaveBeenCalledWith(
      USER_A_ID,
      planDate,
    );
  });

  it("does not confirm a missing or empty plan", async () => {
    mocks.confirmDailyPlanForUser.mockResolvedValue(false);

    const result = await confirmTodayPlanAction({ planDate });

    expect(result).toEqual({
      ok: false,
      error: "Add at least one task before confirming today's plan.",
    });
  });
});
