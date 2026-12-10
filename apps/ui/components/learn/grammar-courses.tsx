"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CourseLevelFilter, CourseSection, hasLevel, type Course } from "@/components/learn/course-section";
import { Icon } from "@/components/learn/icons";

interface Deck {
  _id: string;
  title: string;
  cardCount: number;
}

/** Shared grammar courses (read-only for learners); renders nothing when there are none. */
export function GrammarCourses() {
  const [courses, setCourses] = useState<(Course & { pillar?: string })[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [level, setLevel] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [c, d] = await Promise.all(
        ["/api/flashcards/courses", "/api/flashcards/decks"].map((url) =>
          fetch(url, { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : []))
            .catch(() => []),
        ),
      );
      if (cancelled || !Array.isArray(c) || !Array.isArray(d)) return;
      setCourses((c as (Course & { pillar?: string })[]).filter((x) => x.pillar === "grammar"));
      setDecks(d as Deck[]);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const byId = new Map(decks.map((d) => [d._id, d]));
  const shown = courses.filter((c) => c.decks.some((id) => byId.has(id)));
  if (shown.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
      <h2 className="text-lg font-semibold text-[var(--foreground)]">Giáo trình ngữ pháp</h2>
      <CourseLevelFilter courses={shown} value={level} onChange={setLevel} />
      <div className="mt-3 space-y-3">
        {shown
          .filter((c) => hasLevel(c, level))
          .map((course) => {
            const inCourse = course.decks.flatMap((id) => byId.get(id) ?? []);
            return (
              <CourseSection
                key={course._id}
                course={course}
                shared
                deckCount={inCourse.length}
                cardCount={inCourse.reduce((n, d) => n + d.cardCount, 0)}
                studyHref={`/learn/grammar/study?course=${course._id}`}
              >
                <ul className="flex flex-col gap-2">
                  {inCourse.map((d) => (
                    <li key={d._id} className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-sm">
                      <Link href={`/learn/decks/${d._id}`} className="min-w-0 grow truncate text-[var(--foreground)] hover:text-[var(--primary)]">
                        {d.title}
                      </Link>
                      <span className="text-xs text-[var(--muted-foreground)]">{d.cardCount} thẻ</span>
                      <Link
                        href={`/learn/grammar/study?deck=${d._id}`}
                        title="Học"
                        aria-label={`Học ${d.title}`}
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
                      >
                        <Icon name="play" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </CourseSection>
            );
          })}
      </div>
    </section>
  );
}
