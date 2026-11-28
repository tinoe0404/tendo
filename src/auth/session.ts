import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import {
  createLoginSession,
  deleteSessionByTokenHash,
  findSessionByTokenHash,
} from "../db/queries/auth";
import type { AuthenticatedSession } from "./service";

export const SESSION_COOKIE_NAME = "tendo_session";
export const SESSION_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createSessionCredentials(now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_LIFETIME_SECONDS * 1000);

  return { token, tokenHash: hashSessionToken(token), expiresAt };
}

export async function createUserSession(userId: string, passwordHash: string) {
  const credentials = createSessionCredentials();
  const sessionId = await createLoginSession({
    userId,
    passwordHash,
    tokenHash: credentials.tokenHash,
    expiresAt: credentials.expiresAt,
  });

  return sessionId ? { ...credentials, sessionId } : null;
}

export async function validateSessionToken(
  token: string,
  now = new Date(),
): Promise<AuthenticatedSession | null> {
  if (!SESSION_TOKEN_PATTERN.test(token)) {
    return null;
  }

  const tokenHash = hashSessionToken(token);
  const session = await findSessionByTokenHash(tokenHash);

  if (!session) {
    return null;
  }

  if (session.expiresAt <= now) {
    await deleteSessionByTokenHash(tokenHash);
    return null;
  }

  return session;
}

export async function getCurrentSession(): Promise<AuthenticatedSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;

  return token ? validateSessionToken(token) : null;
}

export async function setSessionCookie(
  token: string,
  expiresAt: Date,
): Promise<void> {
  (await cookies()).set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE_NAME);
}

export async function revokeSessionToken(token: string): Promise<void> {
  if (SESSION_TOKEN_PATTERN.test(token)) {
    await deleteSessionByTokenHash(hashSessionToken(token));
  }
}
