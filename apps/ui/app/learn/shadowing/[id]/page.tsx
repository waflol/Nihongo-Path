import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShadowingDictation } from "@/components/learn/shadowing-dictation";
import { shadowingMode, ShadowingModeTabs } from "@/components/learn/shadowing-mode-tabs";
import { ShadowingPlayer } from "@/components/learn/shadowing-player";
import { ShadowingPracticeMode } from "@/components/learn/shadowing-practice";
import { AddToPlaylist } from "@/components/learn/shadowing-add-to-playlist";
import { PlaylistBar } from "@/components/learn/shadowing-playlist-bar";
import type { LearnerLesson, PlaylistDetail, ShadowingSegment } from "@/components/learn/shadowing-types";
import { ApiError, apiFetch } from "@/lib/api";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Shadowing",
  robots: { index: false, follow: false },
};

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ mode?: string | string[]; list?: string | string[] }> };

/** One shadowing lesson: listen mode (NP-703), `?mode=practice` (NP-704) or `?mode=dictation`. */
export default function ShadowingLessonPage({ params, searchParams }: Params) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải bài…</p>}>
      <Lesson params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Lesson({ params, searchParams }: Params) {
  const { id } = await params;
  const { mode, list } = await searchParams;
  const current = shadowingMode(mode);
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const session = await getSession();
  if (!session.authenticated || !session.accessToken) redirect(`/login?from=/learn/shadowing/${id}`);
  let lesson: LearnerLesson;
  try {
    lesson = await apiFetch<LearnerLesson>(`/shadowing/lessons/${id}`, { token: session.accessToken });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    if (err instanceof ApiError && err.status === 403) {
      return (
        <main className="mx-auto max-w-md px-4 py-20 text-center">
          <p className="text-4xl" aria-hidden="true">🔒</p>
          <h1 className="mt-3 text-lg font-bold text-[var(--foreground)]">{err.message}</h1>
          <p className="mt-2 text-sm text-[var(--muted-foreground)]">Gói hiện tại của bạn chưa mở được video này.</p>
          <Link href="/learn/shadowing" className="mt-5 inline-block rounded-full bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-[var(--primary-foreground)]">
            Xem video khác
          </Link>
        </main>
      );
    }
    throw err;
  }
  const full = { ...lesson, segments: (lesson.segments ?? []) as ShadowingSegment[] };
  // The playlist being followed, if the link names one I can read and it holds this lesson.
  const listId = typeof list === "string" && /^[a-f0-9]{24}$/i.test(list) ? list : null;
  const playlist = listId ? await apiFetch<PlaylistDetail>(`/shadowing/playlists/${listId}`, { token: session.accessToken }).catch(() => null) : null;
  const following = playlist?.lessons.some((l) => l._id === id) ? playlist : null;
  const tabs = (
    <div className="flex flex-wrap items-center gap-2 [&>nav]:mt-0">
      {following && <PlaylistBar playlist={following} lessonId={id} mode={current} />}
      <ShadowingModeTabs base={`/learn/shadowing/${id}`} mode={current} list={following?._id} />
      <AddToPlaylist key={id} lessonId={id} />
    </div>
  );
  if (current === "dictation") return <ShadowingDictation key={`d-${id}`} lesson={full} tabs={tabs} />;
  return current === "practice" ? (
    <ShadowingPracticeMode key={`p-${id}`} lesson={full} tabs={tabs} />
  ) : (
    <ShadowingPlayer key={`l-${id}`} lesson={full} intro={tabs} />
  );
}
