import "server-only";

import {
  createUserAndSession,
  findUserForLogin,
  findUserForPasswordChange,
  updatePasswordAndRevokeOtherSessions,
  type PublicUser,
} from "../db/queries/auth";
import type { PasswordChangeInput, RegistrationInput } from "../schemas/auth";
import { clearEmailLoginRateLimit, isLoginAttemptAllowed } from "./rate-limit";
import { hashPassword, verifyPassword } from "./password";
import { createSessionCredentials, createUserSession } from "./session";

// Keeps password verification work comparable for unknown email addresses.
const dummyPasswordHash =
  "$argon2id$v=19$m=65536,t=3,p=1$u+VpA0wuLKHRzSxw9kB/og$s3QltanZkVHbDYgMYi1fB2p8qgeyOd2R51ecYGeHaHg";

export type AuthenticatedUser = Pick<PublicUser, "id" | "name" | "email">;

export interface AuthenticatedSession {
  id: string;
  userId: string;
  expiresAt: Date;
  user: AuthenticatedUser;
}

export async function registerAccount(
  input: RegistrationInput,
): Promise<{ user: PublicUser; token: string; expiresAt: Date } | null> {
  const passwordHash = await hashPassword(input.password);
  const credentials = createSessionCredentials();
  const user = await createUserAndSession({
    name: input.name,
    email: input.email,
    passwordHash,
    tokenHash: credentials.tokenHash,
    expiresAt: credentials.expiresAt,
  });

  return user
    ? {
        user,
        token: credentials.token,
        expiresAt: credentials.expiresAt,
      }
    : null;
}

export async function login(
  email: string,
  password: string,
  ipAddress?: string,
): Promise<{ user: AuthenticatedUser; token: string; expiresAt: Date } | null> {
  const normalizedEmail = email.trim().toLowerCase();

  if (!(await isLoginAttemptAllowed(normalizedEmail, ipAddress))) {
    return null;
  }

  const user = await findUserForLogin(normalizedEmail);
  const passwordHash = user?.passwordHash ?? dummyPasswordHash;
  const passwordIsValid = await verifyPassword(passwordHash, password);

  if (!user || !passwordIsValid) {
    return null;
  }

  const credentials = await createUserSession(user.id, user.passwordHash);

  if (!credentials) {
    return null;
  }

  await clearEmailLoginRateLimit(normalizedEmail);

  return {
    user: { id: user.id, name: user.name, email: user.email },
    token: credentials.token,
    expiresAt: credentials.expiresAt,
  };
}

export async function changePassword(
  input: PasswordChangeInput,
  userId: string,
  currentSessionId: string,
): Promise<boolean> {
  const user = await findUserForPasswordChange(userId);

  if (
    !user ||
    !(await verifyPassword(user.passwordHash, input.currentPassword))
  ) {
    return false;
  }

  const passwordHash = await hashPassword(input.newPassword);
  return updatePasswordAndRevokeOtherSessions({
    userId,
    currentSessionId,
    passwordHash,
    expectedPasswordHash: user.passwordHash,
  });
}
