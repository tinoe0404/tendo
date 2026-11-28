"use server";

import {
  createTaskSchema,
  rescheduleTaskSchema,
  taskCompletionSchema,
  taskIdSchema,
  updateTaskSchema,
} from "@/schemas/task";
import { getCurrentSession } from "@/auth/session";
import {
  createTaskForUser,
  deleteTaskForUser,
  rescheduleTaskForUser,
  setTaskCompletionForUser,
  updateTaskForUser,
} from "@/db/queries/tasks";
import { logTaskFailure } from "@/tasks/log";

type CreateTaskActionResult =
  | {
      ok: true;
      task: Awaited<ReturnType<typeof createTaskForUser>>;
    }
  | {
      ok: false;
      error: string;
    };

type TaskMutationResult = { ok: true } | { ok: false; error: string };

function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getTaskFields(formData: FormData) {
  return {
    title: getFormString(formData, "title"),
    description: getFormString(formData, "description"),
    priority: getFormString(formData, "priority"),
    dueDate: getFormString(formData, "dueDate"),
    estimatedDuration: getFormString(formData, "estimatedDuration"),
  };
}

export async function createTaskAction(
  formData: FormData,
): Promise<CreateTaskActionResult> {
  const parsed = createTaskSchema.safeParse(getTaskFields(formData));

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check the task details.",
    };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to create a task." };
    }

    const task = await createTaskForUser(session.user.id, parsed.data);
    return { ok: true, task };
  } catch (error) {
    logTaskFailure("create", error);
    return {
      ok: false,
      error: "We couldn't save that task. Please try again.",
    };
  }
}

export async function updateTaskAction(
  formData: FormData,
): Promise<TaskMutationResult> {
  const parsed = updateTaskSchema.safeParse({
    taskId: getFormString(formData, "taskId"),
    ...getTaskFields(formData),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check the task details.",
    };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to update a task." };
    }

    const { taskId, ...input } = parsed.data;
    const updated = await updateTaskForUser(session.user.id, taskId, input);

    if (!updated) {
      return { ok: false, error: "This task is no longer available." };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("update", error);
    return {
      ok: false,
      error: "We couldn't update that task. Please try again.",
    };
  }
}

export async function rescheduleTaskAction(input: {
  taskId: string;
  dueDate: string;
}): Promise<TaskMutationResult> {
  const parsed = rescheduleTaskSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Choose a valid due date.",
    };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to reschedule a task." };
    }

    const updated = await rescheduleTaskForUser(
      session.user.id,
      parsed.data.taskId,
      parsed.data.dueDate,
    );

    if (!updated) {
      return { ok: false, error: "This active task is no longer available." };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("reschedule", error);
    return {
      ok: false,
      error: "We couldn't update that due date. Please try again.",
    };
  }
}

export async function deleteTaskAction(
  taskId: string,
): Promise<TaskMutationResult> {
  const parsedTaskId = taskIdSchema.safeParse(taskId);

  if (!parsedTaskId.success) {
    return { ok: false, error: "This task is no longer available." };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to delete a task." };
    }

    const deleted = await deleteTaskForUser(session.user.id, parsedTaskId.data);

    if (!deleted) {
      return { ok: false, error: "This task is no longer available." };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("delete", error);
    return {
      ok: false,
      error: "We couldn't delete that task. Please try again.",
    };
  }
}

export async function setTaskCompletionAction(
  taskId: string,
  completed: boolean,
): Promise<TaskMutationResult> {
  const parsed = taskCompletionSchema.safeParse({ taskId, completed });

  if (!parsed.success) {
    return { ok: false, error: "This task is no longer available." };
  }

  try {
    const session = await getCurrentSession();

    if (!session) {
      return { ok: false, error: "Sign in to update task status." };
    }

    const updated = await setTaskCompletionForUser(
      session.user.id,
      parsed.data.taskId,
      parsed.data.completed,
    );

    if (!updated) {
      return { ok: false, error: "This task is no longer available." };
    }

    return { ok: true };
  } catch (error) {
    logTaskFailure("completion", error);
    return {
      ok: false,
      error: "We couldn't update that task. Please try again.",
    };
  }
}
