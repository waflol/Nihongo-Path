"use client";

import { useState } from "react";
import Link from "next/link";
import { LevelSelect } from "@/components/learn/level-select";
import { DEFAULT_EXAM_LEVEL, useExamLevel } from "@/components/learn/use-exam-level";
import { ExamMock } from "./exam-mock";
import { ExamPracticeTree } from "./exam-practice-tree";

/**
 * The JLPT practice area (NP-414): one target level, two modes — timed mock
 * exams and untimed practice by part. Level and mode are kept in the URL so a
 * refresh or a shared link opens the same view.
 */

export type ExamMode = "mock" | "practice";

const MODES: { key: ExamMode; label: string }[] = [
  { key: "mock", label: "Thi thử có tính giờ" },
  { key: "practice", label: "Luyện tập theo phần" },
];

export function ExamsConsole({
  initialMode,
  initialLevel,
  accountLevel,
}: {
  initialMode: ExamMode;
  /** From `?level=`; wins over the account until the learner picks. */
  initialLevel?: string;
  accountLevel: string | null;
}) {
  const [saved, save] = useExamLevel(accountLevel);
  const [fromUrl, setFromUrl] = useState(initialLevel);
  const [mode, setMode] = useState<ExamMode>(initialMode);
  const [error, setError] = useState<string | null>(null);
  const level = fromUrl ?? (saved || DEFAULT_EXAM_LEVEL);

  const remember = (nextMode: ExamMode, nextLevel: string) =>
    window.history.replaceState(null, "", `/learn/exams?mode=${nextMode}&level=${nextLevel}`);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">Luyện thi JLPT</h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/learn"
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
          >
            ← Khu học tập
          </Link>
          <Link
            href={`/learn/exams/structure?level=${level}`}
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
          >
            Cấu trúc đề {level}
          </Link>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-sm font-semibold text-[var(--foreground)]">Mức mục tiêu</span>
        <div className="[&>div]:mt-0">
          <LevelSelect
            value={level}
            onChange={(next) => {
              setFromUrl(undefined);
              setError(null);
              save(next);
              remember(mode, next);
            }}
          />
        </div>
      </div>

      <div className="mt-4 flex w-full rounded-xl border border-[var(--border)] bg-[var(--background-1)] p-1 sm:inline-flex sm:w-auto">
        {MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            aria-pressed={mode === m.key}
            onClick={() => {
              setMode(m.key);
              setError(null);
              remember(m.key, level);
            }}
            className={
              "min-h-11 flex-1 rounded-lg px-3 text-sm font-semibold transition-colors sm:flex-none sm:px-5 " +
              (mode === m.key ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]")
            }
          >
            {m.label}
          </button>
        ))}
      </div>

      <p className="mt-2 text-sm text-[var(--muted-foreground)]">
        {mode === "mock"
          ? "Có đồng hồ, nộp bài mới chấm và xem giải thích — điểm tính trên máy chủ."
          : "Không giới hạn giờ, chấm và xem lời giải ngay từng câu."}
      </p>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
          {error}
        </p>
      )}

      <div className="mt-2">
        {mode === "mock" ? <ExamMock level={level} onError={setError} /> : <ExamPracticeTree level={level} onError={setError} />}
      </div>
    </div>
  );
}
