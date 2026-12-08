"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "@/components/learn/icons";
import { JLPT_LEVELS, LevelBadge, LevelSelect } from "@/components/learn/level-select";

/** A "giáo trình": personal, or shared (admin-authored, `user` null). */
export interface Course {
  _id: string;
  title: string;
  summary?: string;
  level?: string;
  user?: string | null;
  pillar?: "vocab" | "grammar";
  decks: string[];
}

export interface CourseDraft {
  /** `null` creates a new course. */
  id: string | null;
  title: string;
  summary: string;
  level: string;
}

export const emptyCourse: CourseDraft = { id: null, title: "", summary: "", level: "" };

export const courseDraft = (c: Course): CourseDraft => ({
  id: c._id,
  title: c.title,
  summary: c.summary ?? "",
  level: c.level ?? "",
});

const buttonClass =
  "inline-flex h-8 items-center justify-center rounded-lg border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--layer-hover)]";
const inputClass =
  "block w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary-focus)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-focus)]";
const submitClass =
  "self-end rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60";

/** Level chips over a course list; hidden when no course has a level. */
export function CourseLevelFilter({
  courses,
  value,
  onChange,
}: {
  courses: Course[];
  value: string;
  onChange: (level: string) => void;
}) {
  const levels = JLPT_LEVELS.filter((lv) => courses.some((c) => c.level === lv));
  if (levels.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Lọc giáo trình theo cấp độ">
      {["", ...levels].map((lv) => (
        <button
          key={lv || "all"}
          type="button"
          aria-pressed={value === lv}
          onClick={() => onChange(lv)}
          className={`${buttonClass} ${value === lv ? "!border-[var(--primary)] !text-[var(--primary)]" : ""}`}
        >
          {lv || "Mọi cấp độ"}
        </button>
      ))}
    </div>
  );
}

/** A collapsible course. Without the action props it is read-only. */
export function CourseSection({
  course,
  deckCount,
  cardCount,
  shared,
  onNewDeck,
  onAddDecks,
  onEdit,
  onDelete,
  children,
}: {
  course: Course;
  deckCount: number;
  cardCount: number;
  /** Show the "Chung" chip. */
  shared?: boolean;
  onNewDeck?: () => void;
  onAddDecks?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  children: ReactNode;
}) {
  return (
    <details open={!shared} className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)]">
      <summary className="cursor-pointer rounded-2xl px-5 py-4 text-base font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)]">
        <span className="mr-2">{course.title}</span>
        {course.level && <LevelBadge level={course.level} className="mr-2" />}
        {shared && (
          <span className="mr-2 rounded-full bg-[var(--layer)] px-2 py-0.5 text-xs font-medium text-[var(--muted-foreground)]">
            Chung
          </span>
        )}
        <span className="text-xs font-normal text-[var(--muted-foreground)]">
          {deckCount} bộ · {cardCount} thẻ
        </span>
      </summary>
      <div className="flex flex-col gap-2 border-t border-[var(--border)] p-3">
        {course.summary && <p className="text-xs text-[var(--muted-foreground)]">{course.summary}</p>}
        {(onNewDeck || onAddDecks || onEdit || onDelete) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {onNewDeck && (
              <button type="button" onClick={onNewDeck} className={buttonClass}>
                + Tạo bộ thẻ
              </button>
            )}
            {onAddDecks && (
              <button type="button" onClick={onAddDecks} aria-haspopup="dialog" className={buttonClass}>
                + Thêm bộ có sẵn
              </button>
            )}
            <span className="grow" />
            {onEdit && (
              <button type="button" onClick={onEdit} title="Sửa giáo trình" aria-label="Sửa giáo trình" className={buttonClass}>
                <Icon name="pencil" />
              </button>
            )}
            {onDelete && (
              <button type="button" onClick={onDelete} title="Xoá giáo trình" aria-label="Xoá giáo trình" className={buttonClass}>
                <Icon name="trash" />
              </button>
            )}
          </div>
        )}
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

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--foreground)]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg px-2 text-xl leading-none text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function CourseFormDialog({
  initial,
  onSave,
  onClose,
}: {
  initial: CourseDraft;
  /** Resolves `false` when saving failed, so the popup stays open. */
  onSave: (draft: CourseDraft) => Promise<boolean>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const ok = await onSave({ ...draft, title: draft.title.trim(), summary: draft.summary.trim() });
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <Modal title={initial.id ? "Sửa giáo trình" : "Tạo giáo trình mới"} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <label className="text-sm">
          <span className="text-[var(--muted-foreground)]">Tên giáo trình</span>
          <input
            required
            autoFocus
            maxLength={200}
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className={`mt-1 ${inputClass}`}
            placeholder="Minna no Nihongo I"
          />
        </label>
        <div className="text-sm">
          <span className="text-[var(--muted-foreground)]">Cấp độ</span>
          <LevelSelect value={draft.level} onChange={(level) => setDraft({ ...draft, level })} />
        </div>
        <label className="text-sm">
          <span className="text-[var(--muted-foreground)]">Mô tả (không bắt buộc)</span>
          <input
            maxLength={500}
            value={draft.summary}
            onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
            className={`mt-1 ${inputClass}`}
          />
        </label>
        <button type="submit" disabled={saving || draft.title.trim() === ""} className={submitClass}>
          {saving ? "Đang lưu…" : initial.id ? "Lưu" : "Tạo giáo trình"}
        </button>
      </form>
    </Modal>
  );
}

/** Pick existing items (search by name, filter by level): decks for a course, grammar points for a deck. */
export function DeckPickerDialog({
  courseTitle,
  decks,
  noun = "bộ thẻ",
  onAdd,
  onClose,
}: {
  courseTitle: string;
  /** What can still be added. */
  decks: { _id: string; title: string; level?: string; cardCount?: number }[];
  noun?: string;
  onAdd: (deckIds: string[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const needle = query.trim().toLowerCase();
  const shown = decks.filter(
    (d) => (!level || d.level === level) && (!needle || d.title.toLowerCase().includes(needle)),
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const ok = await onAdd(picked);
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <Modal title={`Thêm ${noun} vào “${courseTitle}”`} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <input
          autoFocus
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={`Tìm ${noun}`}
          placeholder="Tìm theo tên…"
          className={inputClass}
        />
        <LevelSelect value={level} onChange={setLevel} />
        <ul className="max-h-72 overflow-y-auto rounded-xl border border-[var(--border)]">
          {shown.length === 0 && (
            <li className="p-4 text-center text-sm text-[var(--muted-foreground)]">Không có {noun} phù hợp.</li>
          )}
          {shown.map((d) => (
            <li key={d._id}>
              <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--layer-hover)]">
                <input
                  type="checkbox"
                  checked={picked.includes(d._id)}
                  onChange={(e) =>
                    setPicked(e.target.checked ? [...picked, d._id] : picked.filter((id) => id !== d._id))
                  }
                />
                <span className="min-w-0 grow truncate" title={d.title}>
                  {d.title}
                </span>
                {d.level && <LevelBadge level={d.level} />}
                {d.cardCount !== undefined && (
                  <span className="text-xs text-[var(--muted-foreground)]">{d.cardCount} thẻ</span>
                )}
              </label>
            </li>
          ))}
        </ul>
        {/* The API takes at most 200 decks in one request. */}
        <button type="submit" disabled={saving || picked.length === 0 || picked.length > 200} className={submitClass}>
          {saving ? "Đang thêm…" : `Thêm ${picked.length} ${noun}`}
        </button>
      </form>
    </Modal>
  );
}
