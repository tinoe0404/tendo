import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";

export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-title font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground max-w-2xl text-sm leading-6">
          {description}
        </p>
      </header>
      <Card className="min-h-64 justify-center">
        <EmptyState
          title="Coming in a later phase"
          description="This page is a placeholder. Task and planning features are not implemented yet."
        />
      </Card>
    </section>
  );
}
