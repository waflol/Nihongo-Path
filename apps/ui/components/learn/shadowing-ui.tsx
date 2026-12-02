import type { ReactNode } from "react";

/*
 * The small building blocks of the shadowing screens (documented in
 * /admin/ui-kit, group "Shadowing"): one icon set, filter chips, the progress
 * line and the loading placeholder. No state, no fetching.
 */

const ICONS = {
  play: <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />,
  pause: <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />,
  prev: <path d="M6 5h2.2v14H6zM19 5.5v13L9.5 12 19 5.5Z" fill="currentColor" />,
  next: <path d="M15.800 5H18v14h-2.200zM5 5.5v13l9.500-6.500L5 5.500Z" fill="currentColor" />,
  replay: <path d="M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500" />,
  loop: <path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4" />,
  settings: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5" />,
  fullscreen: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  headphones: <path d="M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2v-3ZM20 15a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2v-3Z" />,
  mic: <path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3" />,
  pen: <path d="M4 20h4L19 9a2.800 2.800 0 0 0-4-4L4 16v4ZM13.500 6.500l4 4" />,
  search: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4" />,
  lock: <path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3" />,
  spark: <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z" fill="currentColor" />,
  list: <path d="M4 6h11M4 12h11M4 18h7M18 15v6M15 18h6" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
} as const;

export type ShadowIconName = keyof typeof ICONS;
export const SHADOW_ICON_NAMES = Object.keys(ICONS) as ShadowIconName[];

/** A 24×24 icon in the current text colour; decorative (the button carries the label). */
export function ShadowIcon({ name, className = "size-5" }: { name: ShadowIconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
      {ICONS[name]}
    </svg>
  );
}

/** One row of single-choice filters (level, topic). Scrolls sideways on a narrow screen. */
export function FilterChips({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string; count?: number }[];
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
            value === o.value
              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
              : "border-[var(--border)] bg-[var(--background-1)] text-[var(--muted-foreground)] hover:border-[var(--primary)] hover:text-[var(--foreground)]"
          }`}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-xs tabular-nums opacity-70">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** How far through a lesson, with its words. */
export function ProgressLine({ done, total, label }: { done: number; total: number; label?: ReactNode }) {
  const pct = Math.min(100, Math.max(0, (done / Math.max(1, total)) * 100));
  return (
    <span className="block">
      <span role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} className="block h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
        <span className="block h-full rounded-full bg-[var(--primary)] transition-all" style={{ width: `${pct}%` }} />
      </span>
      {label && <span className="mt-1 block text-[11px] text-[var(--muted-foreground)]">{label}</span>}
    </span>
  );
}

/** Placeholder cards while the library loads (same shape as a lesson card, so nothing jumps). */
export function CardSkeletons({ count = 3 }: { count?: number }) {
  return (
    <div role="status" aria-label="Đang tải video" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1900px]:grid-cols-5">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-3">
          <div className="aspect-video rounded-2xl bg-[var(--layer-hover)]" />
          <div className="mt-3 h-4 w-4/5 rounded bg-[var(--layer-hover)]" />
          <div className="mt-2 h-3 w-2/5 rounded bg-[var(--layer-hover)]" />
        </div>
      ))}
    </div>
  );
}
