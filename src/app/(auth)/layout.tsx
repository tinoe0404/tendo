import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentSession } from "@/auth/session";

export const instant = false;

export default async function AuthenticationLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();

  if (await getCurrentSession()) {
    redirect("/dashboard");
  }

  return children;
}
