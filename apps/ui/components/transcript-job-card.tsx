"use client";

import { useEffect, useState, type ReactNode } from "react";
import { MinimizeButton } from "@/components/progress-popup";

/** The same badge colours as the PDF-reading card (`import-job-tracker.tsx`). */
export const TRANSCRIPT_BADGE = {
  running: "bg-[color-mix(in_srgb,var(--primary)_16%,transparent)] text-[var(--primary)]",
  done: "bg-[#22c55e]/15 text-[#15803d] dark:text-[#86efac]",
  stopped: "bg-[#f59e0b]/20 text-[#b45309] dark:text-[#fbbf24]",
  error: "bg-[#ef4444]/15 text-[#dc2626] dark:text-[#fca5a5]",
};
export const TRANSCRIPT_GLYPH = { running: "聴", done: "✓", stopped: "■", error: "✕" };

const BTN = "flex h-7 items-center justify-center rounded-md border px-2 text-xs font-medium transition-colors";
export const CARD_ACTION = {
  stop: `${BTN} border-[#ef4444]/40 bg-[#ef4444]/10 text-[#dc2626] hover:bg-[#ef4444]/25 dark:text-[#fca5a5]`,
  open: `${BTN} border-[color-mix(in_srgb,var(--primary)_40%,transparent)] bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-[var(--primary)] hover:bg-[color-mix(in_srgb,var(--primary)_25%,transparent)]`,
  log: `${BTN} border-[#3b82f6]/40 bg-[#3b82f6]/10 text-[#2563eb] hover:bg-[#3b82f6]/25 dark:text-[#93c5fd]`,
};

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const s = Math.max(0, Math.floor((now - since) / 1000));
  return <span className="tabular-nums">{`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}</span>;
}

/**
 * The floating progress card of one AI transcript (documented in /admin/ui-kit):
 * percent by finished 5-minute windows, running time, actions and an optional log.
 */
export function TranscriptJobCard({
  status,
  name,
  done,
  total,
  startedAt,
  message,
  log,
  actions,
  onMinimize,
  onClose,
}: {
  status: keyof typeof TRANSCRIPT_GLYPH;
  /** The video's title. */
  name: string;
  /** 5-minute windows finished / in all. */
  done: number;
  total: number;
  startedAt?: number;
  /** One line under the bar: what is happening, or what to do next. */
  message: string;
  log?: { at: number; level: "info" | "error"; msg: string }[];
  actions?: ReactNode;
  onMinimize: () => void;
  /** Remove a finished card. */
  onClose?: () => void;
}) {
  const [showLog, setShowLog] = useState(false);
  const running = status === "running";
  const pct = status === "done" ? 100 : Math.round((done / Math.max(1, total)) * 100);
  return (
    <div className="pointer-events-auto overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background-1)] shadow-xl">
      <div className="flex items-center gap-2 p-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-semibold ${TRANSCRIPT_BADGE[status]}`} aria-hidden="true">
          {TRANSCRIPT_GLYPH[status]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[var(--foreground)]">Tạo transcript bằng AI</p>
          <p className="truncate text-xs text-[var(--muted-foreground)]" title={name}>{name}</p>
        </div>
        {running && <span className="text-lg font-semibold tabular-nums text-[var(--foreground)]">{pct}%</span>}
        <MinimizeButton onClick={onMinimize} />
        {onClose && !running && (
          <button type="button" onClick={onClose} aria-label="Đóng thẻ" title="Đóng thẻ" className="rounded-md px-1.5 py-0.5 text-[var(--muted-foreground)] hover:bg-[var(--layer)] hover:text-[var(--foreground)]">
            ✕
          </button>
        )}
      </div>
      <div className="px-3 pb-3">
        <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-[var(--layer)]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              status === "done"
                ? "bg-[#22c55e]"
                : running
                  ? "animate-pulse bg-gradient-to-r from-[var(--primary)] to-[color-mix(in_srgb,var(--primary)_55%,#22c55e)]"
                  : "bg-[var(--muted-foreground)]"
            }`}
            style={{ width: `${running ? Math.max(pct, 6) : pct}%` }}
          />
        </div>
        {running && (
          <p className="mt-2 flex justify-between gap-2 text-xs text-[var(--muted-foreground)]">
            <span className="tabular-nums">Đoạn {Math.min(done + 1, total)}/{total}</span>
            {startedAt !== undefined && <Elapsed since={startedAt} />}
          </p>
        )}
        <p className={`mt-1 text-xs ${status === "error" ? "text-[#dc2626] dark:text-[#fca5a5]" : "text-[var(--muted-foreground)]"}`}>{message}</p>
        {(actions || log) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {actions}
            {log && (
              <button type="button" className={CARD_ACTION.log} aria-pressed={showLog} onClick={() => setShowLog((v) => !v)}>
                ☰ {showLog ? "Ẩn log" : "Log"}
              </button>
            )}
          </div>
        )}
        {showLog && log && (
          <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-lg bg-[var(--layer)] p-2 text-xs">
            {[...log].reverse().map((l, i) => (
              <li key={i} className="text-[var(--foreground)]">
                <span className="mr-1 tabular-nums text-[var(--muted-foreground)]">{new Date(l.at).toLocaleTimeString("vi-VN")}</span>
                <span className={l.level === "error" ? "text-[#dc2626] dark:text-[#fca5a5]" : ""}>{l.msg}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
