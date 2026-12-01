import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Dashed empty-state placeholder (NP-119). */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] px-6 py-10 text-center",
        className,
      )}
    >
      {icon && (
        <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-[var(--surface-1)] text-[var(--muted-foreground)]">
          {icon}
        </div>
      )}
      <p className="text-base font-semibold text-[var(--foreground)]">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-[var(--muted-foreground)]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
