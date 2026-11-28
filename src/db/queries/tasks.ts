import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  or,
  sql,
} from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import type { CreateTaskInput, TaskInboxFilters } from "@/schemas/task";
import { db } from "../client";
import { taskCompletionHistory, tasks } from "../schema";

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

export async function rescheduleTaskForUser(
  userId: string,
  taskId: string,
  dueDate: string,
): Promise<boolean> {
  const [task] = await db
    .update(tasks)
    .set({ dueDate, updatedAt: new Date() })
    .where(
      and(
        eq(tasks.id, taskId),
        eq(tasks.userId, userId),
        inArray(tasks.status, ["open", "in_progress"]),
      ),
    )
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

export type ActiveTaskListOptions = {
  limit?: number;
  filters?: TaskInboxFilters;
  todayDate?: string;
};

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function getTaskSortOrder(sort: TaskInboxFilters["sort"]): SQL[] {
  switch (sort) {
    case "oldest":
      return [asc(tasks.createdAt), asc(tasks.id)];
    case "due-date":
      return [
        sql`${tasks.dueDate} asc nulls last`,
        desc(tasks.createdAt),
        desc(tasks.id),
      ];
    case "priority":
      return [
        sql`case ${tasks.priority} when 'high' then 0 when 'medium' then 1 else 2 end asc`,
        desc(tasks.createdAt),
        desc(tasks.id),
      ];
    case "duration":
      return [
        sql`${tasks.estimatedDuration} asc nulls last`,
        desc(tasks.createdAt),
        desc(tasks.id),
      ];
    case "recent":
      return [desc(tasks.createdAt), desc(tasks.id)];
  }
}

export async function listActiveTasksForUser(
  userId: string,
  options: ActiveTaskListOptions = {},
) {
  const { filters, todayDate, limit = 100 } = options;
  const conditions = [
    eq(tasks.userId, userId),
    inArray(tasks.status, ["open", "in_progress"]),
  ];

  if (filters?.q) {
    const pattern = `%${escapeLikePattern(filters.q)}%`;
    const searchCondition = or(
      ilike(tasks.title, pattern),
      ilike(tasks.description, pattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (filters && filters.priority !== "all") {
    conditions.push(eq(tasks.priority, filters.priority));
  }

  if (filters && filters.due !== "all") {
    if (!todayDate) {
      throw new Error("A UTC date is required for due-date filtering.");
    }

    if (filters.due === "overdue") {
      conditions.push(lt(tasks.dueDate, todayDate));
    } else if (filters.due === "today") {
      conditions.push(eq(tasks.dueDate, todayDate));
    } else if (filters.due === "upcoming") {
      conditions.push(gt(tasks.dueDate, todayDate));
    } else if (filters.due === "no-date") {
      conditions.push(isNull(tasks.dueDate));
    }
  }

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
    .where(and(...conditions))
    .orderBy(...getTaskSortOrder(filters?.sort ?? "recent"))
    .limit(Math.min(Math.max(limit, 1), 100));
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

export type CompletedTaskHistoryFilters = {
  q?: string;
  from?: string;
  to?: string;
  sort: "newest" | "oldest";
  page: number;
  pageSize: number;
};

function utcDateStart(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function nextUtcDateStart(date: string): Date {
  const nextDate = utcDateStart(date);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  return nextDate;
}

export async function listCompletedTaskHistoryForUser(
  userId: string,
  filters: CompletedTaskHistoryFilters,
) {
  const conditions = [eq(taskCompletionHistory.userId, userId)];

  if (filters.q) {
    conditions.push(
      ilike(taskCompletionHistory.title, `%${escapeLikePattern(filters.q)}%`),
    );
  }

  if (filters.from) {
    conditions.push(
      gte(taskCompletionHistory.completedAt, utcDateStart(filters.from)),
    );
  }

  if (filters.to) {
    conditions.push(
      lt(taskCompletionHistory.completedAt, nextUtcDateStart(filters.to)),
    );
  }

  const where = and(...conditions);
  const orderBy =
    filters.sort === "oldest"
      ? [asc(taskCompletionHistory.completedAt), asc(taskCompletionHistory.id)]
      : [
          desc(taskCompletionHistory.completedAt),
          desc(taskCompletionHistory.id),
        ];
  const [totalResult, completions] = await Promise.all([
    db.select({ total: count() }).from(taskCompletionHistory).where(where),
    db
      .select({
        id: taskCompletionHistory.id,
        taskId: taskCompletionHistory.taskId,
        title: taskCompletionHistory.title,
        description: taskCompletionHistory.description,
        priority: taskCompletionHistory.priority,
        dueDate: taskCompletionHistory.dueDate,
        estimatedDuration: taskCompletionHistory.estimatedDuration,
        completedAt: taskCompletionHistory.completedAt,
      })
      .from(taskCompletionHistory)
      .where(where)
      .orderBy(...orderBy)
      .limit(filters.pageSize)
      .offset((filters.page - 1) * filters.pageSize),
  ]);
  const total = totalResult[0]?.total ?? 0;

  return {
    completions,
    total,
    page: filters.page,
    pageSize: filters.pageSize,
    pageCount: Math.ceil(total / filters.pageSize),
  };
}
