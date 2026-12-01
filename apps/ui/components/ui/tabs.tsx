"use client";

import { useRef, type KeyboardEvent } from "react";
import { cx } from "@/lib/cx";

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  disabled?: boolean;
}

/**
 * Pill tab bar with full ARIA keyboard navigation (←/→/Home/End) matching
 * the admin mobile bar and ui-kit navigation (NP-119).
 */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel = "Các mục",
  className,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
  className?: string;
}) {
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    const enabled = items.map((item, i) => (item.disabled ? -1 : i)).filter((i) => i >= 0);
    if (enabled.length === 0) return;
    const pos = enabled.indexOf(idx);
    let targetIdx: number | undefined;
    if (e.key === "ArrowRight") targetIdx = enabled[(pos + 1) % enabled.length];
    else if (e.key === "ArrowLeft") targetIdx = enabled[(pos - 1 + enabled.length) % enabled.length];
    else if (e.key === "Home") targetIdx = enabled[0];
    else if (e.key === "End") targetIdx = enabled[enabled.length - 1];
    if (targetIdx === undefined) return;
    e.preventDefault();
    onChange(items[targetIdx].id);
    btnRefs.current[targetIdx]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cx("flex gap-1.5 overflow-x-auto pb-0.5", className)}
    >
      {items.map((item, i) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cx(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]",
              "disabled:cursor-not-allowed disabled:opacity-50",
              active
                ? "border-[color-mix(in_srgb,var(--primary)_45%,transparent)] bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-[var(--primary-700)] dark:text-[var(--primary)]"
                : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]",
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className="rounded-full bg-[var(--surface-1)] px-1.5 py-0.2 text-[11px] tabular-nums text-[var(--muted-foreground)]">
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
