"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MiniPopup, MinimizeButton, useMinimizedPopups } from "@/components/progress-popup";
import { useConfirm } from "@/components/learn/use-confirm";

/** A background PDF reading job, as the API reports it. */
export interface PdfJob {
  id: string;
  deckId: string;
  fileName: string;
  status: "running" | "done" | "error";
  done: number;
  total: number;
  rows?: number;
  error?: string;
  /** OCR'd PDFs: rows per page (for the page-by-page check). */
  pages?: { n: number; rows: number; ok: boolean; lostKanji?: number; numIssues?: number }[];
  /** Rows the last confirmed import rejected. */
  importErrors?: { rowNumber: number; no?: number; front: string; back: string; error: string }[];
  /** `table`: a CSV/XLSX/text-PDF file shown in blocks of rows (no page images, no re-reading). */
  kind?: "pdf" | "table";
  /** Table files read from a PDF: each block is one PDF page. */
  byPage?: boolean;
  /** Set on a deck's saved review: false when the viewer did not import it (read-only). */
  mine?: boolean;
  /** Pages being read again in the background. */
  retry?: { total: number; done: number; queue: number[] };
}

/** A preview / confirm run that is checking an import file (Hán Việt, readings, meanings). */
export interface CheckTask {
  id: string;
  deckId: string;
  fileName: string;
  status: "running" | "done" | "error";
  error?: string;
  phase: string;
  done: number;
  total: number;
}

/** One line of a PDF read's event log. */
export interface PdfJobLogLine {
  at: string;
  level: "info" | "warn" | "error";
  msg: string;
}

/** Fired by the wizard right after it starts a job, so the tracker starts polling at once. */
export const JOB_STARTED_EVENT = "import-job-started";

const SEEN_KEY = "import-jobs-seen";
const POLL_MS = 2500;
const JOB_TITLE = "Đọc PDF từ vựng";

/** Same badge / button colours as the exam-import card (`exam-import-tracker.tsx`). */
const BADGE = {
  active: "bg-[color-mix(in_srgb,var(--primary)_16%,transparent)] text-[var(--primary)]",
  done: "bg-[#22c55e]/15 text-[#15803d] dark:text-[#86efac]",
  failed: "bg-[#ef4444]/15 text-[#dc2626] dark:text-[#fca5a5]",
};
const BTN = "flex h-7 w-7 items-center justify-center rounded-md border text-sm transition-colors";
const TONE = {
  cancel: `${BTN} border-[#ef4444]/40 bg-[#ef4444]/10 text-[#dc2626] hover:bg-[#ef4444]/25 dark:text-[#fca5a5]`,
  log: `${BTN} border-[#3b82f6]/40 bg-[#3b82f6]/10 text-[#2563eb] hover:bg-[#3b82f6]/25 dark:text-[#93c5fd]`,
  page: `${BTN} border-[color-mix(in_srgb,var(--primary)_40%,transparent)] bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-[var(--primary)] hover:bg-[color-mix(in_srgb,var(--primary)_25%,transparent)]`,
};

