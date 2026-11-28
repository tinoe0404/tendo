import "server-only";

import { eq } from "drizzle-orm";
import type { ProfileUpdateInput } from "@/schemas/profile";
import { db } from "../client";
import { users } from "../schema";

export async function updateProfileForUser(
  userId: string,
  input: ProfileUpdateInput,
) {
  const [profile] = await db
    .update(users)
    .set({ name: input.name, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning({
      name: users.name,
      email: users.email,
    });

  return profile ?? null;
}
