import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";
import { getCurrentSession } from "@/auth/session";
import { Button } from "@/components/ui/button";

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

  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/dashboard" className="font-semibold tracking-[0.18em]">
            TENDO
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/settings/password"
              className="text-muted-foreground hover:text-foreground text-sm"
            >
              Password
            </Link>
            <form action={logoutAction}>
              <Button type="submit" variant="outline" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-12">{children}</main>
    </div>
  );
}
