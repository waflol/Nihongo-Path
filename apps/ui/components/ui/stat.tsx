import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { Badge, type BadgeTone } from "./badge";

/** Standard KPI / summary stat tile (NP-119). */
export function Stat({
  label,
  value,
  note,
  trend,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  note?: ReactNode;
  trend?: { value: string; tone?: BadgeTone };
  className?: string;
}) {
  return (
    <div className={cx("rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-[var(--muted-foreground)]">{label}</span>
        {trend && <Badge tone={trend.tone ?? "neutral"}>{trend.value}</Badge>}
      </div>
      <p className="mt-1.5 text-2xl font-bold tabular-nums text-[var(--foreground)]">{value}</p>
      {note && <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{note}</p>}
    </div>
  );
}
