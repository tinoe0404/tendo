import "server-only";

import { and, desc, eq, inArray } from "drizzle-orm";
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

export async function listActiveTasksForUser(userId: string) {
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
    .limit(100);
}
