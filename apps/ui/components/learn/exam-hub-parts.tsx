"use client";

import Link from "next/link";
import { LevelBadge } from "@/components/learn/level-select";
import type { AttemptListItem } from "./exam-types";

/** Pieces the two modes of the JLPT practice area (NP-414) share. */

export const card = "rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4 sm:p-5";
export const empty = "mt-4 rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]";
export const btnPrimary =
  "min-h-11 rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60";

export async function getJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url, { cache: "no-store" }).catch(() => null);
  return res?.ok ? ((await res.json().catch(() => null)) as T | null) : null;
}

/** Start (or resume) a sitting and go to it; returns what went wrong, if anything. */
export async function startSitting(url: string, body?: object): Promise<string | null> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  }).catch(() => null);
  const data = (await res?.json().catch(() => null)) as { attemptId?: string; message?: string | string[] } | null | undefined;
  if (res?.ok && data?.attemptId) {
    window.location.href = `/learn/exams/${data.attemptId}`;
    return null;
  }
  const message = Array.isArray(data?.message) ? data.message.join("; ") : data?.message;
  return message ? `Lỗi: ${message}` : "Không bắt đầu được bài";
}

export function Pills<K extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <div role="group" aria-label={label} className="mt-3 flex flex-wrap gap-2">
      {items.map((t) => (
        <button
          key={t.key}
          type="button"
          aria-pressed={value === t.key}
          onClick={() => onChange(t.key)}
          className={
            "min-h-9 rounded-full px-4 text-sm font-semibold " +
            (value === t.key
              ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
              : "border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]")
          }
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

const STATUS: Record<string, { label: string; tone: string }> = {
  in_progress: { label: "Đang làm", tone: "bg-[#fef9c3] text-[#a16207]" },
  submitted: { label: "Đã nộp", tone: "bg-[#f0fdf4] text-[#15803d]" },
  timed_out: { label: "Hết giờ", tone: "bg-[#fef2f2] text-[#b91c1c]" },
};

function fmtTime(ms: number | null | undefined): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function AttemptList({ attempts, none }: { attempts: AttemptListItem[]; none: string }) {
  if (attempts.length === 0) return <p className={empty}>{none}</p>;
  return (
    <div className="mt-4 space-y-3">
      {attempts.map((a) => {
        const status = STATUS[a.status];
        return (
          <div key={a.attemptId} className={`${card} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div className="min-w-0">
              <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold text-[var(--foreground)]">
                {a.examTitle}
                {a.level && <LevelBadge level={a.level} />}
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status?.tone ?? ""}`}>{status?.label ?? a.status}</span>
              </h3>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                {a.status === "in_progress"
                  ? `Bắt đầu ${fmtTime(a.startedAtMs)}`
                  : `Điểm ${a.percent}% · đúng ${a.score}/${a.total} · ${fmtTime(a.submittedAtMs)}`}
              </p>
            </div>
            <Link href={`/learn/exams/${a.attemptId}`} className={`${btnPrimary} inline-flex shrink-0 items-center justify-center`}>
              {a.status === "in_progress" ? "Tiếp tục" : "Xem kết quả"}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
