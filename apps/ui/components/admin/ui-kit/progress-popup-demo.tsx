"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { MiniPopup, MinimizeButton } from "@/components/progress-popup";

/*
 * Demo of the floating progress popup (expanded card ⇄ minimized pill), built
 * like the real trackers (components/learn/recheck-tracker.tsx). Local state
 * only: it does not touch the shared "progress-popups-minimized" storage key,
 * so the real popups keep their own minimized state.
 *
 * Status colours copy the trackers as they are today (hex); they move to
 * --success / --warning tokens with NP-119.
 */

type Status = "running" | "paused" | "error" | "done";

const TOTAL = 40;

const STATUS_LABEL: Record<Status, string> = {
  running: "Đang chạy",
  paused: "Tạm dừng",
  error: "Lỗi",
  done: "Hoàn tất",
};

const BADGE: Record<Status, string> = {
  running: "bg-[color-mix(in_srgb,var(--primary)_16%,transparent)] text-[var(--primary)]",
  paused: "bg-[#f59e0b]/20 text-[#b45309] dark:text-[#fbbf24]",
  error: "bg-[#ef4444]/15 text-[#dc2626] dark:text-[#fca5a5]",
  done: "bg-[#22c55e]/15 text-[#15803d] dark:text-[#86efac]",
};

const GLYPH: Record<Status, string> = { running: "漢", paused: "⏸", error: "✕", done: "✓" };

const ctl =
  "flex h-8 w-8 items-center justify-center rounded-lg border text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]";
const TONE = {
  pause: `${ctl} border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#b45309] hover:bg-[#f59e0b]/25 dark:text-[#fbbf24]`,
  resume: `${ctl} border-[#22c55e]/40 bg-[#22c55e]/15 text-[#15803d] hover:bg-[#22c55e]/30 dark:text-[#86efac]`,
  cancel: `${ctl} border-[#ef4444]/40 bg-[#ef4444]/10 text-[#dc2626] hover:bg-[#ef4444]/25 dark:text-[#fca5a5]`,
};

const pill = (active: boolean) =>
  "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)] " +
  (active
    ? "border-[color-mix(in_srgb,var(--primary)_45%,transparent)] bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-[var(--primary)]"
    : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]");

