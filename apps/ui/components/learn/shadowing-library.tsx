"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useExamLevel } from "@/components/learn/use-exam-level";
import { formatClock, SHADOWING_LEVELS, type LearnerLesson } from "@/components/learn/shadowing-types";

const ALL = "";

const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-xs font-medium transition ${
    on
      ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-[var(--primary)]"
      : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]"
  }`;

/**
 * `/learn/shadowing` (NP-703, plan-shadowing §4.3): published lessons by
 * level (default: the learner's target level) and topic, "Tiếp tục học", and
 * the generated lesson from the learner's own card examples.
 */
export function ShadowingLibrary({ accountLevel }: { accountLevel: string | null }) {
  const [examLevel] = useExamLevel(accountLevel);
  const [picked, setPicked] = useState<string | null>(null);
  const level = picked ?? examLevel ?? ALL;
  const [tag, setTag] = useState<string>("");
  const [lessons, setLessons] = useState<LearnerLesson[] | null>(null);
  const [recent, setRecent] = useState<LearnerLesson[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const q = new URLSearchParams();
    if (level) q.set("level", level);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLessons(null);
    fetch(`/api/shadowing/lessons?${q}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const list = (await res.json()) as LearnerLesson[];
        if (alive) {
          setLessons(Array.isArray(list) ? list : []);
          setError(null);
        }
      })
      .catch(() => alive && setError("Không tải được danh sách bài."));
    return () => {
      alive = false;
    };
  }, [level]);

  useEffect(() => {
    fetch("/api/shadowing/recent", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((list: LearnerLesson[]) => setRecent(Array.isArray(list) ? list : []))
      .catch(() => undefined);
  }, []);

  const tags = useMemo(() => [...new Set((lessons ?? []).flatMap((l) => l.tags))].sort(), [lessons]);
  const shown = (lessons ?? []).filter((l) => !tag || l.tags.includes(tag));

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <Link href="/learn" className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">← Khu học tập</Link>
      <p className="mt-5 text-sm font-semibold uppercase tracking-wide text-[var(--primary)]">声 · Shadowing</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-[var(--foreground)]">Nghe và nói theo</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted-foreground)]">
        Chọn một bài, nghe từng câu, lặp lại câu khó hoặc một đoạn A–B, rồi nói theo ngay sau người đọc.
      </p>

      {recent.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-[var(--foreground)]">Tiếp tục học</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((l) => (
              <LessonCard key={`r-${l._id}`} lesson={l} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-2 text-sm font-semibold text-[var(--foreground)]">Bài học</h2>
          {SHADOWING_LEVELS.map((lv) => (
            <button key={lv} type="button" className={chip(level === lv)} onClick={() => { setPicked(lv); setTag(""); }}>
              {lv}
            </button>
          ))}
          <button type="button" className={chip(level === ALL)} onClick={() => { setPicked(ALL); setTag(""); }}>
            Tất cả
          </button>
        </div>
        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={chip(!tag)} onClick={() => setTag("")}>
              Mọi chủ đề
            </button>
            {tags.map((t) => (
              <button key={t} type="button" className={chip(tag === t)} onClick={() => setTag(t)}>
                #{t}
              </button>
            ))}
          </div>
        )}

        {error && <p role="alert" className="mt-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {!error && lessons === null && <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">Đang tải bài…</p>}
        {!error && lessons !== null && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((l) => (
              <LessonCard key={l._id} lesson={l} />
            ))}
            <Link
              href="/learn/shadowing/cards"
              className="flex flex-col justify-between rounded-2xl border border-dashed border-[var(--border)] p-4 transition hover:border-[var(--primary)]"
            >
              <span>
                <span className="text-xs text-[var(--muted-foreground)]">Giọng đọc của trình duyệt</span>
                <span className="mt-1 block font-semibold text-[var(--foreground)]">Câu ví dụ từ thẻ của tôi</span>
              </span>
              <span className="mt-3 text-xs text-[var(--muted-foreground)]">Luyện các câu ví dụ trong bộ thẻ từ vựng của bạn →</span>
            </Link>
            {shown.length === 0 && (
              <p className="rounded-2xl border border-dashed border-[var(--border)] p-4 text-sm text-[var(--muted-foreground)] sm:col-span-2">
                Chưa có bài {level ? `cấp ${level}` : ""}{tag ? ` chủ đề #${tag}` : ""}. Thử cấp khác, hoặc luyện câu ví dụ từ thẻ của bạn.
              </p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

function LessonCard({ lesson }: { lesson: LearnerLesson }) {
  const p = lesson.progress;
  const done = p ? Math.min(lesson.segmentCount, p.completedCount || p.lastSegmentIdx + 1) : 0;
  return (
    <Link
      href={`/learn/shadowing/${lesson._id}`}
      className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4 transition hover:border-[var(--primary)]"
    >
      <span>
        <span className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <span className="rounded-md border border-[var(--border)] px-1.5 py-0.5 font-semibold text-[var(--foreground)]">{lesson.level}</span>
          <span>{lesson.source.kind === "audio" ? "Âm thanh" : "Giọng máy"}</span>
          <span>· {lesson.segmentCount} câu</span>
          {lesson.durationMs ? <span>· {formatClock(lesson.durationMs)}</span> : null}
        </span>
        <span className="mt-2 block font-semibold leading-snug text-[var(--foreground)]">{lesson.title}</span>
        {lesson.description && <span className="mt-1 line-clamp-2 block text-xs text-[var(--muted-foreground)]">{lesson.description}</span>}
      </span>
      <span className="mt-3 block">
        {p ? (
          <>
            <span className="block h-1 overflow-hidden rounded-full bg-[var(--border)]">
              <span className="block h-full bg-[var(--primary)]" style={{ width: `${(done / Math.max(1, lesson.segmentCount)) * 100}%` }} />
            </span>
            <span className="mt-1 block text-[11px] text-[var(--muted-foreground)]">
              {p.completedCount ? `Đã luyện ${p.completedCount}/${lesson.segmentCount} câu` : `Đến câu ${done}/${lesson.segmentCount}`}
            </span>
          </>
        ) : (
          lesson.tags.length > 0 && <span className="text-[11px] text-[var(--muted-foreground)]">{lesson.tags.map((t) => `#${t}`).join(" ")}</span>
        )}
      </span>
    </Link>
  );
}