/** Repair UTF-8 text that was accidentally decoded as Latin-1 by an upload parser. */
export function displayFileName(value: string): string {
  if (!/[ÃÂà-ÿ]/.test(value)) return value;
  try {
    const repaired = decodeURIComponent(
      Array.from(value, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, "0")}`).join(""),
    );
    return repaired.includes("�") ? value : repaired;
  } catch {
    return value;
  }
}

function readSeen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}
/** Hide a job's card for good (used when the wizard cancels or abandons it). */
export function dismissImportJob(id: string) {
  writeSeen([...new Set([...readSeen(), id])]);
  window.dispatchEvent(new Event(JOB_STARTED_EVENT)); // tracker: re-read the list + the seen ids
}

function writeSeen(ids: string[]) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids.slice(-30)));
  } catch {
    /* storage unavailable */
  }
}

/**
 * Floating progress for PDF files being read in the background. Mounted once
 * in the root layout, so it keeps polling while the user moves between pages;
 * when a job finishes it shows a card (and a browser notification when
 * allowed) with a link back to the import wizard to review the result.
 */
export function ImportJobTracker() {
  const [jobs, setJobs] = useState<PdfJob[]>([]);
  const [tasks, setTasks] = useState<CheckTask[]>([]);
  const { isMinimized, setMinimized } = useMinimizedPopups();
  const [signedIn, setSignedIn] = useState(true);
  const notified = useRef<Set<string>>(new Set());
  const [seenIds, setSeenIds] = useState<string[]>(() => readSeen());
  const pollRef = useRef<() => Promise<void>>(async () => {});
  const firstPoll = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [logFor, setLogFor] = useState<string | null>(null);
  const [log, setLog] = useState<PdfJobLogLine[]>([]);
  const logForRef = useRef<string | null>(null);
  const { confirm, dialog } = useConfirm();

  const poll = useCallback(async () => {
    const res = await fetch("/api/import", { cache: "no-store" }).catch(() => null);
    if (!res) {
      timer.current = setTimeout(() => void pollRef.current(), POLL_MS * 2); // offline: retry slowly
      return;
    }
    if (res.status === 401) {
      setSignedIn(false);
      return;
    }
    const list = res.ok ? ((await res.json().catch(() => [])) as PdfJob[]) : [];
    setJobs(list);
    const tres = await fetch("/api/import?tasks=1", { cache: "no-store" }).catch(() => null);
    const tlist = tres?.ok ? ((await tres.json().catch(() => [])) as CheckTask[]) : [];
    setTasks(Array.isArray(tlist) ? tlist : []);
    const open = logForRef.current;
    if (open) {
      const lr = await fetch(`/api/import?job=${encodeURIComponent(open)}&log=1`, { cache: "no-store" }).catch(() => null);
      const body = lr?.ok ? ((await lr.json().catch(() => null)) as { log?: PdfJobLogLine[] } | null) : null;
      if (body?.log) setLog(body.log);
    }
    const initial = firstPoll.current;
    firstPoll.current = false;
    for (const j of list) {
      // Jobs already finished when the page loaded stay as cards but don't re-notify.
      if (!initial && j.status !== "running" && !notified.current.has(j.id) && !readSeen().includes(j.id)) {
        notified.current.add(j.id);
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification(j.status === "done" ? "Đã đọc xong PDF" : "Đọc PDF thất bại", {
            body: j.status === "done" ? `${j.fileName}: ${j.rows ?? 0} dòng — quay lại để xem` : (j.error ?? j.fileName),
          });
        }
      }
    }
    if (list.some((j) => j.status === "running" || j.retry) || (Array.isArray(tlist) && tlist.some((t) => t.status === "running"))) {
      timer.current = setTimeout(() => void pollRef.current(), POLL_MS);
    }
  }, []);

  useEffect(() => {
    pollRef.current = poll;
    timer.current = setTimeout(() => void poll(), 0);
    const onStart = () => {
      if (timer.current) clearTimeout(timer.current);
      setSeenIds(readSeen());
      void poll();
    };
    window.addEventListener(JOB_STARTED_EVENT, onStart);
    return () => {
      window.removeEventListener(JOB_STARTED_EVENT, onStart);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [poll]);

  function dismiss(id: string) {
    const next = [...new Set([...readSeen(), id])];
    writeSeen(next);
    setSeenIds(next);
    if (logForRef.current === id) toggleLog(id);
  }

  /** ☰ on a job card: show / hide its event log inside the card. */
  function toggleLog(id: string) {
    const next = logForRef.current === id ? null : id;
    logForRef.current = next;
    setLogFor(next);
    setLog([]);
    if (next) {
      if (timer.current) clearTimeout(timer.current);
      void pollRef.current();
    }
  }

  /** ✕ on a job card: delete the job (and its saved pages) from the DB, not just hide it. */
  function removeJob(id: string) {
    dismiss(id);
    setJobs((prev) => prev.filter((j) => j.id !== id));
    void fetch(`/api/import?job=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
  }

  /** Stop a PDF still being read (the server deletes it, pages read so far included). */
  async function cancelJob(j: PdfJob) {
    const ok = await confirm({
      title: "Dừng đọc PDF?",
      message: `Dừng đọc "${displayFileName(j.fileName)}". ${j.done > 0 ? `${j.done}/${j.total} trang đã đọc` : "Phần đã đọc"} sẽ bị xóa và không khôi phục được.`,
      confirmLabel: "Dừng đọc",
      cancelLabel: "Tiếp tục đọc",
      tone: "danger",
    });
    if (ok) removeJob(j.id);
  }

  /** ✕ on a finished card: delete the read result (asks first — it cannot be undone). */
  async function deleteResult(j: PdfJob) {
    const ok = await confirm({
      title: "Xóa kết quả đọc?",
      message: `Kết quả đọc và phần kiểm tra từng trang của "${displayFileName(j.fileName)}" sẽ bị xóa. Thẻ đã nhập vào bộ thẻ không bị ảnh hưởng.`,
      confirmLabel: "Xóa",
      cancelLabel: "Giữ lại",
      tone: "danger",
    });
    if (ok) removeJob(j.id);
  }

  if (!signedIn) return null;
  const visible = jobs.filter((j) => j.status === "running" || j.retry || !seenIds.includes(j.id));
  const visibleTasks = tasks.filter((t) => t.status === "running" || !seenIds.includes(t.id));
  if (visible.length === 0 && visibleTasks.length === 0) return null;

  function cancelTask(id: string) {
    void fetch(`/api/import?progress=${encodeURIComponent(id)}`, { method: "DELETE" })
      .catch(() => null)
      .finally(() => window.dispatchEvent(new Event(JOB_STARTED_EVENT)));
  }

  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      <div className="pointer-events-auto contents">{dialog}</div>
      {visibleTasks.map((t) => {
        const pct = t.total > 0 ? Math.round((t.done / t.total) * 100) : 0;
        const href = `${window.location.pathname.startsWith("/learn") ? "/learn/import" : "/admin/import"}?task=${t.id}`;
        const key = `check:${t.id}`;
        if (isMinimized(key)) {
          return (
            <MiniPopup
              key={t.id}
              title={displayFileName(t.fileName)}
              glyph=""
              value={t.status === "running" ? `${pct}%` : t.status === "done" ? "Hoàn tất" : "Lỗi"}
              pct={t.status === "running" ? pct : undefined}
              onExpand={() => setMinimized(key, false)}
            />
          );
        }
        const active = t.status === "running";
        const failed = t.status === "error";
        const title = displayFileName(t.fileName);
        const statusText = active
          ? `${t.phase || "Đang kiểm tra"} ${t.done}/${t.total} (${pct}%) — bạn có thể sang trang khác`
          : failed
            ? (t.error ?? "Kiểm tra thất bại")
            : "Đã kiểm tra xong.";
        return (
          <div key={t.id} className="pointer-events-auto w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--background-1)] p-3 text-sm shadow-xl">
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate font-semibold text-[var(--foreground)]" title={title}>{title}</p>
              {active && <span className="shrink-0 text-lg font-semibold tabular-nums text-[var(--foreground)]">{t.total > 0 ? `${pct}%` : "…"}</span>}
              <MinimizeButton onClick={() => setMinimized(key, true)} />
            </div>
            <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--layer)]">
              <div className={`h-full rounded-full transition-all duration-500 ${failed ? "bg-[var(--muted-foreground)]" : !active ? "bg-[#22c55e]" : "bg-[var(--primary)]"}`} style={{ width: `${active ? Math.max(pct, 4) : pct}%` }} />
            </div>
            <p className={`mt-2 text-xs ${failed ? "text-[#b91c1c]" : "text-[var(--muted-foreground)]"}`}>{statusText}</p>
            {!active && <Link href={href} onClick={() => dismiss(t.id)} className="mt-1 inline-block text-xs font-medium text-[var(--primary)] hover:underline">Xem kết quả →</Link>}
          </div>
        );
      })}
      {visible.map((j) => {
        const retrying = j.status === "done" && !!j.retry;
        const active = j.status === "running" || retrying;
        const failed = j.status === "error";
        const preparing = j.status === "running" && j.total === 0;
        const pct = j.retry && retrying
          ? Math.round((j.retry.done / Math.max(j.retry.total, 1)) * 100)
          : j.status === "done"
            ? 100
            : j.total > 0
              ? Math.round((j.done / j.total) * 100)
              : 0;
        const name = displayFileName(j.fileName);
        const base = window.location.pathname.startsWith("/learn") ? "/learn/import" : "/admin/import";
        const href = `${base}?job=${j.id}`;
        const key = `pdf:${j.id}`;
        const showLog = logFor === j.id;
        const toReview = j.pages?.filter((p) => !p.ok || p.rows === 0 || (p.lostKanji ?? 0) > 0).length ?? 0;
        const badge = failed ? BADGE.failed : active ? BADGE.active : BADGE.done;
        const glyph = failed ? "✕" : active ? "読" : "✓";
        const subtitle = active ? name : failed ? (j.error ?? "Đọc PDF thất bại") : `Hoàn tất · ${name}`;
        const progress = j.retry && retrying
          ? `Đọc lại ${Math.min(j.retry.done + 1, j.retry.total)}/${j.retry.total} trang`
          : preparing
            ? "Đang chuẩn bị…"
            : j.total > 0
              ? `${j.done}/${j.total} trang`
              : null;
        if (isMinimized(key)) {
          return (
            <MiniPopup
              key={j.id}
              title={JOB_TITLE}
              glyph={glyph}
              badge={badge}
              value={active ? (preparing ? "…" : `${pct}%`) : failed ? "Lỗi" : "Hoàn tất"}
              pct={active ? pct : undefined}
              onExpand={() => setMinimized(key, false)}
            />
          );
        }
        return (
          <div key={j.id} className="pointer-events-auto overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background-1)] shadow-xl">
            <div className="flex items-center gap-2 p-3">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-semibold ${badge}`} aria-hidden="true">
                {glyph}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--foreground)]">{JOB_TITLE}</p>
                <p className="truncate text-xs text-[var(--muted-foreground)]" title={name}>
                  {subtitle}
                </p>
              </div>
              {active && <span className="text-lg font-semibold tabular-nums text-[var(--foreground)]">{preparing ? "…" : `${pct}%`}</span>}
              <MinimizeButton onClick={() => setMinimized(key, true)} />
              {!active && (
                <button
                  type="button"
                  onClick={() => void deleteResult(j)}
                  aria-label="Xóa"
                  title="Xóa kết quả đọc này"
                  className="rounded-md px-1.5 py-0.5 text-[var(--muted-foreground)] hover:bg-[var(--layer)] hover:text-[var(--foreground)]"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="px-3 pb-3">
              <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-[var(--layer)]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    failed
                      ? "bg-[var(--muted-foreground)]"
                      : !active
                        ? "bg-[#22c55e]"
                        : `bg-gradient-to-r from-[var(--primary)] to-[color-mix(in_srgb,var(--primary)_55%,#22c55e)] ${preparing ? "animate-pulse" : ""}`
                  }`}
                  style={{ width: `${active ? Math.max(pct, 4) : pct}%` }}
                />
              </div>
              {(progress || (j.status === "done" && !retrying)) && (
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--muted-foreground)]">
                  {progress && <span className="tabular-nums">{progress}</span>}
                  {j.status === "done" && (
                    <span className="rounded-full bg-[#22c55e]/15 px-2 py-0.5 font-semibold text-[#15803d] dark:text-[#86efac]">{j.rows ?? 0} dòng</span>
                  )}
                  {toReview > 0 && (
                    <span className="rounded-full bg-[#f59e0b]/20 px-2 py-0.5 font-semibold text-[#b45309] dark:text-[#fbbf24]">{toReview} trang cần xem lại</span>
                  )}
                </div>
              )}

              <div className="mt-3 flex items-center gap-1.5">
                {j.status === "running" && (
                  <button type="button" className={TONE.cancel} onClick={() => void cancelJob(j)} title="Dừng đọc" aria-label="Dừng đọc">
                    ✕
                  </button>
                )}
                <Link
                  href={href}
                  onClick={active ? undefined : () => dismiss(j.id)}
                  className={TONE.page}
                  title={active ? "Mở trang nhập" : "Xem kết quả"}
                  aria-label={active ? "Mở trang nhập" : "Xem kết quả"}
                >
                  ▤
                </Link>
                <button
                  type="button"
                  className={`${TONE.log} ${showLog ? "ring-2 ring-[#3b82f6]/40" : ""}`}
                  onClick={() => toggleLog(j.id)}
                  title={showLog ? "Ẩn log" : "Xem log"}
                  aria-label={showLog ? "Ẩn log" : "Xem log"}
                  aria-pressed={showLog}
                >
                  ☰
                </button>
                <Link href={`${base}/${j.id}/log`} className={TONE.page} title="Mở trang log" aria-label="Mở trang log">
                  ↗
                </Link>
              </div>
              {showLog && (
                <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-lg bg-[var(--layer)] p-2 text-xs">
                  {log.length === 0 && <li className="text-[var(--muted-foreground)]">Chưa có dòng log.</li>}
                  {[...log].reverse().map((l, i) => (
                    <li key={i} className="text-[var(--foreground)]">
                      <span className="mr-1 tabular-nums text-[var(--muted-foreground)]">{new Date(l.at).toLocaleTimeString("vi-VN")}</span>
                      <span className={l.level === "error" ? "text-[#dc2626] dark:text-[#fca5a5]" : l.level === "warn" ? "text-[#b45309] dark:text-[#fbbf24]" : ""}>{l.msg}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
