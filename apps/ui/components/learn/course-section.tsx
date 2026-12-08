import type { ReactNode } from "react";
import { Icon } from "@/components/learn/icons";

export interface Course {
  _id: string;
  title: string;
  summary?: string;
}

const buttonClass =
  "inline-flex h-8 items-center justify-center rounded-lg border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--layer-hover)]";

/** One of the learner's courses: a collapsible group of their own decks. */
export function CourseSection({
  course,
  deckCount,
  cardCount,
  freeDecks,
  onNewDeck,
  onAddDeck,
  onEdit,
  onDelete,
  children,
}: {
  course: Course;
  deckCount: number;
  cardCount: number;
  /** Own decks not in any course, offered by the "add existing" picker. */
  freeDecks: { _id: string; title: string }[];
  onNewDeck: () => void;
  onAddDeck: (deckId: string) => void;
  onEdit: () => void;
  onDelete: () => void;
  children: ReactNode;
}) {
  return (
    <details open className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)]">
      <summary className="cursor-pointer rounded-2xl px-5 py-4 text-base font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)]">
        {course.title}
        <span className="ml-2 text-xs font-normal text-[var(--muted-foreground)]">
          {deckCount} bộ · {cardCount} thẻ
        </span>
      </summary>
      <div className="flex flex-col gap-2 border-t border-[var(--border)] p-3">
        {course.summary && <p className="text-xs text-[var(--muted-foreground)]">{course.summary}</p>}
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={onNewDeck} className={buttonClass}>
            + Tạo bộ thẻ
          </button>
          {freeDecks.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) onAddDeck(e.target.value);
              }}
              aria-label={`Thêm bộ thẻ có sẵn vào ${course.title}`}
              className={`${buttonClass} max-w-60 bg-[var(--background)]`}
            >
              <option value="">Thêm bộ có sẵn…</option>
              {freeDecks.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.title}
                </option>
              ))}
            </select>
          )}
          <span className="grow" />
          <button type="button" onClick={onEdit} title="Sửa giáo trình" aria-label="Sửa giáo trình" className={buttonClass}>
            <Icon name="pencil" />
          </button>
          <button type="button" onClick={onDelete} title="Xoá giáo trình" aria-label="Xoá giáo trình" className={buttonClass}>
            <Icon name="trash" />
          </button>
        </div>
        {deckCount === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-sm text-[var(--muted-foreground)]">
            Giáo trình chưa có bộ thẻ nào.
          </p>
        ) : (
          children
        )}
      </div>
    </details>
  );
}
