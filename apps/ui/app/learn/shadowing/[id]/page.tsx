import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ShadowingModeTabs } from "@/components/learn/shadowing-mode-tabs";
import { ShadowingPlayer } from "@/components/learn/shadowing-player";
import { ShadowingPracticeMode } from "@/components/learn/shadowing-practice";
import type { LearnerLesson, ShadowingSegment } from "@/components/learn/shadowing-types";
import { ApiError, apiFetch } from "@/lib/api";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Shadowing",
  robots: { index: false, follow: false },
};

type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ mode?: string | string[] }> };

/** One shadowing lesson: listen mode (NP-703) or `?mode=practice` (NP-704). */
export default function ShadowingLessonPage({ params, searchParams }: Params) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải bài…</p>}>
      <Lesson params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Lesson({ params, searchParams }: Params) {
  const { id } = await params;
  const { mode } = await searchParams;
  const practice = mode === "practice";
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const session = await getSession();
  if (!session.authenticated || !session.accessToken) redirect(`/login?from=/learn/shadowing/${id}`);
  let lesson: LearnerLesson;
  try {
    lesson = await apiFetch<LearnerLesson>(`/shadowing/lessons/${id}`, { token: session.accessToken });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  const full = { ...lesson, segments: (lesson.segments ?? []) as ShadowingSegment[] };
  const tabs = <ShadowingModeTabs base={`/learn/shadowing/${id}`} mode={practice ? "practice" : "listen"} />;
  return practice ? (
    <ShadowingPracticeMode key={`p-${id}`} lesson={full} tabs={tabs} />
  ) : (
    <ShadowingPlayer key={`l-${id}`} lesson={full} intro={tabs} />
  );
}
