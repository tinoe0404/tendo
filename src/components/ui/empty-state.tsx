import { useId, type ReactNode } from "react";
import { cn } from "cn";

type EmptyStateProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "flex flex-col items-center justify-center px-4 py-12 text-center",
        className,
      )}
    >
      {icon && (
        <div
          aria-hidden="true"
          className="bg-muted text-muted-foreground mb-4 flex size-12 items-center justify-center rounded-full [&_svg]:size-5"
        >
          {icon}
        </div>
      )}
      <h2 id={titleId} className="text-base font-semibold tracking-tight">
        {title}
      </h2>
      {description && (
        <p className="text-muted-foreground mt-2 max-w-sm text-sm leading-6">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </section>
  );
}
