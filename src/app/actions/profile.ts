"use server";

import { redirect } from "next/navigation";
import { getCurrentSession } from "@/auth/session";
import { logAuthFailure } from "@/auth/log";
import { updateProfileForUser } from "@/db/queries/profile";
import { profileUpdateSchema } from "@/schemas/profile";

export type ProfileActionState = {
  error?: string;
  success?: string;
};

function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function updateProfileAction(
  _previousState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const parsed = profileUpdateSchema.safeParse({
    name: getFormString(formData, "name"),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Check your name and try saving again.",
    };
  }

  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  try {
    const profile = await updateProfileForUser(session.user.id, parsed.data);

    if (!profile) {
      return {
        error: "Your profile is no longer available. Please sign in again.",
      };
    }

    return { success: "Profile updated." };
  } catch (error) {
    logAuthFailure("profile update", error);
    return {
      error: "We couldn't update your profile right now. Please try again.",
    };
  }
}
