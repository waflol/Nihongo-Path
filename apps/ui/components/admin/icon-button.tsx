import type { ReactNode } from "react";

/** Square icon-only action button; pass SVG path(s) as children (24x24 viewBox). */
export function IconButton({
  label,
  onClick,
  disabled,
  tone = "default",
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "primary" | "muted" | "danger";
  children: ReactNode;
}) {
  const colors = {
    default: "border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)]",
    muted: "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]",
    primary: "border-[var(--primary)] text-[var(--primary)] hover:bg-[var(--layer-hover)]",
    danger: "border-[var(--destructive)] text-[var(--destructive)] hover:bg-[#fef2f2]",
  }[tone];
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border disabled:opacity-60 ${colors}`}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </button>
  );
}
