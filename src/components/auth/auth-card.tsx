import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";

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
    <main className="bg-muted/40 px-page flex min-h-screen items-center justify-center py-12">
      <Card className="bg-card w-full max-w-md gap-0 border shadow-sm">
        <CardHeader className="gap-6 p-7 sm:p-9">
          <p className="text-primary text-sm font-semibold tracking-[0.22em]">
            TENDO
          </p>
          <div className="space-y-2">
            <h1 className="text-title font-semibold tracking-tight">{title}</h1>
            <p className="text-muted-foreground text-sm leading-6">
              {description}
            </p>
          </div>
        </CardHeader>
        <CardContent className="px-7 pb-7 sm:px-9 sm:pb-9">
          {children}
        </CardContent>
        <CardFooter className="text-muted-foreground justify-center border-t px-7 py-5 text-center text-sm sm:px-9">
          {footer}
        </CardFooter>
      </Card>
    </main>
  );
}
