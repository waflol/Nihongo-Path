"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "@/components/learn/icons";
import { JLPT_LEVELS, LevelBadge, LevelMultiSelect, LevelSelect, parseLevels } from "@/components/learn/level-select";

/** A "giáo trình": personal, or shared (admin-authored, `user` null). */
export interface Course {
  _id: string;
  title: string;
  summary?: string;
  level?: string;
  user?: string | null;
  pillar?: "vocab" | "grammar";
  status?: "DRAFT" | "PUBLISHED";
  decks: string[];
}

export interface CourseDraft {
  /** `null` creates a new course. */
  id: string | null;
  title: string;
  summary: string;
  level: string;
}

/** Does the course cover `level` (any when empty)? */
export const hasLevel = (c: { level?: string }, level: string) => !level || parseLevels(c.level).includes(level);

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
  const levels = JLPT_LEVELS.filter((lv) => courses.some((c) => parseLevels(c.level).includes(lv)));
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
  onTogglePublish,
  onOpen,
  studyHref,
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
  /** Admin only: publish / unpublish. */
  onTogglePublish?: () => void;
  onOpen?: () => void;
  /** "Học" button: study every deck of the course as one queue. */
  studyHref?: string;
  children: ReactNode;
}) {
  const published = course.status !== "DRAFT";
  // Inside <summary>: cancel the default so a button press does not fold the course.
  const iconButton = (label: string, icon: "pencil" | "trash" | "eye" | "eye-off", run: () => void, extra = "") => (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        run();
      }}
      title={label}
      aria-label={`${label}: ${course.title}`}
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)] ${extra}`}
    >
      <Icon name={icon} />
    </button>
  );
  return (
    <details
      className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)]"
      onToggle={(e) => {
        if (e.currentTarget.open) onOpen?.();
      }}
    >
      <summary className="cursor-pointer rounded-2xl px-5 py-4 text-base font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)]">
        <span className="mr-2">{course.title}</span>
        {parseLevels(course.level).map((lv) => (
          <LevelBadge key={lv} level={lv} className="mr-1" />
        ))}
        <span className="mr-1" />
        {shared && (
          <span className="mr-2 rounded-full bg-[var(--layer)] px-2 py-0.5 text-xs font-medium text-[var(--muted-foreground)]">
            Chung
          </span>
        )}
        {onTogglePublish && (
          <span
            className={`mr-2 rounded-full px-2 py-0.5 text-xs font-medium ${published ? "bg-[#f0fdf4] text-[#15803d]" : "bg-[#fef9c3] text-[#a16207]"}`}
          >
            {published ? "Công khai" : "Bản nháp"}
          </span>
        )}
        <span className="text-xs font-normal text-[var(--muted-foreground)]">
          {deckCount} bộ · {cardCount} thẻ
        </span>
        {(onEdit || onTogglePublish || onDelete || studyHref) && (
          <span className="float-right -my-1.5 flex gap-1.5">
            {studyHref && deckCount > 0 && (
              <Link
                href={studyHref}
                onClick={(e) => e.stopPropagation()}
                title="Học cả giáo trình"
                aria-label={`Học cả giáo trình ${course.title}`}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--primary)] px-3 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)]"
              >
                <Icon name="play" /> Học
              </Link>
            )}
            {onEdit && iconButton("Sửa giáo trình", "pencil", onEdit)}
            {onTogglePublish &&
              iconButton(published ? "Bỏ công khai" : "Công khai", published ? "eye-off" : "eye", onTogglePublish)}
            {onDelete && iconButton("Xoá giáo trình", "trash", onDelete, "!border-[var(--destructive)] !text-[var(--destructive)]")}
          </span>
        )}
      </summary>
      <div className="flex flex-col gap-2 border-t border-[var(--border)] p-3">
        {course.summary && <p className="text-xs text-[var(--muted-foreground)]">{course.summary}</p>}
        {(onNewDeck || onAddDecks) && (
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
          <span className="text-[var(--muted-foreground)]">Cấp độ (chọn nhiều được)</span>
          <LevelMultiSelect value={draft.level} onChange={(level) => setDraft({ ...draft, level })} />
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

interface PickItem {
  _id: string;
  title: string;
  level?: string;
  cardCount?: number;
  /** Ids of the themes / contexts the item belongs to (grammar points). */
  themes?: string[];
  contexts?: string[];
}
interface PickOption {
  id: string;
  vi: string;
}

/**
 * Titles may carry furigana as `限[かぎ]`: search both the kanji form
 * (`限`) and the reading form (`かぎ`) so typing either one matches.
 */
function searchForms(title: string): string[] {
  const lower = title.toLowerCase();
  const kanji = lower.replace(/\[[^\]]*\]/g, "");
  const reading = lower.replace(/[\p{Script=Han}々]+\[([^\]]*)\]/gu, "$1");
  return [lower, kanji, reading];
}

const selectClass = `${inputClass} !w-auto min-w-0 grow`;

/**
 * Pick existing items (search by name, filter by level, theme and context):
 * decks for a course, grammar points for a deck. The picks keep the order they
 * were made in and can be moved before adding.
 */
export function DeckPickerDialog({
  courseTitle,
  decks,
  noun = "bộ thẻ",
  themeOptions,
  contextOptions,
  onAdd,
  onClose,
}: {
  courseTitle: string;
  /** What can still be added. */
  decks: PickItem[];
  noun?: string;
  themeOptions?: PickOption[];
  contextOptions?: PickOption[];
  /** Ids in the chosen order. */
  onAdd: (deckIds: string[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [theme, setTheme] = useState("");
  const [context, setContext] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const needle = query.trim().toLowerCase();
  const shown = decks.filter(
    (d) =>
      (!level || d.level === level) &&
      (!theme || d.themes?.includes(theme)) &&
      (!context || d.contexts?.includes(context)) &&
      (!needle || searchForms(d.title).some((t) => t.includes(needle))),
  );
  const byId = new Map(decks.map((d) => [d._id, d]));
  const allShownPicked = shown.length > 0 && shown.every((d) => picked.includes(d._id));

  function move(index: number, by: -1 | 1) {
    const next = [...picked];
    const to = index + by;
    if (to < 0 || to >= next.length) return;
    [next[index], next[to]] = [next[to], next[index]];
    setPicked(next);
  }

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
        {!!(themeOptions?.length || contextOptions?.length) && (
          <div className="flex flex-wrap gap-2">
            {themeOptions && themeOptions.length > 0 && (
              <select value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Lọc theo chủ đề" className={selectClass}>
                <option value="">Mọi chủ đề</option>
                {themeOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.vi}
                  </option>
                ))}
              </select>
            )}
            {contextOptions && contextOptions.length > 0 && (
              <select value={context} onChange={(e) => setContext(e.target.value)} aria-label="Lọc theo bối cảnh" className={selectClass}>
                <option value="">Mọi bối cảnh</option>
                {contextOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.vi}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
          <span>{shown.length} {noun} phù hợp</span>
          <button
            type="button"
            disabled={shown.length === 0}
            onClick={() =>
              setPicked(
                allShownPicked
                  ? picked.filter((id) => !shown.some((d) => d._id === id))
                  : [...picked, ...shown.filter((d) => !picked.includes(d._id)).map((d) => d._id)],
              )
            }
            className="font-medium text-[var(--primary)] hover:underline disabled:opacity-50"
          >
            {allShownPicked ? "Bỏ chọn các mục đang lọc" : "Chọn tất cả đang lọc"}
          </button>
        </div>
        <ul className="max-h-60 overflow-y-auto rounded-xl border border-[var(--border)]">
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
        {picked.length > 0 && (
          <div>
            <p className="text-xs font-medium text-[var(--muted-foreground)]">
              Thứ tự thêm ({picked.length}) — dùng mũi tên để đổi chỗ
            </p>
            <ol className="mt-1 max-h-44 overflow-y-auto rounded-xl border border-[var(--border)]">
              {picked.map((id, i) => (
                <li key={id} className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-[var(--foreground)]">
                  <span className="w-6 shrink-0 text-xs text-[var(--muted-foreground)]">{i + 1}</span>
                  <span className="min-w-0 grow truncate" title={byId.get(id)?.title}>
                    {byId.get(id)?.title}
                  </span>
                  {[
                    ["↑", "Lên", -1],
                    ["↓", "Xuống", 1],
                  ].map(([glyph, label, by]) => (
                    <button
                      key={label as string}
                      type="button"
                      onClick={() => move(i, by as -1 | 1)}
                      disabled={(by === -1 && i === 0) || (by === 1 && i === picked.length - 1)}
                      aria-label={`${label}: ${byId.get(id)?.title}`}
                      className="size-7 rounded-md border border-[var(--border)] text-xs hover:bg-[var(--layer-hover)] disabled:opacity-40"
                    >
                      {glyph}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPicked(picked.filter((x) => x !== id))}
                    aria-label={`Bỏ chọn ${byId.get(id)?.title}`}
                    className="size-7 rounded-md border border-[var(--border)] text-xs hover:bg-[var(--layer-hover)]"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
        {/* The API takes at most 200 decks in one request. */}
        <button type="submit" disabled={saving || picked.length === 0 || picked.length > 200} className={submitClass}>
          {saving ? "Đang thêm…" : `Thêm ${picked.length} ${noun}`}
        </button>
      </form>
    </Modal>
  );
}