export function ProgressPopupDemo() {
  const [status, setStatus] = useState<Status>("running");
  const [done, setDone] = useState(8);
  const [minimized, setMinimized] = useState(false);
  const [closed, setClosed] = useState(false);
  const [docked, setDocked] = useState(false);
  /** The real popup dock rendered by app/layout.tsx, so the demo stacks with real jobs instead of covering them. */
  const [dockEl, setDockEl] = useState<HTMLElement | null>(null);
  const [cancelled, setCancelled] = useState(false);

  // Running reaches the end on its own → shown as done.
  const st: Status = status === "running" && done >= TOTAL ? "done" : status;
  const pct = Math.round((done / TOTAL) * 100);
  const active = st === "running" || st === "paused";

  useEffect(() => {
    if (st !== "running") return;
    // ~1 card/s: slow enough to click the buttons before it finishes.
    const t = setInterval(() => setDone((d) => Math.min(TOTAL, d + 1)), 1000);
    return () => clearInterval(t);
  }, [st]);

  function pick(next: Status) {
    setStatus(next);
    setCancelled(false);
    setClosed(false);
    if (next === "running" && done >= TOTAL) setDone(0);
    if (next === "done") setDone(TOTAL);
  }

  function showDocked(on: boolean) {
    setDocked(on);
    setDockEl(on ? document.querySelector<HTMLElement>("body > div.fixed.bottom-4.right-4") : null);
  }

  function restart() {
    setDone(0);
    setStatus("running");
    setCancelled(false);
    setClosed(false);
    setMinimized(false);
  }

  const subtitle =
    st === "paused" ? "Đã tạm dừng" : st === "running" ? "N5 – Bài 1 · 40 thẻ" : st === "error" ? (cancelled ? "Đã huỷ" : "AI không phản hồi (hết thời gian chờ)") : "Hoàn tất";
  const miniValue = active ? `${pct}%` : st === "error" ? "Lỗi" : "Hoàn tất";

  const popup = closed ? null : minimized ? (
    <MiniPopup
      title="Kiểm tra Hán Việt"
      glyph={GLYPH[st]}
      badge={BADGE[st]}
      value={miniValue}
      pct={active ? pct : undefined}
      onExpand={() => setMinimized(false)}
    />
  ) : (
    <div className="pointer-events-auto overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background-1)] shadow-xl">
      <div className="flex items-center gap-2 p-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-semibold ${BADGE[st]}`} aria-hidden="true">
          {GLYPH[st]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[var(--foreground)]">Kiểm tra Hán Việt</p>
          <p className="truncate text-xs text-[var(--muted-foreground)]">{subtitle}</p>
        </div>
        {active && <span className="text-lg font-semibold tabular-nums text-[var(--foreground)]">{pct}%</span>}
        <MinimizeButton onClick={() => setMinimized(true)} />
        {!active && (
          <button
            type="button"
            onClick={() => setClosed(true)}
            aria-label="Đóng"
            className="rounded-md px-1.5 py-0.5 text-[var(--muted-foreground)] hover:bg-[var(--layer)] hover:text-[var(--foreground)]"
          >
            ✕
          </button>
        )}
      </div>
      <div className="px-3 pb-3">
        <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ" className="h-2 overflow-hidden rounded-full bg-[var(--layer)]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              st === "paused" || st === "error"
                ? "bg-[var(--muted-foreground)]"
                : st === "done"
                  ? "bg-[#22c55e]"
                  : "bg-gradient-to-r from-[var(--primary)] to-[color-mix(in_srgb,var(--primary)_55%,#22c55e)]"
            }`}
            style={{ width: `${active ? Math.max(pct, 4) : pct}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--muted-foreground)]">
          <span className="tabular-nums">
            {done}/{TOTAL} thẻ
          </span>
          <span className="rounded-full bg-[#22c55e]/15 px-2 py-0.5 font-semibold text-[#15803d] dark:text-[#86efac]">{Math.floor(done / 5)} đã sửa</span>
          {done > 10 && <span className="rounded-full bg-[#f59e0b]/20 px-2 py-0.5 font-semibold text-[#b45309] dark:text-[#fbbf24]">2 cần xem xét</span>}
        </div>
        {active && (
          <div className="mt-3 flex items-center gap-1.5">
            {st === "running" ? (
              <button type="button" className={TONE.pause} onClick={() => setStatus("paused")} title="Tạm dừng" aria-label="Tạm dừng">
                ⏸
              </button>
            ) : (
              <button type="button" className={TONE.resume} onClick={() => setStatus("running")} title="Tiếp tục" aria-label="Tiếp tục">
                ▶
              </button>
            )}
            <button
              type="button"
              className={TONE.cancel}
              onClick={() => {
                setStatus("error");
                setCancelled(true);
              }}
              title="Huỷ"
              aria-label="Huỷ"
            >
              ✕
            </button>
          </div>
        )}
      </div>
    </div>
  );

  // Fallback when the layout dock is missing: same classes as app/layout.tsx.
  const dock = (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2">{popup}</div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Trạng thái tác vụ mẫu">
        <span className="mr-1 text-xs text-[var(--muted-foreground)]">Trạng thái:</span>
        {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
          <button key={s} type="button" aria-pressed={st === s} onClick={() => pick(s)} className={pill(st === s)}>
            {STATUS_LABEL[s]}
          </button>
        ))}
        <button type="button" onClick={restart} className={pill(false)}>
          ↺ Chạy lại từ đầu
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Vị trí hiển thị">
        <span className="mr-1 text-xs text-[var(--muted-foreground)]">Hiển thị:</span>
        <button type="button" aria-pressed={!docked} onClick={() => showDocked(false)} className={pill(!docked)}>
          Trong khung này
        </button>
        <button type="button" aria-pressed={docked} onClick={() => showDocked(true)} className={pill(docked)}>
          Góc dưới phải màn hình (như thật)
        </button>
        <span className="text-xs text-[var(--muted-foreground)]">
          {minimized ? "Đang thu nhỏ — bấm viên thuốc để phóng to." : "Bấm — để thu nhỏ."}
        </span>
      </div>

      {docked ? (
        <p className="rounded-xl border border-dashed border-[var(--border)] px-4 py-3 text-sm text-[var(--muted-foreground)]">
          Popup đang hiện ở góc dưới bên phải màn hình, xếp cùng các popup tác vụ thật (nếu đang có).
        </p>
      ) : (
        <div className="flex w-[22rem] max-w-full flex-col gap-2">{popup}</div>
      )}
      {closed && (
        <button type="button" onClick={() => setClosed(false)} className={pill(false)}>
          Đã đóng — hiện lại
        </button>
      )}
      {docked && (dockEl ? createPortal(popup, dockEl) : createPortal(dock, document.body))}
    </div>
  );
}
