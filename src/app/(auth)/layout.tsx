import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/auth/session";

export const instant = false;

export default async function AuthenticationLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (await getCurrentSession()) {
    redirect("/dashboard");
  }

  return children;
}
