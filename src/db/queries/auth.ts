import "server-only";

import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, sqlClient } from "../client";
import { sessions, users } from "../schema";

const publicUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string().email(),
});

export type PublicUser = z.infer<typeof publicUserSchema>;

export async function createUserAndSession(input: {
  name: string;
  email: string;
  passwordHash: string;
  tokenHash: string;
  expiresAt: Date;
}): Promise<PublicUser | null> {
  const rows = await sqlClient`
    WITH new_user AS (
      INSERT INTO users (name, email, password_hash)
      VALUES (${input.name}, ${input.email}, ${input.passwordHash})
      ON CONFLICT (lower(email)) DO NOTHING
      RETURNING id, name, email
    ),
    new_session AS (
      INSERT INTO sessions (user_id, token_hash, expires_at)
      SELECT id, ${input.tokenHash}, ${input.expiresAt} FROM new_user
      RETURNING id
    )
    SELECT id, name, email FROM new_user
  `;
  const result = z.array(publicUserSchema).safeParse(rows);

  if (!result.success) {
    throw new Error("The database returned an invalid user record.");
  }

  return result.data[0] ?? null;
}

export async function findUserForLogin(email: string) {
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);

  return user ?? null;
}

export async function findUserForPasswordChange(userId: string) {
  const [user] = await db
    .select({
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return user ?? null;
}

export async function createLoginSession(input: {
  userId: string;
  passwordHash: string;
  tokenHash: string;
  expiresAt: Date;
}): Promise<string | null> {
  const [, rows] = await sqlClient.transaction([
    sqlClient`
      SELECT id
      FROM users
      WHERE id = ${input.userId} AND password_hash = ${input.passwordHash}
      FOR UPDATE
    `,
    sqlClient`
      INSERT INTO sessions (user_id, token_hash, expires_at)
      SELECT id, ${input.tokenHash}, ${input.expiresAt}
      FROM users
      WHERE id = ${input.userId} AND password_hash = ${input.passwordHash}
      RETURNING id
    `,
  ]);
  const result = z.array(z.object({ id: z.string().uuid() })).safeParse(rows);

  if (!result.success) {
    throw new Error("The database returned an invalid session record.");
  }

  return result.data[0]?.id ?? null;
}

export async function findSessionByTokenHash(tokenHash: string) {
  const [session] = await db
    .select({
      id: sessions.id,
      userId: users.id,
      expiresAt: sessions.expiresAt,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);

  return session ?? null;
}

export async function deleteSessionByTokenHash(tokenHash: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function updatePasswordAndRevokeOtherSessions(input: {
  userId: string;
  currentSessionId: string;
  passwordHash: string;
  expectedPasswordHash: string;
}): Promise<boolean> {
  const [, rows] = await sqlClient.transaction([
    sqlClient`
      SELECT id
      FROM users
      WHERE id = ${input.userId}
      FOR UPDATE
    `,
    sqlClient`
      WITH updated_user AS (
        UPDATE users
        SET password_hash = ${input.passwordHash}, updated_at = now()
        WHERE id = ${input.userId}
          AND password_hash = ${input.expectedPasswordHash}
        RETURNING id
      ),
      revoked_sessions AS (
        DELETE FROM sessions
        WHERE user_id = (SELECT id FROM updated_user)
          AND id <> ${input.currentSessionId}
        RETURNING id
      )
      SELECT EXISTS (SELECT 1 FROM updated_user) AS updated
    `,
  ]);
  const result = z.array(z.object({ updated: z.boolean() })).safeParse(rows);

  if (!result.success) {
    throw new Error("The database returned an invalid password update result.");
  }

  return result.data[0]?.updated ?? false;
}
