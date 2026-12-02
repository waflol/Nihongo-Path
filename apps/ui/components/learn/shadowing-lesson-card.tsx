import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { formatClock, topicLabel, type LearnerLesson, type SourceKind } from "@/components/learn/shadowing-types";
import { ProgressLine, ShadowIcon } from "@/components/learn/shadowing-ui";

/** The face of a video / lesson: thumbnail, level, topic, length; a play (or lock) mark on hover. */
export function LessonFace({
  youtubeId,
  kind,
  level,
  topic,
  segmentCount,
  durationMs,
  badge,
  locked,
}: {
  youtubeId?: string;
  kind: SourceKind;
  level: string;
  topic?: string;
  segmentCount: number;
  durationMs?: number;
  badge?: ReactNode;
  locked?: boolean;
}) {
  return (
    <span className="relative block aspect-video overflow-hidden rounded-2xl bg-slate-900">
      {youtubeId ? (
        // YouTube's own thumbnail, shown from YouTube like the video itself.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`} alt="" loading="lazy" className={`size-full object-cover transition duration-300 group-hover:scale-105 ${locked ? "opacity-60 grayscale" : ""}`} />
      ) : (
        <span aria-hidden="true" className="flex size-full items-center justify-center bg-gradient-to-br from-slate-700 to-slate-950 text-white/80">
          <ShadowIcon name={kind === "audio" ? "headphones" : "mic"} className="size-12" />
        </span>
      )}
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/30">
        <span className={`flex size-12 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] shadow-lg transition ${locked ? "scale-100" : "scale-75 opacity-0 group-hover:scale-100 group-hover:opacity-100"}`}>
          <ShadowIcon name={locked ? "lock" : "play"} />
        </span>
      </span>
      <span className="absolute left-2 top-2 flex gap-1.5">
        <span className="rounded-lg bg-[var(--primary)] px-2 py-0.5 text-[11px] font-bold text-[var(--primary-foreground)]">{level}</span>
        <span className="rounded-lg bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">{topicLabel(topic)}</span>
      </span>
      {badge && <span className="absolute right-2 top-2">{badge}</span>}
      <span className="absolute bottom-2 right-2 rounded-lg bg-black/75 px-2 py-0.5 text-[11px] tabular-nums text-white">
        {durationMs ? formatClock(durationMs) : `${segmentCount} câu`}
      </span>
    </span>
  );
}

const planBadge = (minPlan: string | undefined) =>
  minPlan && minPlan !== "FREE" ? <span className="rounded-lg bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate-900">{minPlan}</span> : null;

/** How far the learner is: practised sentences, else the place they stopped at. */
function progressOf(lesson: LearnerLesson): { done: number; label: string } | null {
  const p = lesson.progress;
  if (!p) return null;
  const done = Math.min(lesson.segmentCount, p.completedCount || p.lastSegmentIdx + 1);
  return { done, label: p.completedCount ? `Đã luyện ${p.completedCount}/${lesson.segmentCount} câu` : `Đến câu ${done}/${lesson.segmentCount}` };
}

/** A lesson in the library grid. */
export function LessonCard({ lesson }: { lesson: LearnerLesson }) {
  const progress = progressOf(lesson);
  return (
    <Link
      href={`/learn/shadowing/${lesson._id}`}
      className="group flex flex-col rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-3 transition duration-200 hover:-translate-y-1 hover:border-[var(--primary)] hover:shadow-xl"
    >
      <LessonFace
        youtubeId={lesson.source.youtubeId}
        kind={lesson.source.kind}
        level={lesson.level}
        topic={lesson.topic}
        segmentCount={lesson.segmentCount}
        durationMs={lesson.durationMs}
        badge={planBadge(lesson.minPlan)}
        locked={lesson.locked}
      />
      <span className="mt-3 line-clamp-2 block px-1 font-semibold leading-snug text-[var(--foreground)]">{lesson.title}</span>
      {lesson.description && <span className="mt-1 line-clamp-2 block px-1 text-xs leading-relaxed text-[var(--muted-foreground)]">{lesson.description}</span>}
      <span className="mt-auto block px-1 pt-3">
        {progress ? (
          <ProgressLine done={progress.done} total={lesson.segmentCount} label={progress.label} />
        ) : (
          <span className="text-[11px] text-[var(--muted-foreground)]">{lesson.segmentCount} câu{lesson.locked ? ` · cần gói ${lesson.minPlan}` : ""}</span>
        )}
      </span>
    </Link>
  );
}

/**
 * The cinema banner at the top of the library: where to carry on, or the newest
 * video, over a blurred copy of its own thumbnail. Always dark, in both themes.
 */
export function FeaturedLesson({ lesson, eyebrow }: { lesson: LearnerLesson; eyebrow: string }) {
  const progress = progressOf(lesson);
  const { youtubeId } = lesson.source;
  return (
    <div
      // The progress line reads these two, so it stays legible on the dark backdrop.
      style={{ "--muted-foreground": "rgb(255 255 255 / 0.75)", "--border": "rgb(255 255 255 / 0.18)" } as CSSProperties}
      className="group relative isolate grid items-center gap-5 overflow-hidden rounded-3xl bg-slate-950 p-4 text-white shadow-2xl ring-1 ring-white/10 transition hover:ring-[var(--primary)] sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-8 lg:p-6"
    >
      {youtubeId && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`} alt="" aria-hidden="true" className="absolute inset-0 -z-20 size-full scale-125 object-cover opacity-60 blur-3xl" />
      )}
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/70 to-black/40 lg:bg-gradient-to-r" />
      <Link href={`/learn/shadowing/${lesson._id}`} className="block lg:order-last [&>span]:shadow-2xl">
        <LessonFace
          youtubeId={youtubeId}
          kind={lesson.source.kind}
          level={lesson.level}
          topic={lesson.topic}
          segmentCount={lesson.segmentCount}
          durationMs={lesson.durationMs}
          badge={planBadge(lesson.minPlan)}
          locked={lesson.locked}
        />
      </Link>
      <div className="flex min-w-0 flex-col gap-3">
        <span className="w-fit rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-white backdrop-blur">{eyebrow}</span>
        <Link href={`/learn/shadowing/${lesson._id}`} className="line-clamp-3 text-2xl font-extrabold leading-tight transition hover:text-[var(--primary)] sm:text-2xl lg:text-3xl">
          {lesson.title}
        </Link>
        {lesson.description && <p className="line-clamp-3 max-w-2xl text-sm leading-relaxed text-white/75 sm:text-base">{lesson.description}</p>}
        <div className="block max-w-md">
          {progress ? (
            <ProgressLine done={progress.done} total={lesson.segmentCount} label={progress.label} />
          ) : (
            <span className="text-sm text-white/75">{lesson.segmentCount} câu để luyện</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <Link
            href={`/learn/shadowing/${lesson._id}`}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-lg transition hover:bg-white/90"
          >
            <ShadowIcon name="play" className="size-4" />
            {progress ? "Nghe tiếp" : "Nghe theo"}
          </Link>
          <Link
            href={`/learn/shadowing/${lesson._id}?mode=practice`}
            className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:border-[var(--primary)] hover:bg-[var(--primary)]/20"
          >
            <ShadowIcon name="mic" className="size-4" />
            Shadowing ngay
          </Link>
        </div>
      </div>
    </div>
  );
}
