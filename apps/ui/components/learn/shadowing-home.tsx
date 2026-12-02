"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FeaturedLesson, LessonCard } from "@/components/learn/shadowing-lesson-card";
import { LibraryTabs } from "@/components/learn/shadowing-library-tabs";
import { PracticeStats } from "@/components/learn/shadowing-stats";
import { CardSkeletons, ShadowIcon } from "@/components/learn/shadowing-ui";
import type { LearnerLesson } from "@/components/learn/shadowing-types";

type History = { items: LearnerLesson[]; totals: { videos: number; sentences: number; finished: number } };

/** `/learn/shadowing`: my shadowing — carry on, the videos studied lately and how much was practised. */
export function ShadowingHome() {
  const [data, setData] = useState<History | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch("/api/shadowing/history", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const history = (await res.json()) as History;
        if (!alive) return;
        setData(history);
        setError(false);
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const [latest, ...rest] = data?.items ?? [];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">
            <ShadowIcon name="back" className="size-4" />
            Khu học tập
          </Link>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--foreground)] sm:text-4xl">
            Shadowing <span className="text-[var(--primary)]">シャドーイング</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[var(--muted-foreground)]">Video bạn xem gần đây và tiến độ luyện tập.</p>
        </div>
        <LibraryTabs current="library" />
      </div>

      {error ? (
        <p role="alert" className="mt-8 rounded-3xl border border-red-500/40 bg-red-500/10 p-6 text-center text-sm text-red-500">
          Không tải được tiến độ.{" "}
          <button type="button" className="font-semibold underline" onClick={() => setAttempt((n) => n + 1)}>Thử lại</button>
        </p>
      ) : !data ? (
        <div className="mt-8"><CardSkeletons /></div>
      ) : !latest ? (
        <div className="mt-8 rounded-3xl border border-dashed border-[var(--border)] p-10 text-center">
          <p className="font-semibold text-[var(--foreground)]">Bạn chưa học video nào</p>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">Chọn một video trong Cộng đồng, tiến độ sẽ hiện ở đây.</p>
          <Link href="/community" className="mt-4 inline-block rounded-full bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--primary-foreground)]">Khám phá video</Link>
        </div>
      ) : (
        <>
          <div className="mt-8"><PracticeStats {...data.totals} /></div>
          <section aria-label="Học tiếp" className="mt-6">
            <FeaturedLesson lesson={latest} eyebrow="Tiếp tục học" />
          </section>
          <section className="mt-10">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[var(--foreground)]">Xem gần đây</h2>
              <Link href="/community" className="text-sm font-semibold text-[var(--primary)]">Khám phá thêm ở Cộng đồng →</Link>
            </div>
            {rest.length > 0 ? (
              <div className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1900px]:grid-cols-5">
                {rest.map((l) => (
                  <LessonCard key={l._id} lesson={l} />
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-[var(--muted-foreground)]">Mới có một video. Học thêm để thấy danh sách ở đây.</p>
            )}
          </section>
        </>
      )}

      <Link href="/learn/shadowing/cards" className="mt-8 flex flex-wrap items-center gap-4 rounded-3xl border border-[var(--border)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] p-5 transition hover:border-[var(--primary)]">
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
