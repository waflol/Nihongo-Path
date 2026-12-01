import type { HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "danger";

const TONE: Record<BadgeTone, string> = {
  neutral: "bg-[var(--surface-1)] text-[var(--muted-foreground-2)]",
  primary: "bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-[var(--primary-700)] dark:text-[var(--primary)]",
  success: "bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-[var(--success)]",
  warning: "bg-[color-mix(in_srgb,var(--warning)_14%,transparent)] text-[var(--warning)]",
  danger: "bg-[color-mix(in_srgb,var(--destructive)_14%,transparent)] text-[var(--destructive)]",
};

const DOT: Record<BadgeTone, string> = {
  neutral: "bg-[var(--muted-foreground)]",
  primary: "bg-[var(--primary)]",
  success: "bg-[var(--success)]",
  warning: "bg-[var(--warning)]",
  danger: "bg-[var(--destructive)]",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

/** Pill status badge with WCAG AA contrast in both light and dark modes (NP-119). */
export function Badge({ tone = "neutral", dot = false, className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        TONE[tone],
        className,
      )}
      {...rest}
    >
      {dot && <span aria-hidden="true" className={cx("size-1.5 rounded-full", DOT[tone])} />}
      {children}
    </span>
  );
}
