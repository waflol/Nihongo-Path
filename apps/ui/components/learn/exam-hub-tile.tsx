"use client";

import Link from "next/link";
import { LevelBadge } from "@/components/learn/level-select";
import { useExamLevel } from "@/components/learn/use-exam-level";

/** /learn: the one way into the JLPT area (NP-414), with a shortcut to each mode. */
export function ExamHubTile() {
  const [level] = useExamLevel();
  return (
    <div className="flex h-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-3.5 transition hover:border-[color-mix(in_srgb,var(--primary)_45%,var(--border))]">
      <Link href="/learn/exams" className="group flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          style={{ fontFamily: '"Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", serif' }}
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--primary)_13%,transparent)] text-xl font-bold text-[var(--primary)]"
        >
          試
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)]">Luyện thi JLPT</h2>
            {level && <LevelBadge level={level} />}
          </div>
          <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">Thi thử và luyện theo từng dạng 問題.</p>
        </div>
      </Link>
      <div className="flex flex-wrap gap-1.5">
        <Link
          href="/learn/exams?mode=mock"
          className="rounded-lg bg-[var(--primary)] px-2.5 py-1.5 text-xs font-medium text-[var(--primary-foreground)] transition hover:opacity-90"
        >
          Thi thử tính giờ
        </Link>
        <Link
          href="/learn/exams?mode=practice"
          className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] transition hover:bg-[var(--background)]"
        >
          Luyện tập theo phần
        </Link>
      </div>
    </div>
  );
}
