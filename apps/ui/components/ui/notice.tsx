import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type NoticeTone = "info" | "success" | "warning" | "danger";

const TONE: Record<NoticeTone, string> = {
  info: "border-[color-mix(in_srgb,var(--primary)_30%,var(--border))] border-l-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_7%,transparent)]",
  success:
    "border-[color-mix(in_srgb,var(--success)_35%,var(--border))] border-l-[var(--success)] bg-[color-mix(in_srgb,var(--success)_8%,transparent)]",
  warning:
    "border-[color-mix(in_srgb,var(--warning)_35%,var(--border))] border-l-[var(--warning)] bg-[color-mix(in_srgb,var(--warning)_8%,transparent)]",
  danger:
    "border-[color-mix(in_srgb,var(--destructive)_35%,var(--border))] border-l-[var(--destructive)] bg-[color-mix(in_srgb,var(--destructive)_8%,transparent)]",
};

const TITLE: Record<NoticeTone, string> = {
  info: "text-[var(--primary-700)] dark:text-[var(--primary)]",
  success: "text-[var(--success)]",
  warning: "text-[var(--warning)]",
  danger: "text-[var(--destructive)]",
};

/** Inline callout / alert box (NP-119). */
export function Notice({
  tone = "info",
  title,
  actions,
  children,
  className,
}: {
  tone?: NoticeTone;
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cx("rounded-xl border border-l-[3px] px-4 py-3 text-sm text-[var(--foreground)]", TONE[tone], className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {title && <p className={cx("font-semibold", TITLE[tone])}>{title}</p>}
          <div className={cx("text-[var(--muted-foreground-1)]", Boolean(title) && "mt-0.5")}>{children}</div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
