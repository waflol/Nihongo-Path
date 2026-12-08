"use client";

import { deckPillar } from "./pillar-nav";
import { DeckCatalog } from "./deck-catalog";
import { CourseSection, type Course } from "./course-section";
import { isCatalogDeck } from "@/lib/deck-catalog";

import { fetchShared } from "@/lib/inflight-fetch";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { emitSessionChanged } from "@/lib/session-events";
import { ConfirmDialog } from "@/components/learn/confirm-dialog";
import { Icon } from "@/components/learn/icons";
import { LevelBadge, LevelSelect, levelStyle } from "@/components/learn/level-select";
import { NewPerDay } from "@/components/learn/new-per-day";
import { CategoryChip, CategoryFilter, deckCategories } from "@/components/learn/category-filter";
import { DeckProcessing, RetryExamplesButton, reloadDecks, useDeckProgressPolling, type DeckExamples } from "@/components/learn/deck-processing";

/**
 * Deck list + per-deck progress + **card management** (P3-UI-03, P3-UI-05).
 *
 * Talks to the `/api/flashcards/…` + `/api/srs/…` gateways (the access token
 * stays server-side, P2-UI-05). Per deck the console shows:
 * - the card count + the caller's `{ new, due }` SRS counts,
 * - an inline form to ADD a card (front / back / tags),
 * - the card list with a delete button.
 *
 * Shared decks are read-only for learners (admin-managed, T-P3-08), so the
 * add/delete affordances only appear on the caller's own decks.
 */

interface Deck {
  _id: string;
  title: string;
  summary?: string;
  shared: boolean;
  level?: string;
  category?: string;
  systemKey?: string;
  course?: string | null;
  status: string;
  cardCount: number;
  examples?: DeckExamples | null;
  createdAt: string;
}


interface DeckProgress {
  [deckId: string]: { new: number; due: number };
}

const inputClass =
  "block w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary-focus)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-focus)]";

