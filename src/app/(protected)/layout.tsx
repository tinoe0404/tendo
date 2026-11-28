import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/auth/session";
import { ApplicationShell } from "@/components/app/application-shell";

export const instant = false;

export default async function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getCurrentSession();

  if (!session) {
    redirect("/login");
  }

  return <ApplicationShell user={session.user}>{children}</ApplicationShell>;
}
