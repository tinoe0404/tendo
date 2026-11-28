import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { expect, test as base } from "@playwright/test";
import * as schema from "../../src/db/schema";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL is required for end-to-end data cleanup.");
}

const testDb = drizzle({
  client: neon(testDatabaseUrl),
  schema,
});

export type TestUser = {
  name: string;
  email: string;
  password: string;
};

export const test = base.extend<{ testUser: TestUser }>({
  testUser: async ({}, use) => {
    const user = {
      name: "Browser Test User",
      email: `tendo-e2e-${randomUUID()}@example.test`,
      password: "e2e-journey-password-2026",
    };

    try {
      await use(user);
    } finally {
      await testDb
        .delete(schema.users)
        .where(eq(schema.users.email, user.email));
    }
  },
});

export { expect };

export async function readUserTasks(email: string) {
  const [user] = await testDb
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (!user) {
    throw new Error("The browser test account was not persisted.");
  }

  return testDb
    .select({
      id: schema.tasks.id,
      title: schema.tasks.title,
      status: schema.tasks.status,
      priority: schema.tasks.priority,
      dueDate: schema.tasks.dueDate,
    })
    .from(schema.tasks)
    .where(eq(schema.tasks.userId, user.id));
}

export async function readPlanEntries(email: string, planDate: string) {
  const [user] = await testDb
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (!user) {
    throw new Error("The browser test account was not persisted.");
  }

  const [plan] = await testDb
    .select({ id: schema.dailyPlans.id })
    .from(schema.dailyPlans)
    .where(
      and(
        eq(schema.dailyPlans.userId, user.id),
        eq(schema.dailyPlans.planDate, planDate),
      ),
    )
    .limit(1);

  if (!plan) {
    return null;
  }

  return testDb
    .select({
      id: schema.dailyPlanTasks.id,
      taskId: schema.dailyPlanTasks.taskId,
      position: schema.dailyPlanTasks.position,
      planStatus: schema.dailyPlanTasks.planStatus,
      carriedForward: schema.dailyPlanTasks.carriedForward,
    })
    .from(schema.dailyPlanTasks)
    .where(
      and(
        eq(schema.dailyPlanTasks.dailyPlanId, plan.id),
        eq(schema.dailyPlanTasks.userId, user.id),
      ),
    )
    .orderBy(asc(schema.dailyPlanTasks.position));
}
