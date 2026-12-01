import Link from "next/link";
import { LessonFace } from "@/components/learn/shadowing-lesson-card";
import { ProgressLine } from "@/components/learn/shadowing-ui";
import type { LearnerLesson } from "@/components/learn/shadowing-types";

const tool = "flex size-8 items-center justify-center rounded-full text-sm text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)] disabled:opacity-30";

/** One video of a playlist: its place, face, progress and, for whoever may edit, move / remove. */
export function PlaylistRow({
  lesson,
  index,
  playlistId,
  edit,
}: {
  lesson: LearnerLesson;
  index: number;
  playlistId: string;
  edit?: { busy: boolean; first: boolean; last: boolean; onMove: (dir: -1 | 1) => void; onRemove: () => void };
}) {
  const p = lesson.progress;
  const done = p ? Math.min(lesson.segmentCount, p.completedCount || p.lastSegmentIdx + 1) : 0;
  return (
    <li className="flex items-center gap-3 rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-3 transition hover:border-[var(--primary)]">
      <span className="w-6 shrink-0 text-center text-sm font-bold tabular-nums text-[var(--muted-foreground)]">{index + 1}</span>
      <Link href={`/learn/shadowing/${lesson._id}?list=${playlistId}`} className="group flex min-w-0 flex-1 items-center gap-3">
        <span className="w-28 shrink-0 sm:w-40">
          <LessonFace youtubeId={lesson.source.youtubeId} kind={lesson.source.kind} level={lesson.level} topic={lesson.topic} segmentCount={lesson.segmentCount} durationMs={lesson.durationMs} locked={lesson.locked} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--foreground)]">{lesson.title}</span>
          {lesson.locked && <span className="mt-1 block text-xs text-amber-500">Cần gói {lesson.minPlan}</span>}
          <span className="mt-2 block max-w-xs">
            <ProgressLine done={done} total={lesson.segmentCount} label={done ? `${done}/${lesson.segmentCount} câu` : "Chưa học"} />
          </span>
        </span>
      </Link>
      {edit && (
        <span className="flex shrink-0 flex-col sm:flex-row">
          <button type="button" className={tool} disabled={edit.busy || edit.first} aria-label={`Chuyển lên: ${lesson.title}`} onClick={() => edit.onMove(-1)}>↑</button>
          <button type="button" className={tool} disabled={edit.busy || edit.last} aria-label={`Chuyển xuống: ${lesson.title}`} onClick={() => edit.onMove(1)}>↓</button>
          <button type="button" className={`${tool} hover:!text-red-500`} disabled={edit.busy} aria-label={`Bỏ khỏi playlist: ${lesson.title}`} onClick={edit.onRemove}>✕</button>
        </span>
      )}
    </li>
  );
}
