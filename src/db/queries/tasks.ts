import "server-only";

import { and, count, desc, eq, inArray } from "drizzle-orm";
import type { CreateTaskInput } from "@/schemas/task";
import { db } from "../client";
import { tasks } from "../schema";

export async function createTaskForUser(
  userId: string,
  input: CreateTaskInput,
) {
  const [task] = await db
    .insert(tasks)
    .values({
      userId,
      title: input.title,
      description: input.description ?? null,
      priority: input.priority ?? "medium",
      status: "open",
      dueDate: input.dueDate ?? null,
      estimatedDuration: input.estimatedDuration ?? null,
      completedAt: null,
    })
    .returning({
      id: tasks.id,
      title: tasks.title,
      description: tasks.description,
      priority: tasks.priority,
      status: tasks.status,
      dueDate: tasks.dueDate,
      estimatedDuration: tasks.estimatedDuration,
    });

  if (!task) {
    throw new Error("The database did not return the created task.");
  }

  return task;
}

export async function updateTaskForUser(
  userId: string,
  taskId: string,
  input: CreateTaskInput,
): Promise<boolean> {
  const [task] = await db
    .update(tasks)
    .set({
      title: input.title,
      description: input.description ?? null,
      priority: input.priority ?? "medium",
      dueDate: input.dueDate ?? null,
      estimatedDuration: input.estimatedDuration ?? null,
      updatedAt: new Date(),
    })
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
    .returning({ id: tasks.id });

  return task !== undefined;
}

export async function deleteTaskForUser(
  userId: string,
  taskId: string,
): Promise<boolean> {
  const [task] = await db
    .delete(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
    .returning({ id: tasks.id });

  return task !== undefined;
}

export async function setTaskCompletionForUser(
  userId: string,
  taskId: string,
  completed: boolean,
): Promise<boolean> {
  const updatedAt = new Date();
  const [updatedTask] = await db
    .update(tasks)
    .set(
      completed
        ? { status: "completed", completedAt: updatedAt, updatedAt }
        : { status: "open", completedAt: null, updatedAt },
    )
    .where(
      and(
        eq(tasks.id, taskId),
        eq(tasks.userId, userId),
        completed
          ? inArray(tasks.status, ["open", "in_progress"])
          : eq(tasks.status, "completed"),
      ),
    )
    .returning({ id: tasks.id });

  if (updatedTask) {
    return true;
  }

  const [existingTask] = await db
    .select({ status: tasks.status })
    .from(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
    .limit(1);

  if (!existingTask) {
    return false;
  }

  return completed
    ? existingTask.status === "completed"
    : existingTask.status === "open" || existingTask.status === "in_progress";
}

export async function getTaskCountsForUser(userId: string) {
  const statusCounts = await db
    .select({ status: tasks.status, count: count() })
    .from(tasks)
    .where(eq(tasks.userId, userId))
    .groupBy(tasks.status);

  const active = statusCounts.reduce(
    (total, row) =>
      row.status === "open" || row.status === "in_progress"
        ? total + row.count
        : total,
    0,
  );
  const completed = statusCounts.reduce(
    (total, row) => (row.status === "completed" ? total + row.count : total),
    0,
  );

  return { active, completed, total: active + completed };
}

export async function listActiveTasksForUser(userId: string, limit = 100) {
  return db
    .select({
      id: tasks.id,
      title: tasks.title,
      description: tasks.description,
      priority: tasks.priority,
      status: tasks.status,
      dueDate: tasks.dueDate,
      estimatedDuration: tasks.estimatedDuration,
    })
    .from(tasks)
    .where(
      and(
        eq(tasks.userId, userId),
        inArray(tasks.status, ["open", "in_progress"]),
      ),
    )
    .orderBy(desc(tasks.createdAt))
    .limit(limit);
}

export async function listCompletedTasksForUser(userId: string) {
  return db
    .select({
      id: tasks.id,
      title: tasks.title,
      description: tasks.description,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      estimatedDuration: tasks.estimatedDuration,
      completedAt: tasks.completedAt,
    })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.status, "completed")))
    .orderBy(desc(tasks.completedAt));
}
