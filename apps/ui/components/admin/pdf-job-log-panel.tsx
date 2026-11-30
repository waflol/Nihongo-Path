"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { JOB_STARTED_EVENT, displayFileName, type PdfJob, type PdfJobLogLine } from "@/components/admin/import-job-tracker";
import { useConfirm } from "@/components/learn/use-confirm";

type Job = PdfJob & { createdAt?: number | string; finishedAt?: number | string };

/**
 * Log page of one vocabulary PDF read: progress, counters and the full event
 * log (start, each page, re-reads, outcome). Same layout as the exam-import
 * log page; `base` is the import page it belongs to (admin or learner).
 */
export function PdfJobLogPanel({ jobId, base }: { jobId: string; base: "/admin/import" | "/learn/import" }) {
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [log, setLog] = useState<PdfJobLogLine[]>([]);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "warn" | "error">("all");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollRef = useRef<() => Promise<void>>(async () => {});
  const { confirm, dialog } = useConfirm();

  const poll = useCallback(async () => {
    const res = await fetch(`/api/import?job=${encodeURIComponent(jobId)}&log=1`, { cache: "no-store" }).catch(() => null);
    const body = res?.ok ? ((await res.json().catch(() => null)) as { job?: Job; log?: PdfJobLogLine[] } | null) : null;
    if (!body?.job) {
      setError(true);
      return;
    }
    setError(false);
    setJob(body.job);
    setLog(body.log ?? []);
    if (body.job.status === "running" || body.job.retry) timer.current = setTimeout(() => void pollRef.current(), 2000);
  }, [jobId]);

  useEffect(() => {
    pollRef.current = poll;
    timer.current = setTimeout(() => void poll(), 0);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [poll]);

  /** Stopping a read deletes it on the server (pages read so far included), so go back to the import page. */
  async function cancel() {
    const ok = await confirm({
      title: "Dừng đọc PDF?",
      message: `Dừng đọc "${job ? displayFileName(job.fileName) : "PDF này"}". ${job && job.done > 0 ? `${job.done}/${job.total} trang đã đọc` : "Phần đã đọc"} sẽ bị xóa và không khôi phục được.`,
      confirmLabel: "Dừng đọc",
      cancelLabel: "Tiếp tục đọc",
      tone: "danger",
    });
    if (!ok) return;
    if (timer.current) clearTimeout(timer.current);
    await fetch(`/api/import?job=${encodeURIComponent(jobId)}`, { method: "DELETE" }).catch(() => null);
    window.dispatchEvent(new Event(JOB_STARTED_EVENT)); // wake the floating tracker too
    router.push(base);
  }

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...log]
      .reverse()
      .filter((l) => (filter === "all" || l.level === filter) && (!q || l.msg.toLowerCase().includes(q)));
  }, [log, search, filter]);
  const warns = log.filter((l) => l.level === "warn").length;
  const errs = log.filter((l) => l.level === "error").length;

  const retrying = job?.status === "done" && !!job.retry;
  const active = job?.status === "running" || retrying;
  const pct = !job
    ? 0
    : job.retry && retrying
      ? Math.round((job.retry.done / Math.max(job.retry.total, 1)) * 100)
      : job.status === "done"
        ? 100
        : job.total > 0
          ? Math.round((job.done / job.total) * 100)
          : 0;
  const toReview = job?.pages?.filter((p) => !p.ok || p.rows === 0 || (p.lostKanji ?? 0) > 0).length ?? 0;
  const state = !job
    ? null
    : retrying
      ? ["Đang đọc lại", "bg-[color-mix(in_srgb,var(--primary)_16%,transparent)] text-[var(--primary)]"]
      : {
          running: ["Đang đọc", "bg-[color-mix(in_srgb,var(--primary)_16%,transparent)] text-[var(--primary)]"],
          done: ["Hoàn tất", "bg-[#22c55e]/15 text-[#15803d] dark:text-[#86efac]"],
          error: [job.error ?? "Đã dừng", "bg-[#ef4444]/15 text-[#dc2626] dark:text-[#fca5a5]"],
        }[job.status];
  const levelTone = {
    info: "text-[var(--foreground)]",
    warn: "text-[#b45309] dark:text-[#fbbf24]",
    error: "text-[#dc2626] dark:text-[#fca5a5]",
  };
  const levelName = { info: "Thông tin", warn: "Cảnh báo", error: "Lỗi" };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      {dialog}
      <Link href={base} className="text-xs font-medium text-[var(--primary)] hover:underline">
        ← Quay lại nhập thẻ
      </Link>
      {job?.status === "done" && (
        <Link href={`${base}?job=${jobId}`} className="ml-4 text-xs font-medium text-[var(--primary)] hover:underline">
          Xem kết quả →
        </Link>
      )}
      <div className="mt-3 flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--primary)_16%,transparent)] text-2xl font-semibold text-[var(--primary)]" aria-hidden="true">
          読
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">Log đọc PDF từ vựng</h1>
          <p className="mt-0.5 truncate text-sm text-[var(--muted-foreground)]">
            {job ? `${displayFileName(job.fileName)} · ` : ""}Từng trang của lần đọc này.
          </p>
        </div>
      </div>

      {error && <p className="mt-6 text-sm text-[#dc2626]">Không tải được log (tác vụ đã bị xóa hoặc không phải của bạn).</p>}
      {!error && !job && <p className="mt-6 text-sm text-[var(--muted-foreground)]">Đang tải…</p>}

      {job && state && (
        <>
          <section className="mt-6 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background-1)] shadow-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-4">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${state[1]}`}>{state[0]}</span>
              {job.createdAt && (
                <span className="text-xs text-[var(--muted-foreground)]">
                  Bắt đầu {new Date(job.createdAt).toLocaleString("vi-VN")}
                  {job.finishedAt && ` · kết thúc ${new Date(job.finishedAt).toLocaleString("vi-VN")}`}
                </span>
              )}
              <div className="ml-auto flex gap-2">
                {job.status === "running" && (
                  <button
                    type="button"
                    onClick={() => void cancel()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#ef4444]/40 bg-[#ef4444]/10 px-3 py-1.5 text-xs font-semibold text-[#dc2626] transition-colors hover:bg-[#ef4444]/25 dark:text-[#fca5a5]"
                  >
                    ✕ Dừng đọc
                  </button>
                )}
              </div>
            </div>

            <div className="px-4 pb-4">
              <span className="text-3xl font-semibold tabular-nums text-[var(--foreground)]">{pct}%</span>
              <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--layer)]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    job.status === "error"
                      ? "bg-[var(--muted-foreground)]"
                      : !active
                        ? "bg-[#22c55e]"
                        : "bg-gradient-to-r from-[var(--primary)] to-[color-mix(in_srgb,var(--primary)_55%,#22c55e)]"
                  }`}
                  style={{ width: `${active ? Math.max(pct, 2) : pct}%` }}
                />
              </div>
            </div>

            <dl className="grid grid-cols-3 divide-x divide-[var(--border)] border-t border-[var(--border)] text-center">
              {[
                {
                  label: retrying ? "Đọc lại" : "Đã đọc",
                  value: job.retry && retrying ? `${job.retry.done}/${job.retry.total} trang` : `${job.done}/${job.total} trang`,
                  color: "text-[var(--foreground)]",
                },
                { label: "Dòng", value: job.status === "done" ? String(job.rows ?? 0) : "—", color: "text-[#15803d] dark:text-[#86efac]" },
                {
                  label: "Trang cần xem lại",
                  value: job.status === "done" ? String(toReview) : "—",
                  color: toReview > 0 ? "text-[#b45309] dark:text-[#fbbf24]" : "text-[var(--foreground)]",
                },
              ].map((t) => (
                <div key={t.label} className="px-3 py-3">
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted-foreground)]">{t.label}</dt>
                  <dd className={`mt-0.5 text-lg font-semibold tabular-nums ${t.color}`}>{t.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
              Mức
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value as typeof filter)}
                className="rounded-full border border-[var(--border)] bg-[var(--background-1)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)]"
              >
                <option value="all">Tất cả ({log.length})</option>
                <option value="warn">Cảnh báo ({warns})</option>
                <option value="error">Lỗi ({errs})</option>
              </select>
            </label>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm trong log…"
              className="ml-auto w-64 max-w-full rounded-full border border-[var(--border)] bg-[var(--background-1)] px-4 py-1.5 text-xs text-[var(--foreground)]"
            />
          </div>

          <div className="mt-3 max-h-[60vh] overflow-auto rounded-2xl border border-[var(--border)] bg-[var(--background-1)] shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[var(--layer)] text-[var(--muted-foreground)]">
                <tr>
                  <th className="w-24 px-4 py-2.5 font-medium">Giờ</th>
                  <th className="w-24 px-3 py-2.5 font-medium">Mức</th>
                  <th className="px-3 py-2.5 font-medium">Nội dung</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-3 py-10 text-center text-[var(--muted-foreground)]">
                      {log.length === 0 ? "Chưa có dòng log (lần đọc này bắt đầu trước khi có log)." : "Không có dòng khớp."}
                    </td>
                  </tr>
                )}
                {rows.map((l, i) => (
                  <tr key={`${l.at}-${i}`} className="border-t border-[var(--border)] align-middle hover:bg-[var(--layer-hover)]">
                    <td className="px-4 py-2 tabular-nums text-[var(--muted-foreground)]">{new Date(l.at).toLocaleTimeString("vi-VN")}</td>
                    <td className={`px-3 py-2 ${levelTone[l.level]}`}>{levelName[l.level]}</td>
                    <td className={`px-3 py-2 ${levelTone[l.level]}`}>{l.msg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