export function DecksConsole({ heading: Heading = "h1" }: { /** `h2` under a page banner that already has the title. */ heading?: "h1" | "h2" }) {
  const router = useRouter();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [progress, setProgress] = useState<DeckProgress>({});
  // A load has completed for the current `version` — "loading" is DERIVED
  // (`loadedFor !== version`), not a separate flag (P2 console pattern).
  const [loadedFor, setLoadedFor] = useState(-1);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newLevel, setNewLevel] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [newCourseId, setNewCourseId] = useState("");
  /** The course popup: `id` null creates, otherwise edits. */
  const [courseForm, setCourseForm] = useState<{ id: string | null; title: string; summary: string } | null>(null);
  const [savingCourse, setSavingCourse] = useState(false);
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState<Course | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [confirmResetId, setConfirmResetId] = useState<string | null>(null);

  // Card management state, per open deck.

  const loading = loadedFor !== version;
  useDeckProgressPolling(decks, "/api/flashcards/decks", setDecks);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const res = await fetchShared("/api/flashcards/decks", { cache: "no-store" }).catch(
        () => null,
      );
      if (cancelled) return;
      if (!res) {
        setError("Không kết nối được API");
        setLoadedFor(version);
        return;
      }
      if (res.status === 401) {
        emitSessionChanged();
        setError("Cần đăng nhập để xem bộ thẻ của bạn");
        setLoadedFor(version);
        return;
      }
      const rawList = (await res.json().catch(() => [])) as (Deck & {
        pillar?: string;
        systemKey?: string;
        category?: string;
      })[];
      if (cancelled) return;
      const list = (Array.isArray(rawList) ? rawList : []).filter(
        (d) => deckPillar(d) === "vocab",
      );
      setDecks(list);

      const courseRes = await fetch("/api/flashcards/courses", { cache: "no-store" }).catch(() => null);
      const courseList = courseRes?.ok ? ((await courseRes.json().catch(() => [])) as Course[]) : [];
      if (cancelled) return;
      setCourses(courseList);

      // Progress is a second call scoped to the caller's OWN decks (P3-UI-03
      // "hiển thị số thẻ mới/đến hạn"). A failure here must not blank the
      // deck list — progress cells simply show "—".
      // Textbook / industry decks load their own counts when opened.
      const ids = list.filter((d) => !isCatalogDeck(d)).map((d) => d._id);
      if (ids.length > 0) {
        const progRes = await fetch(
          `/api/srs/decks-progress?deckIds=${encodeURIComponent(ids.join(","))}`,
          { cache: "no-store" },
        ).catch(() => null);
        if (progRes && progRes.ok && !cancelled) {
          setProgress((await progRes.json().catch(() => ({}))) as DeckProgress);
        }
      }
      if (cancelled) return;
      setLoadedFor(version);
      setError(null);
    })();

    return () => {
      cancelled = true;
    };
  }, [version]);

  /** Refetch the list + progress (after create/delete). */
  function refetch() {
    setVersion((v) => v + 1);
  }



  async function createDeck(event: FormEvent) {
    event.preventDefault();
    setCreating(true);
    setError(null);
    const res = await fetch("/api/flashcards/decks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle,
        level: newLevel || undefined,
        category: newCategory.trim() || undefined,
        courseId: newCourseId || undefined,
      }),
    }).catch(() => null);
    setCreating(false);
    if (!res) {
      setError("Không kết nối được API");
      return;
    }
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as
        | { message?: string }
        | null;
      setError(data?.message ? `Lỗi: ${data.message}` : `Thất bại (${res.status})`);
      return;
    }
    setNewTitle("");
    setNewLevel("");
    setNewCategory("");
    setShowForm(false);
    refetch();
  }

  function openDeckForm(courseId: string) {
    setNewCourseId(courseId);
    setShowForm(true);
  }

  /** One course/deck write, then reload; `false` leaves the error on screen. */
  async function write(url: string, method: "POST" | "PATCH" | "DELETE", body?: object): Promise<boolean> {
    setError(null);
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null);
    if (!res?.ok) {
      setError(res ? `Thất bại (${res.status})` : "Không kết nối được API");
      return false;
    }
    refetch();
    return true;
  }

  const moveDeck = (deckId: string, courseId: string) =>
    write(`/api/flashcards/decks/${deckId}`, "PATCH", { courseId });

  async function saveCourse(event: FormEvent) {
    event.preventDefault();
    if (!courseForm) return;
    setSavingCourse(true);
    const { id, title, summary } = courseForm;
    const ok = await write(
      id ? `/api/flashcards/courses/${id}` : "/api/flashcards/courses",
      id ? "PATCH" : "POST",
      { title: title.trim(), summary: summary.trim() },
    );
    setSavingCourse(false);
    if (ok) setCourseForm(null);
  }

  async function remove(deckId: string) {
    setDeletingId(deckId);
    setError(null);
    const res = await fetch(`/api/flashcards/decks/${deckId}`, {
      method: "DELETE",
    }).catch(() => null);
    setDeletingId(null);
    if (res?.ok) {
      refetch();
    } else if (res && res.status === 403) {
      setError("Chỉ chủ sở hữu xoá được bộ thẻ cá nhân");
    } else {
      setError("Xoá thất bại");
    }
  }

  /**
   * Reset a personal deck's SRS progress: every card becomes new again (the
   * cards themselves are kept). A learner may reset only their own decks.
   */
  async function reset(deckId: string) {
    setResettingId(deckId);
    setError(null);
    const res = await fetch(`/api/srs/decks/${deckId}/reset`, {
      method: "POST",
    }).catch(() => null);
    setResettingId(null);
    if (res?.ok) {
      refetch(); // reload the new/due counters
    } else {
      setError("Đặt lại bộ thẻ thất bại");
    }
  }



  const ownList = decks.filter((d) => !isCatalogDeck(d));

  // Decks whose course is unknown (not loaded, deleted elsewhere) stay in the loose list.
  const courseIds = new Set(courses.map((c) => c._id));
  const looseList = ownList.filter((d) => !d.course || !courseIds.has(d.course));
  const inCatFilter = (d: Deck) => !catFilter || d.category === catFilter;

  function renderDeck(deck: Deck) {
    const mine = !deck.shared;
    const counts = progress[deck._id];
    return (
      <div
        key={deck._id}
        role="link"
        tabIndex={0}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a,button,input,select,textarea,label,[role=dialog]")) return;
          router.push(`/learn/decks/${deck._id}`);
        }}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && e.key === "Enter") router.push(`/learn/decks/${deck._id}`);
        }}
        style={levelStyle(deck.level ?? "")}
        className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-l-4 border-[var(--border)] border-l-[var(--lv)] bg-[var(--background-1)] bg-[linear-gradient(100deg,color-mix(in_srgb,var(--lv)_10%,transparent),transparent_45%)] px-4 py-3 transition hover:border-[var(--lv)]"
      >
        <div className="contents">
          <div className="order-1 min-w-0 flex-1 basis-60">
            <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-semibold text-[var(--foreground)]">
              <Link href={`/learn/decks/${deck._id}`} className="hover:text-[var(--primary)] hover:underline">
                {deck.title}
              </Link>
              {deck.shared && (
                <span className="rounded-full bg-[var(--layer)] px-2 py-0.5 text-xs font-medium text-[var(--muted-foreground)]">
                  Chung
                </span>
              )}
              {deck.status === "DRAFT" && (
                <span className="rounded-full bg-[#fef9c3] px-2 py-0.5 text-xs font-medium text-[#a16207] dark:bg-[#3a3210] dark:text-[#fde047]">
                  Bản nháp
                </span>
              )}
              <CategoryChip category={deck.category} />
              {deck.level && (
                <LevelBadge level={deck.level} />
              )}
            </h3>
            {deck.summary && (
              <p className="mt-1 line-clamp-2 text-xs text-[var(--muted-foreground)]">
                {deck.summary}
              </p>
            )}
          </div>

          <div className="order-3 flex flex-wrap items-center gap-1.5">
            <a
              href={`/api/flashcards/decks/${deck._id}/export`}
              download
              title="Xuất CSV — tải toàn bộ thẻ của bộ này (nhập lại được)"
              aria-label="Xuất CSV"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-60"
            >
              <Icon name="download" />
            </a>
            {mine && (
              <RetryExamplesButton
                deckId={deck._id}
                iconOnly
                className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-60"
                onChanged={() => void reloadDecks("/api/flashcards/decks", setDecks)}
              />
            )}
            <Link
                href={`/learn/study?deck=${deck._id}`}
                title="Học"
                aria-label="Học"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
              >
                <Icon name="play" />
              </Link>
            <button
                type="button"
                onClick={() => setConfirmResetId(deck._id)}
                disabled={resettingId === deck._id}
                title="Đặt lại tiến độ học — mọi thẻ thành thẻ mới (thẻ vẫn giữ nguyên)"
                aria-label="Đặt lại tiến độ"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-60"
              >
                <Icon name="reset" className={"size-4" + (resettingId === deck._id ? " animate-spin" : "")} />
              </button>
            {mine && deck.course && courseIds.has(deck.course) && (
                    <button
                      type="button"
                      onClick={() => void moveDeck(deck._id, "")}
                      title="Gỡ khỏi giáo trình (bộ thẻ vẫn giữ nguyên)"
                      aria-label="Gỡ khỏi giáo trình"
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]"
                    >
                      <Icon name="x" />
                    </button>
                  )}
                  {mine && (
              <button
                type="button"
                onClick={() => void remove(deck._id)}
                disabled={deletingId === deck._id}
                title="Xoá"
                aria-label="Xoá"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--destructive)] text-[var(--destructive)] hover:bg-[#fef2f2] disabled:opacity-60"
              >
                <Icon name="trash" />
              </button>
            )}
          </div>
        </div>

        {/* Progress (P3-UI-03: số thẻ mới/đến hạn) */}
        <dl className="order-2 flex flex-wrap gap-1.5 text-xs text-[var(--muted-foreground)] [&>div]:rounded-full [&>div]:bg-[var(--layer-hover)] [&>div]:px-2.5 [&>div]:py-0.5">
          <div>
            <dt className="inline">Tổng thẻ: </dt>
            <dd className="inline font-semibold text-[var(--foreground)]">
              {deck.cardCount}
            </dd>
          </div>
          <div>
            <dt className="inline">Thẻ mới: </dt>
            <dd className="inline font-semibold text-[var(--foreground)]">
              {counts ? counts.new : "—"}
            </dd>
          </div>
          <div>
            <dt className="inline">Đến hạn: </dt>
            <dd className="inline font-semibold text-[var(--foreground)]">
              {counts ? counts.due : "—"}
            </dd>
          </div>
          {deck.createdAt && (
            <div>
              <dt className="inline">Tạo: </dt>
              <dd className="inline">
                {new Date(deck.createdAt).toLocaleDateString("vi-VN")}
              </dd>
            </div>
          )}
        </dl>

        {deck.examples && (
          <div className="order-4 w-full">
            <DeckProcessing
              examples={deck.examples}
              draft={deck.status === "DRAFT"}
              deckId={deck._id}
              onChanged={() => void reloadDecks("/api/flashcards/decks", setDecks)}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <ConfirmDialog
        open={confirmResetId !== null}
        title="Đặt lại tiến độ?"
        message="Mọi thẻ trong bộ này sẽ trở thành thẻ mới và lịch ôn tập của bạn bị xoá. Thẻ vẫn được giữ nguyên."
        confirmLabel="Đặt lại"
        busy={resettingId !== null}
        onCancel={() => setConfirmResetId(null)}
        onConfirm={() => {
          const id = confirmResetId;
          if (id) void reset(id).finally(() => setConfirmResetId(null));
        }}
      />
      <ConfirmDialog
        open={confirmDeleteCourse !== null}
        title="Xoá giáo trình?"
        message={`Chỉ xoá giáo trình “${confirmDeleteCourse?.title ?? ""}”. Các bộ thẻ bên trong vẫn được giữ lại.`}
        confirmLabel="Xoá"
        onCancel={() => setConfirmDeleteCourse(null)}
        onConfirm={() => {
          const course = confirmDeleteCourse;
          setConfirmDeleteCourse(null);
          if (course) void write(`/api/flashcards/courses/${course._id}`, "DELETE");
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Bộ flashcard
        </Heading>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {Heading === "h2" && <NewPerDay pillar="vocab" className="!m-0 !w-auto !max-w-none !p-0" />}
          <button
            type="button"
            onClick={() => setCourseForm({ id: null, title: "", summary: "" })}
            aria-haspopup="dialog"
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
          >
            + Tạo giáo trình
          </button>
          <button
            type="button"
            onClick={() => openDeckForm("")}
            aria-haspopup="dialog"
            className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)]"
          >
            + Tạo bộ thẻ
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]"
        >
          {error}
        </p>
      )}

      {courseForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCourseForm(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setCourseForm(null);
          }}
        >
          <form
            onSubmit={saveCourse}
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-form-title"
            className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="course-form-title" className="text-base font-semibold text-[var(--foreground)]">
                {courseForm.id ? "Sửa giáo trình" : "Tạo giáo trình mới"}
              </h2>
              <button
                type="button"
                onClick={() => setCourseForm(null)}
                aria-label="Đóng"
                className="rounded-lg px-2 text-xl leading-none text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                ×
              </button>
            </div>
            <div className="mt-4 flex flex-col gap-3">
              <label className="text-sm">
                <span className="text-[var(--muted-foreground)]">Tên giáo trình</span>
                <input
                  required
                  autoFocus
                  maxLength={200}
                  value={courseForm.title}
                  onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                  className={`mt-1 ${inputClass}`}
                  placeholder="Minna no Nihongo I"
                />
              </label>
              <label className="text-sm">
                <span className="text-[var(--muted-foreground)]">Mô tả (không bắt buộc)</span>
                <input
                  maxLength={500}
                  value={courseForm.summary}
                  onChange={(e) => setCourseForm({ ...courseForm, summary: e.target.value })}
                  className={`mt-1 ${inputClass}`}
                />
              </label>
              <button
                type="submit"
                disabled={savingCourse || courseForm.title.trim() === ""}
                className="self-end rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingCourse ? "Đang lưu…" : courseForm.id ? "Lưu" : "Tạo giáo trình"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create a personal deck */}
      {showForm && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setShowForm(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setShowForm(false);
        }}
      >
      <form
        onSubmit={createDeck}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-deck-title"
        className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="create-deck-title" className="text-base font-semibold text-[var(--foreground)]">
            Tạo bộ thẻ mới
          </h2>
          <button
            type="button"
            onClick={() => setShowForm(false)}
            aria-label="Đóng"
            className="rounded-lg px-2 text-xl leading-none text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            ×
          </button>
        </div>
        <div className="mt-4 flex flex-col gap-3">
          <label className="grow text-sm">
            <span className="text-[var(--muted-foreground)]">Tên bộ thẻ</span>
            <input
              required
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className={`mt-1 ${inputClass}`}
              placeholder="Từ vựng N5"
            />
          </label>
          <div className="w-full text-sm">
            <span className="text-[var(--muted-foreground)]">Cấp độ</span>
            <LevelSelect value={newLevel} onChange={(lv) => setNewLevel(lv)} />
          </div>
          <label className="w-full text-sm">
            <span className="text-[var(--muted-foreground)]">Phân loại</span>
            <input
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              list="deck-category-list"
              className={`mt-1 ${inputClass}`}
              placeholder="Từ vựng, Kanji…"
            />
            <datalist id="deck-category-list">
              {deckCategories(ownList).map(([c]) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          {courses.length > 0 && (
            <label className="w-full text-sm">
              <span className="text-[var(--muted-foreground)]">Giáo trình</span>
              <select value={newCourseId} onChange={(e) => setNewCourseId(e.target.value)} className={`mt-1 ${inputClass}`}>
                <option value="">Không thuộc giáo trình</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="submit"
            disabled={creating || newTitle.trim() === ""}
            className="self-end rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? "Đang tạo…" : "Tạo bộ"}
          </button>
        </div>
      </form>
      </div>
      )}

      <CategoryFilter decks={ownList} value={catFilter} onChange={setCatFilter} />

      {courses.length > 0 && (
        <section className="mt-6">
          <h3 className="text-lg font-semibold text-[var(--foreground)]">Giáo trình của tôi</h3>
          <div className="mt-3 space-y-3">
            {courses.map((course) => {
              const inCourse = ownList.filter((d) => d.course === course._id);
              const shown = inCourse.filter(inCatFilter);
              return (
                <CourseSection
                  key={course._id}
                  course={course}
                  deckCount={inCourse.length}
                  cardCount={inCourse.reduce((n, d) => n + d.cardCount, 0)}
                  freeDecks={looseList.filter((d) => !d.shared)}
                  onNewDeck={() => openDeckForm(course._id)}
                  onAddDeck={(deckId) => void moveDeck(deckId, course._id)}
                  onEdit={() => setCourseForm({ id: course._id, title: course.title, summary: course.summary ?? "" })}
                  onDelete={() => setConfirmDeleteCourse(course)}
                >
                  {shown.map(renderDeck)}
                </CourseSection>
              );
            })}
          </div>
        </section>
      )}

      {/* Deck list */}
      <div className="mt-6 flex flex-col gap-2">
        {loading && (
          <p className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
            Đang tải…
          </p>
        )}
        {!loading && ownList.length === 0 && courses.length === 0 && (
          <p className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
            Chưa có bộ thẻ nào. Tạo bộ đầu tiên phía trên hoặc nhập hàng
            loạt{" "}
            <Link
              href="/admin/import"
              className="font-medium text-[var(--primary)] hover:underline"
            >
              tại khu quản trị
            </Link>
            .
          </p>
        )}
        {looseList.filter(inCatFilter).map(renderDeck)}
      </div>

      <DeckCatalog decks={decks.filter(isCatalogDeck)} />
    </div>
  );
}
