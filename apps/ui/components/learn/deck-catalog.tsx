"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CourseSection, type Course } from "@/components/learn/course-section";
import { Icon } from "@/components/learn/icons";
import { LevelBadge } from "@/components/learn/level-select";

interface CatalogDeck {
  _id: string;
  title: string;
  level?: string;
  cardCount: number;
}

type Progress = Record<string, { new: number; due: number }>;

/**
 * A shared course for a learner: compact deck tiles (a textbook has dozens of
 * lessons), whose new / due counts are fetched when it is first opened.
 */
export function SharedCourseSection({ course, decks }: { course: Course; decks: CatalogDeck[] }) {
  const [progress, setProgress] = useState<Progress>({});
  const requested = useRef(false);

  async function loadProgress() {
    if (requested.current) return;
    requested.current = true;
    const ids = decks.map((d) => d._id).join(",");
    const res = await fetch(`/api/srs/decks-progress?deckIds=${encodeURIComponent(ids)}`, { cache: "no-store" }).catch(() => null);
    if (res?.ok) setProgress((await res.json().catch(() => ({}))) as Progress);
    else requested.current = false; // retried the next time the group is opened
  }

  return (
    <CourseSection
      course={course}
      deckCount={decks.length}
      cardCount={decks.reduce((n, d) => n + d.cardCount, 0)}
      onOpen={() => void loadProgress()}
      studyHref={`/learn/${course.pillar === "grammar" ? "grammar/" : ""}study?course=${course._id}`}
    >
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1900px]:grid-cols-5">
        {decks.map((deck) => {
          const counts = progress[deck._id];
          // The course heading already names the book.
          const label = deck.title.replace(`${course.title} · `, "");
          return (
            <li key={deck._id} className="flex items-center gap-2 rounded-xl border border-[var(--border)] p-3">
              <Link href={`/learn/decks/${deck._id}`} className="min-w-0 grow hover:text-[var(--primary)]">
                <span className="flex items-center gap-1.5 text-sm font-medium text-[var(--foreground)]">
                  <span className="truncate" title={label}>{label}</span>
                  {deck.level && <LevelBadge level={deck.level} />}
                </span>
                <span className="mt-0.5 block text-xs text-[var(--muted-foreground)]">
                  {deck.cardCount} thẻ{counts ? ` · mới ${counts.new} · đến hạn ${counts.due}` : ""}
                </span>
              </Link>
              <Link
                href={`/learn/${course.pillar === "grammar" ? "grammar/" : ""}study?deck=${deck._id}`}
                title="Học"
                aria-label={`Học ${deck.title}`}
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
              >
                <Icon name="play" />
              </Link>
            </li>
          );
        })}
      </ul>
    </CourseSection>
  );
}
