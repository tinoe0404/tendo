import "server-only";

import { lte, sql } from "drizzle-orm";
import { db } from "../client";
import { authLoginRateLimits } from "../schema";

export async function removeExpiredLoginRateLimits(cutoff: Date) {
  await db
    .delete(authLoginRateLimits)
    .where(lte(authLoginRateLimits.windowStartedAt, cutoff));
}

export async function incrementLoginRateLimit(input: {
  keyHash: string;
  now: Date;
  cutoff: Date;
}) {
  const [bucket] = await db
    .insert(authLoginRateLimits)
    .values({
      keyHash: input.keyHash,
      windowStartedAt: input.now,
      attempts: 1,
    })
    .onConflictDoUpdate({
      target: authLoginRateLimits.keyHash,
      set: {
        attempts: sql`CASE
          WHEN ${authLoginRateLimits.windowStartedAt} <= ${input.cutoff} THEN 1
          ELSE ${authLoginRateLimits.attempts} + 1
        END`,
        windowStartedAt: sql`CASE
          WHEN ${authLoginRateLimits.windowStartedAt} <= ${input.cutoff} THEN ${input.now}
          ELSE ${authLoginRateLimits.windowStartedAt}
        END`,
      },
    })
    .returning({ attempts: authLoginRateLimits.attempts });

  if (!bucket) {
    throw new Error("The database did not update the login rate limit.");
  }

  return bucket.attempts;
}

export async function clearLoginRateLimit(keyHash: string) {
  await db
    .delete(authLoginRateLimits)
    .where(sql`${authLoginRateLimits.keyHash} = ${keyHash}`);
}
