"use server";

import { createTaskSchema } from "@/schemas/task";
import { getCurrentSession } from "@/auth/session";
import { createTaskForUser } from "@/db/queries/tasks";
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

function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function createTaskAction(
  formData: FormData,
): Promise<CreateTaskActionResult> {
  const parsed = createTaskSchema.safeParse({
    title: getFormString(formData, "title"),
    description: getFormString(formData, "description"),
    priority: getFormString(formData, "priority"),
    dueDate: getFormString(formData, "dueDate"),
    estimatedDuration: getFormString(formData, "estimatedDuration"),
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
