"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useExamLevel } from "@/components/learn/use-exam-level";
import { FeaturedLesson, LessonCard } from "@/components/learn/shadowing-lesson-card";
import { PlaylistRow } from "@/components/learn/shadowing-playlist-card";
import { SHADOWING_LEVELS, SHADOWING_TOPICS, type LearnerLesson, type Playlist } from "@/components/learn/shadowing-types";
import { CardSkeletons, FilterChips, ShadowIcon } from "@/components/learn/shadowing-ui";

const ALL = "";
/** Search ignores case, width and spaces. */
const fold = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, "");

/**
 * `/community` (NP-703, plan-shadowing §4.3): everything shared with learners —
 * the admins' playlists, then every published video filtered by level (default:
 * the learner's target), topic and a title search.
 */
export function ShadowingLibrary({ accountLevel }: { accountLevel: string | null }) {
  const [examLevel] = useExamLevel(accountLevel);
  const [picked, setPicked] = useState<string | null>(null);
  const [topic, setTopic] = useState(ALL);
  const [duration, setDuration] = useState(ALL);
  const [search, setSearch] = useState("");
  const [lessons, setLessons] = useState<LearnerLesson[] | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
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
    fetch("/api/shadowing/playlists", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { public?: Playlist[] } | null) => setPlaylists((data?.public ?? []).filter((p) => p.count > 0)))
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
    : ofLevel.filter((l) => {
        if (topic && (l.topic ?? "other") !== topic) return false;
        if (!duration) return true;
        const ms = l.durationMs ?? 0;
        if (duration === "short") return ms > 0 && ms < 60_000;
        if (duration === "medium") return ms >= 60_000 && ms <= 180_000;
        if (duration === "long") return ms > 180_000;
        return true;
      });

  // The newest video this learner can open.
  const featured = lessons?.find((l) => !l.locked);

  const pickLevel = (value: string) => {
    setPicked(value);
    setTopic(ALL);
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--foreground)] sm:text-4xl">Cộng đồng</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)] sm:text-base">Nghe và nói theo video thật: tra từ, xem ngữ pháp, chép chính tả rồi nói theo.</p>
        </div>
        <Link href="/learn/shadowing" className="rounded-full bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--primary-foreground)] shadow-lg transition hover:opacity-90">
          Video tôi đang học →
        </Link>
      </header>

      {featured && !query && (
        <section aria-label="Mới nhất" className="mt-6">
          <FeaturedLesson lesson={featured} eyebrow="Mới trong cộng đồng" />
        </section>
      )}
      {playlists.length > 0 && !query && (
        <section className="mt-8">
          <h2 className="text-lg font-bold text-[var(--foreground)]">Playlist chọn sẵn</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 min-[1900px]:grid-cols-4">
            {playlists.map((p) => (
              <li key={p._id}>
                <PlaylistRow playlist={p} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <div data-frame="bar">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[var(--foreground)]">Tất cả video</h2>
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
            <div className="mt-4 flex flex-col gap-2 xl:flex-row xl:flex-wrap xl:items-center xl:justify-between">
              <FilterChips label="Cấp độ" value={level} onChange={pickLevel} options={[{ value: ALL, label: "Mọi cấp" }, ...SHADOWING_LEVELS.map((l) => ({ value: l, label: l }))]} />
              <FilterChips
                label="Thời lượng"
                value={duration}
                onChange={setDuration}
                options={[
                  { value: ALL, label: "Tất cả" },
                  { value: "short", label: "< 1 phút" },
                  { value: "medium", label: "1–3 phút" },
                  { value: "long", label: "> 3 phút" },
                ]}
              />
              {topics.length > 1 && <FilterChips label="Chủ đề" value={topic} onChange={setTopic} options={[{ value: ALL, label: "Mọi chủ đề" }, ...topics]} />}
            </div>
          )}

        </div>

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
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1900px]:grid-cols-5">
              {shown.map((l) => (
                <LessonCard key={l._id} lesson={l} />
              ))}
            </div>
          )}
        </div>
      </section>

    </main>
  );
}
