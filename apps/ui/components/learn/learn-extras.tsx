"use client";

import { useEffect, useState, type ReactNode } from "react";

/** Button that opens a modal (own scroll) so the /learn page itself never scrolls. */
export function ExtraDialog({
  label,
  title,
  children,
  ariaLabel,
  className = "px-4",
}: {
  label: ReactNode;
  title: string;
  children: ReactNode;
  /** Needed when `label` is an icon. */
  ariaLabel?: string;
  /** Trigger width/padding; defaults to a text button. */
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={className + " inline-flex h-10 sm:h-11 items-center justify-center rounded-xl border border-[var(--border)] text-sm font-medium sm:h-auto sm:rounded-full sm:py-1.5 text-[var(--foreground)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"}
      >
        {label}
      </button>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setOpen(false)}
        >
          {/* Phones: a sheet from the bottom edge; wider screens: a centred card. */}
          <div
            className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--background-1)] px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-3xl sm:pt-4 [&_section]:mt-0"
            onClick={(e) => e.stopPropagation()}
          >
            <span aria-hidden="true" className="mx-auto mb-2 block h-1 w-10 rounded-full bg-[var(--border)] sm:hidden" />
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold tracking-tight text-[var(--foreground)]">{title}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng"
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--layer)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <div className="grid gap-5 divide-y divide-[var(--border)] [&>*+*]:pt-5">{children}</div>
          </div>
        </div>
      )}
    </>
  );
}
