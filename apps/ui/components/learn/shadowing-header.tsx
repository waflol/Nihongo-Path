import type { ReactNode } from "react";
import Link from "next/link";
import { ShadowIcon } from "@/components/learn/shadowing-ui";
import { formatClock, type LearnerLesson } from "@/components/learn/shadowing-types";

/** The compact top of a shadowing lesson, shared by its modes: back, title, one line of facts, mode tabs. */
export function ShadowingHeader({
  lesson,
  tabs,
  backHref = "/learn/shadowing",
}: {
  lesson: LearnerLesson;
  tabs?: ReactNode;
  backHref?: string;
}) {
  const facts = [
    lesson.level,
    `${lesson.segmentCount} câu`,
    lesson.durationMs ? formatClock(lesson.durationMs) : null,
    lesson.source.kind === "tts" ? "giọng đọc của trình duyệt" : null,
  ].filter(Boolean);
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <div className="flex min-w-0 flex-1 basis-96 items-center gap-3">
        <Link
          href={backHref}
          aria-label="Danh sách bài"
          title="Danh sách bài"
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted-foreground)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
        >
          <ShadowIcon name="back" className="size-4" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-base font-bold tracking-tight text-[var(--foreground)] sm:text-lg">{lesson.title}</h1>
          <p className="truncate text-[11px] text-[var(--muted-foreground)]" title={lesson.source.attribution}>
            {facts.join(" · ")}
            {lesson.source.attribution ? ` · Nguồn: ${lesson.source.attribution}` : ""}
          </p>
        </div>
      </div>
      <div className="[&>nav]:mt-0">{tabs}</div>
    </header>
  );
}
