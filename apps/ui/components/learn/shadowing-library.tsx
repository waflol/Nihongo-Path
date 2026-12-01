"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useExamLevel } from "@/components/learn/use-exam-level";
import { FeaturedLesson, LessonCard } from "@/components/learn/shadowing-lesson-card";
import { LibraryTabs } from "@/components/learn/shadowing-library-tabs";
import { SHADOWING_LEVELS, SHADOWING_TOPICS, type LearnerLesson } from "@/components/learn/shadowing-types";
import { CardSkeletons, FilterChips, ShadowIcon } from "@/components/learn/shadowing-ui";

const ALL = "";
/** Search ignores case, width and spaces. */
const fold = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, "");

/**
 * `/learn/shadowing` (NP-703, plan-shadowing §4.3): the video library — where
 * to carry on, then every published video filtered by level (default: the
 * learner's target), topic and a title search, plus the generated lesson from
 * the learner's own card examples.
 */
export function ShadowingLibrary({ accountLevel }: { accountLevel: string | null }) {
  const [examLevel] = useExamLevel(accountLevel);
  const [picked, setPicked] = useState<string | null>(null);
  const [topic, setTopic] = useState(ALL);
  const [search, setSearch] = useState("");
  const [lessons, setLessons] = useState<LearnerLesson[] | null>(null);
  const [recent, setRecent] = useState<LearnerLesson[]>([]);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The learner's target level, unless nothing is published at it yet.
  const level = picked ?? (examLevel && lessons?.some((l) => l.level === examLevel) ? examLevel : ALL);

  useEffect(() => {
    let alive = true;
    // Every level at once: switching filters is then instant and each chip can show its count.
    fetch("/api/shadowing/lessons", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const list = (await res.json()) as LearnerLesson[];
        if (!alive) return;
        setLessons(Array.isArray(list) ? list : []);
        setError(false);
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [attempt]);

  useEffect(() => {
    fetch("/api/shadowing/recent", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((list: LearnerLesson[]) => setRecent(Array.isArray(list) ? list : []))
      .catch(() => undefined);
  }, []);

  const ofLevel = useMemo(() => (lessons ?? []).filter((l) => !level || l.level === level), [lessons, level]);
  // Only the topics this level actually has.
  const topics = useMemo(
    () =>
      SHADOWING_TOPICS.map((t) => ({ value: t.value as string, label: t.label as string, count: ofLevel.filter((l) => (l.topic ?? "other") === t.value).length })).filter(
        (t) => t.count > 0,
      ),
    [ofLevel],
  );
  const query = fold(search);
  // A search looks through every level, so a video is never "missing" because of a filter.
  const shown = query
    ? (lessons ?? []).filter((l) => fold(`${l.title} ${l.description ?? ""} ${l.tags.join(" ")}`).includes(query))
    : ofLevel.filter((l) => !topic || (l.topic ?? "other") === topic);

  const featured = recent[0] ?? lessons?.find((l) => !l.locked);

  const pickLevel = (value: string) => {
    setPicked(value);
    setTopic(ALL);
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">
            <ShadowIcon name="back" className="size-4" />
            Khu học tập
          </Link>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--foreground)] sm:text-4xl">
            Nghe và nói theo <span className="text-[var(--primary)]">シャドーイング</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted-foreground)]">
            Học từ video thật: nghe từng câu, bấm từ để tra, xem sơ đồ ngữ pháp, chép chính tả rồi nói theo.
          </p>
        </div>
        <LibraryTabs current="library" />
      </div>

      {featured && !query && (
        <section aria-label="Học tiếp" className="mt-8">
          <FeaturedLesson lesson={featured} eyebrow={recent[0] ? "Tiếp tục học" : "Gợi ý cho bạn"} />
        </section>
      )}
      {recent.length > 1 && !query && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold text-[var(--foreground)]">Đang học dở</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recent.slice(1, 4).map((l) => (
              <LessonCard key={l._id} lesson={l} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[var(--foreground)]">Kho video</h2>
          <label className="flex w-full items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--background-1)] px-4 py-2 text-[var(--muted-foreground)] focus-within:border-[var(--primary)] sm:w-72">
            <ShadowIcon name="search" className="size-4" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm video…"
              aria-label="Tìm video"
              className="w-full bg-transparent text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted-foreground)]"
            />
          </label>
        </div>
        {!query && (
          <div className="mt-4 space-y-2">
            <FilterChips label="Cấp độ" value={level} onChange={pickLevel} options={[{ value: ALL, label: "Mọi cấp" }, ...SHADOWING_LEVELS.map((l) => ({ value: l, label: l }))]} />
            {topics.length > 1 && <FilterChips label="Chủ đề" value={topic} onChange={setTopic} options={[{ value: ALL, label: "Mọi chủ đề" }, ...topics]} />}
          </div>
        )}

        <div className="mt-5">
          {error ? (
            <p role="alert" className="rounded-3xl border border-red-500/40 bg-red-500/10 p-6 text-center text-sm text-red-500">
              Không tải được danh sách video.{" "}
              <button type="button" className="font-semibold underline" onClick={() => setAttempt((n) => n + 1)}>
                Thử lại
              </button>
            </p>
          ) : lessons === null ? (
            <CardSkeletons />
          ) : shown.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border)] p-10 text-center">
              <p className="font-semibold text-[var(--foreground)]">{query ? "Không tìm thấy video nào" : "Chưa có video ở bộ lọc này"}</p>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">Thử cấp khác, hoặc thêm video của riêng bạn.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {(level || topic || query) && (
                  <button
                    type="button"
                    className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:border-[var(--primary)]"
                    onClick={() => {
                      pickLevel(ALL);
                      setSearch("");
                    }}
                  >
                    Xem tất cả
                  </button>
                )}
                <Link href="/learn/shadowing/mine" className="rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)]">
                  Thêm video của tôi
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((l) => (
                <LessonCard key={l._id} lesson={l} />
              ))}
            </div>
          )}
        </div>
      </section>

      <Link
        href="/learn/shadowing/cards"
        className="mt-8 flex flex-wrap items-center gap-4 rounded-3xl border border-[var(--border)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] p-5 transition hover:border-[var(--primary)]"
      >
        <span className="flex size-12 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)]">
          <ShadowIcon name="mic" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-[var(--foreground)]">Câu ví dụ từ thẻ của tôi</span>
          <span className="block text-sm text-[var(--muted-foreground)]">Luyện nói theo các câu ví dụ trong bộ thẻ từ vựng, bằng giọng đọc của trình duyệt.</span>
        </span>
        <span className="text-sm font-semibold text-[var(--primary)]">Luyện ngay →</span>
      </Link>
    </main>
  );
}
