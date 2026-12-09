"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  CourseFormDialog,
  CourseLevelFilter,
  CourseSection,
  DeckPickerDialog,
  courseDraft,
  hasLevel,
  emptyCourse,
  type Course,
  type CourseDraft,
} from "@/components/learn/course-section";
import { Icon } from "@/components/learn/icons";
import { LevelBadge } from "@/components/learn/level-select";
import { useConfirm } from "@/components/learn/use-confirm";

interface Deck {
  _id: string;
  title: string;
  level?: string;
  pillar?: string;
  status: string;
  systemKey?: string;
  cardCount: number;
}

/**
 * Admin: shared courses (giáo trình) made of shared decks of one kind. Learners
 * see a published course once at least one of its decks is published. Textbook
 * decks left in no course are listed last so they stay manageable.
 */
export function SharedCourses({
  pillar = "vocab",
  embedded = false,
  title = "Giáo trình chung",
  deckActions,
  refreshKey = 0,
}: {
  pillar?: "vocab" | "grammar";
  embedded?: boolean;
  title?: string;
  /** Extra buttons on each deck row. */
  deckActions?: (deckId: string) => ReactNode;
  /** Bump to reload after the page changed a deck. */
  refreshKey?: number;
}) {
  const { confirm, dialog } = useConfirm();
  const [courses, setCourses] = useState<Course[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState("");
  const [form, setForm] = useState<CourseDraft | null>(null);
  const [pickerFor, setPickerFor] = useState<Course | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [c, d] = await Promise.all(
        ["/api/flashcards/admin/courses", "/api/flashcards/admin/decks"].map((url) =>
          fetch(url, { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ),
      );
      if (cancelled) return;
      if (!Array.isArray(c) || !Array.isArray(d)) {
        setError("Không tải được giáo trình");
        return;
      }
      setCourses((c as Course[]).filter((x) => (x.pillar ?? "vocab") === pillar));
      setDecks((d as Deck[]).filter((x) => (x.pillar ?? "vocab") === pillar));
    })();
    return () => {
      cancelled = true;
    };
  }, [version, pillar, refreshKey]);

  async function write(path: string, method: "POST" | "PATCH" | "DELETE", body?: object): Promise<boolean> {
    setError(null);
    const res = await fetch(`/api/flashcards/admin/courses${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null);
    if (!res?.ok) {
      setError(res ? `Thất bại (${res.status})` : "Không kết nối được API");
      return false;
    }
    setVersion((v) => v + 1);
    return true;
  }

  const save = ({ id, ...body }: CourseDraft) => write(id ? `/${id}` : "", id ? "PATCH" : "POST", id ? body : { ...body, pillar });

  async function remove(course: Course) {
    const ok = await confirm({
      title: "Xoá giáo trình?",
      message: `Chỉ xoá giáo trình “${course.title}”. Các bộ thẻ bên trong vẫn được giữ lại.`,
      confirmLabel: "Xoá",
    });
    if (ok) await write(`/${course._id}`, "DELETE");
  }

  async function togglePublish(course: Course) {
    const publish = course.status === "DRAFT";
    const ok = await confirm({
      title: publish ? "Công khai giáo trình?" : "Bỏ công khai giáo trình?",
      message: publish
        ? `Người học sẽ thấy “${course.title}” cùng các bộ thẻ đã công khai trong đó.`
        : `“${course.title}” sẽ ẩn với người học. Các bộ thẻ bên trong không đổi.`,
      confirmLabel: "Cập nhật",
      tone: "primary",
    });
    if (ok) await write(`/${course._id}`, "PATCH", { status: publish ? "PUBLISHED" : "DRAFT" });
  }

  const byId = new Map(decks.map((d) => [d._id, d]));

  const placed = new Set(courses.flatMap((c) => c.decks));
  const orphans =
    pillar === "vocab" ? decks.filter((d) => /^(book|industry):/.test(d.systemKey ?? "") && !placed.has(d._id)) : [];

  const deckList = (list: Deck[], course?: Course) => (
    <ul className="flex flex-col gap-2">
      {list.map((d) => (
        <li key={d._id} className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-sm">
          <Link href={`/admin/decks/${d._id}`} className="min-w-0 grow truncate text-[var(--foreground)] hover:text-[var(--primary)]">
            {d.title}
          </Link>
          {d.status !== "PUBLISHED" && <span className="text-xs text-[var(--muted-foreground)]">Bản nháp</span>}
          {d.level && <LevelBadge level={d.level} />}
          <span className="text-xs text-[var(--muted-foreground)]">{d.cardCount} thẻ</span>
          {deckActions?.(d._id)}
          {course && (
            <button
              type="button"
              onClick={() => void write(`/${course._id}/decks/${d._id}`, "DELETE")}
              title="Gỡ khỏi giáo trình"
              aria-label={`Gỡ ${d.title} khỏi giáo trình`}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]"
            >
              <Icon name="x" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <section className={embedded ? "mt-6 w-full" : "mt-8"}>
      {dialog}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[var(--foreground)]">{title}</h2>
        <button
          type="button"
          onClick={() => setForm(emptyCourse)}
          aria-haspopup="dialog"
          className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)]"
        >
          + Tạo giáo trình
        </button>
      </div>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">
        Người học thấy giáo trình đã công khai khi trong đó có ít nhất một bộ thẻ công khai.
      </p>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
          {error}
        </p>
      )}
      <CourseLevelFilter courses={courses} value={level} onChange={setLevel} />
      <div className="mt-3 space-y-3">
        {courses
          .filter((c) => hasLevel(c, level))
          .map((course) => {
            const inCourse = course.decks.flatMap((id) => byId.get(id) ?? []);
            return (
              <CourseSection
                key={course._id}
                course={course}
                deckCount={inCourse.length}
                cardCount={inCourse.reduce((n, d) => n + d.cardCount, 0)}
                onAddDecks={() => setPickerFor(course)}
                onEdit={() => setForm(courseDraft(course))}
                onDelete={() => void remove(course)}
                onTogglePublish={() => void togglePublish(course)}
              >
                {deckList(inCourse, course)}
              </CourseSection>
            );
          })}
        {orphans.length > 0 && (
          <CourseSection
            course={{ _id: "orphans", title: "Chưa thuộc giáo trình", decks: [] }}
            deckCount={orphans.length}
            cardCount={orphans.reduce((n, d) => n + d.cardCount, 0)}
          >
            {deckList(orphans)}
          </CourseSection>
        )}
      </div>
      {form && <CourseFormDialog initial={form} onSave={save} onClose={() => setForm(null)} />}
      {pickerFor && (
        <DeckPickerDialog
          courseTitle={pickerFor.title}
          decks={decks.filter((d) => !pickerFor.decks.includes(d._id))}
          onAdd={(deckIds) => write(`/${pickerFor._id}/decks`, "POST", { deckIds })}
          onClose={() => setPickerFor(null)}
        />
      )}
    </section>
  );
}
