import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "@/lib/cx";

export type CardPadding = "none" | "sm" | "md" | "lg";
export type CardTone = "default" | "plain" | "interactive";

const PAD: Record<CardPadding, string> = {
  none: "",
  sm: "p-3.5",
  md: "p-5",
  lg: "p-6 sm:p-8",
};

const TONE: Record<CardTone, string> = {
  default: "bg-[var(--background-1)]",
  plain: "bg-[var(--background)]",
  interactive:
    "bg-[var(--background-1)] transition-colors hover:border-[color-mix(in_srgb,var(--primary)_45%,var(--border))]",
};

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: CardPadding;
  tone?: CardTone;
}

/** Standard rounded-2xl surface container (NP-119). */
export function Card({ padding = "md", tone = "default", className, children, ...rest }: CardProps) {
  return (
    <div
      className={cx("rounded-2xl border border-[var(--border)]", TONE[tone], PAD[padding], className)}
      {...rest}
    >
      {children}
    </div>
  );
}

/** Optional card header with title, subtitle and right-aligned actions. */
export function CardHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-[var(--foreground)]">{title}</h3>
        {description && <p className="mt-0.5 text-sm text-[var(--muted-foreground)]">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
