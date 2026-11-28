import "server-only";

import { createHmac } from "node:crypto";
import {
  clearLoginRateLimit,
  incrementLoginRateLimit,
  removeExpiredLoginRateLimits,
} from "../db/queries/auth-rate-limit";

const WINDOW_MILLISECONDS = 15 * 60 * 1000;
const EMAIL_ATTEMPT_LIMIT = 5;
const IP_ATTEMPT_LIMIT = 30;

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 bytes.");
  }

  return secret;
}

function hashIdentifier(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

export async function isLoginAttemptAllowed(
  email: string,
  ipAddress?: string,
): Promise<boolean> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - WINDOW_MILLISECONDS);
  const secret = getAuthSecret();
  const emailKeyHash = hashIdentifier(secret, `email:${email}`);
  const ipKeyHash = ipAddress
    ? hashIdentifier(secret, `ip:${ipAddress}`)
    : null;

  await removeExpiredLoginRateLimits(cutoff);
  const attempts = await Promise.all([
    incrementLoginRateLimit({ keyHash: emailKeyHash, now, cutoff }),
    ...(ipKeyHash
      ? [incrementLoginRateLimit({ keyHash: ipKeyHash, now, cutoff })]
      : []),
  ]);

  return (
    attempts[0] <= EMAIL_ATTEMPT_LIMIT &&
    (ipKeyHash === null || attempts[1] <= IP_ATTEMPT_LIMIT)
  );
}

export async function clearEmailLoginRateLimit(email: string): Promise<void> {
  const secret = getAuthSecret();
  await clearLoginRateLimit(hashIdentifier(secret, `email:${email}`));
}
