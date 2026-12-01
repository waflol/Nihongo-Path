import { cx } from "@/lib/cx";

export type ProgressTone = "primary" | "success" | "warning" | "danger";

const FILL: Record<ProgressTone, string> = {
  primary: "bg-[var(--primary)]",
  success: "bg-[var(--success)]",
  warning: "bg-[var(--warning)]",
  danger: "bg-[var(--destructive)]",
};

/** Accessible progress bar (NP-119). */
export function Progress({
  value,
  max = 100,
  label,
  showValue = false,
  tone = "primary",
  size = "md",
  className,
}: {
  value: number;
  max?: number;
  label?: string;
  showValue?: boolean;
  tone?: ProgressTone;
  size?: "sm" | "md";
  className?: string;
}) {
  const safeMax = Math.max(1, max);
  const clamped = Math.min(safeMax, Math.max(0, value));
  const pct = Math.round((clamped / safeMax) * 100);

  return (
    <div className={cx("w-full", className)}>
      {(label || showValue) && (
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[var(--foreground)]">{label}</span>
          {showValue && <span className="font-mono tabular-nums text-[var(--muted-foreground)]">{pct}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-label={label ?? "Tiến độ"}
        className={cx("w-full overflow-hidden rounded-full bg-[var(--surface-2)]", size === "sm" ? "h-1.5" : "h-2.5")}
      >
        <div
          className={cx("h-full rounded-full transition-all duration-300 motion-reduce:transition-none", FILL[tone])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
