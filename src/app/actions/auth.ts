"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  loginSchema,
  passwordChangeSchema,
  registrationSchema,
} from "@/schemas/auth";
import { changePassword, login, registerAccount } from "@/auth/service";
import {
  clearSessionCookie,
  getCurrentSession,
  revokeSessionToken,
  setSessionCookie,
  SESSION_COOKIE_NAME,
} from "@/auth/session";
import { logAuthFailure } from "@/auth/log";

export interface AuthActionState {
  error?: string;
  success?: string;
}

function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function getClientIpAddress(): Promise<string | undefined> {
  const requestHeaders = await headers();
  const value =
    requestHeaders.get("x-real-ip") ??
    requestHeaders.get("x-forwarded-for")?.split(",")[0];

  return value?.trim().slice(0, 128) || undefined;
}

export async function registerAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = registrationSchema.safeParse({
    name: getFormString(formData, "name"),
    email: getFormString(formData, "email"),
    password: getFormString(formData, "password"),
    confirmPassword: getFormString(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return {
      error:
        "Check the form details. Passwords must match and be at least 12 characters.",
    };
  }

  try {
    const result = await registerAccount(parsed.data);

    if (!result) {
      return { error: "Unable to create an account with those details." };
    }

    await setSessionCookie(result.token, result.expiresAt);
  } catch (error) {
    logAuthFailure("registration", error);
    return {
      error: "We could not create your account right now. Please try again.",
    };
  }

  redirect("/dashboard");
}

export async function loginAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: getFormString(formData, "email"),
    password: getFormString(formData, "password"),
  });

  if (!parsed.success) {
    return { error: "Invalid email or password." };
  }

  try {
    const result = await login(
      parsed.data.email,
      parsed.data.password,
      await getClientIpAddress(),
    );

    if (!result) {
      return { error: "Invalid email or password." };
    }

    await setSessionCookie(result.token, result.expiresAt);
  } catch (error) {
    logAuthFailure("login", error);
    return {
      error: "We could not sign you in right now. Please try again later.",
    };
  }

  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  const sessionToken = (await cookies()).get(SESSION_COOKIE_NAME)?.value;

  if (sessionToken) {
    await revokeSessionToken(sessionToken);
  }

  await clearSessionCookie();
  redirect("/login");
}

export async function changePasswordAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  const parsed = passwordChangeSchema.safeParse({
    currentPassword: getFormString(formData, "currentPassword"),
    newPassword: getFormString(formData, "newPassword"),
    confirmPassword: getFormString(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return {
      error:
        "Check the form details. Your new password must be at least 12 characters and must match.",
    };
  }

  try {
    const changed = await changePassword(
      parsed.data,
      session.user.id,
      session.id,
    );

    if (!changed) {
      return { error: "The current password is incorrect." };
    }

    return {
      success: "Password updated. Other active sessions have been signed out.",
    };
  } catch (error) {
    logAuthFailure("password change", error);
    return {
      error: "We could not update your password right now. Please try again.",
    };
  }
}
