import type { ReactNode } from "react";

export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="bg-muted/30 flex min-h-screen items-center justify-center px-5 py-12">
      <section className="bg-card w-full max-w-md space-y-8 rounded-2xl border p-7 shadow-sm sm:p-9">
        <header className="space-y-5">
          <p className="text-primary text-sm font-semibold tracking-[0.22em]">
            TENDO
          </p>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="text-muted-foreground text-sm leading-6">
              {description}
            </p>
          </div>
        </header>
        {children}
        <div className="text-muted-foreground border-t pt-5 text-center text-sm">
          {footer}
        </div>
      </section>
    </main>
  );
}
