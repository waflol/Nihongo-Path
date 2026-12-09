"use client";

import { useConfirm } from "@/components/learn/use-confirm";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/learn/icons";
import { SharedCourses } from "@/components/admin/shared-courses";
import { DeckPickerDialog } from "@/components/learn/course-section";
import { groupByCategory, isCatalogDeck } from "@/lib/deck-catalog";
import { useGrammarCategories } from "@/lib/use-grammar-categories";
import { LevelBadge, LevelSelect } from "@/components/learn/level-select";
import { CategoryChip, CategoryFilter, deckCategories } from "@/components/learn/category-filter";
import { DeckProcessing, reloadDecks, useDeckProgressPolling, type DeckExamples } from "@/components/learn/deck-processing";

/**
 * Admin shared-deck management (P3-UI-04). Talks to the
 * `/api/flashcards/admin/decks` gateway (the access token stays server-side;
 * the API enforces `@ContentAdmin`, so a non-admin gets 403 even if the UI
 * gate were bypassed).
 *
 * - lists ALL shared decks (any status) with their card count,
 * - create / edit / publish-hold / delete,
 * - add cards to a shared deck (the learner import path is admin-only).
 *
 * Learners' personal decks are intentionally absent from this screen.
 */

interface SharedDeck {
  _id: string;
  title: string;
  summary?: string;
  level?: string;
  category?: string;
  systemKey?: string;
  pillar?: string;
  lang: string;
  status: string;
  cardCount: number;
  examples?: DeckExamples | null;
  createdAt: string;
  updatedAt: string;
}


const inputClass =
  "block w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary-focus)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-focus)]";

/** Textbooks and industry packs are listed together as "giáo trình". */
const isTextbook = (d: { systemKey?: string }) => /^(book|industry):/.test(d.systemKey ?? "");

/** Filter chip of a deck: every textbook collapses into one "Theo giáo trình" chip. */
const filterCategory = (d: { category?: string; systemKey?: string }) =>
  isTextbook(d) ? "Theo giáo trình" : d.category;

const PILLAR_TEXT = {
  vocab: { title: "Bộ Thẻ Từ Vựng", noun: "từ vựng" },
  kanji: { title: "Bộ thẻ Kanji", noun: "kanji" },
  grammar: { title: "Bộ thẻ Ngữ pháp", noun: "ngữ pháp" },
} as const;

/**
 * Shared decks of one pillar. Vocabulary decks are created and imported here;
 * grammar decks can be created and filled with grammar points here (besides the
 * system ones); kanji decks come only from the system sync. `embedded` drops the page chrome.
 */
export function SharedDecksConsole({
  pillar = "vocab",
  embedded = false,
}: {
  pillar?: "vocab" | "kanji" | "grammar";
  embedded?: boolean;
}) {
  const router = useRouter();
  const { themes, contexts } = useGrammarCategories();
  const { confirm, dialog } = useConfirm();
  const [decks, setAllDecks] = useState<SharedDeck[]>([]);
  const setDecks = (next: SharedDeck[]) =>
    setAllDecks(next.filter((d) => (d.pillar ?? "vocab") === pillar));
  // Grammar and kanji decks are browsed by JLPT level or by textbook.
  const [view, setView] = useState<"level" | "book" | "theme">("level");
  const [loadedFor, setLoadedFor] = useState(-1);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Create-deck form.
  const [creating, setCreating] = useState(false);
  // Grammar: the deck being filled, and the published points offered to it.
  const [filling, setFilling] = useState<{ deck: SharedDeck; points: { _id: string; title: string; level?: string; themes?: string[]; contexts?: string[] }[] } | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newLevel, setNewLevel] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [newSummary, setNewSummary] = useState("");

  // Edit-deck popup.
  const [editing, setEditing] = useState<SharedDeck | null>(null);
  const [editForm, setEditForm] = useState({ title: "", summary: "", level: "", category: "" });

  // Per-deck card management (only one deck expanded at a time).
  const [busyDeckId, setBusyDeckId] = useState<string | null>(null);

  const loading = loadedFor !== version;
  useDeckProgressPolling(decks, "/api/flashcards/admin/decks", setDecks);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const res = await fetch("/api/flashcards/admin/decks", {
        cache: "no-store",
      }).catch(() => null);
      if (cancelled) return;
      if (!res) {
        setError("Không kết nối được API");
        setLoadedFor(version);
        return;
      }
      if (res.status === 401) {
        setError("Cần đăng nhập để quản trị bộ thẻ chung");
        setLoadedFor(version);
        return;
      }
      if (res.status === 403) {
        setError("Tài khoản hiện tại không có quyền quản trị nội dung");
        setLoadedFor(version);
        return;
      }
      const list = (await res.json().catch(() => [])) as SharedDeck[];
      if (cancelled) return;
      setDecks(Array.isArray(list) ? list : []);
      setLoadedFor(version);
      setError(null);
    })();

    return () => {
      cancelled = true;
    };
  }, [version]);

  function refetch() {
    setVersion((v) => v + 1);
  }



  async function createDeck(event: FormEvent) {
    event.preventDefault();
    setCreating(true);
    setError(null);
    const res = await fetch("/api/flashcards/admin/decks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle,
        level: newLevel || undefined,
        category: newCategory.trim() || undefined,
        summary: newSummary || undefined,
        status: "DRAFT",
        pillar: pillar === "grammar" ? "grammar" : undefined,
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
    setNewSummary("");
    refetch();
  }

  async function openGrammarPicker(deck: SharedDeck) {
    setError(null);
    const res = await fetch("/api/admin/content/grammar/browse", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) {
      setError("Không tải được danh sách ngữ pháp");
      return;
    }
    const all = (await res.json()) as { _id: string; label: string; meaning?: string; level?: string; status: string; themeIds?: string[]; contextIds?: string[] }[];
    setFilling({
      deck,
      points: all
        .filter((p) => p.status === "PUBLISHED")
        .map((p) => ({ _id: p._id, title: p.meaning ? `${p.label} — ${p.meaning}` : p.label, level: p.level, themes: p.themeIds, contexts: p.contextIds })),
    });
  }

  async function addGrammar(grammarIds: string[]): Promise<boolean> {
    if (!filling) return false;
    const res = await fetch(`/api/flashcards/admin/decks/${filling.deck._id}/grammar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grammarIds }),
    }).catch(() => null);
    if (!res?.ok) {
      setError("Thêm mẫu ngữ pháp thất bại");
      return false;
    }
    refetch();
    return true;
  }

  async function updateDeck(
    id: string,
    patch: Partial<Pick<SharedDeck, "title" | "summary" | "level" | "status">>,
  ) {
    if (!(await confirm({ title: "Cập nhật bộ thẻ?", message: patch.status ? (patch.status === "PUBLISHED" ? "Bộ thẻ sẽ được công khai." : "Bộ thẻ sẽ được chuyển về bản nháp.") : "Thay đổi sẽ được lưu.", confirmLabel: "Cập nhật", tone: "primary" }))) return;
    setBusyDeckId(id);
    setError(null);
    const res = await fetch(`/api/flashcards/admin/decks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    setBusyDeckId(null);
    if (!res || !res.ok) {
      setError(res ? "Cập nhật thất bại" : "Không kết nối được API");
      return;
    }
    refetch();
  }

  function startEdit(deck: SharedDeck) {
    setEditing(deck);
    setEditForm({
      title: deck.title,
      summary: deck.summary ?? "",
      level: deck.level ?? "",
      category: deck.category ?? "",
    });
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setBusyDeckId(editing._id);
    setError(null);
    const res = await fetch(`/api/flashcards/admin/decks/${editing._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editForm.title.trim(),
        summary: editForm.summary,
        level: editForm.level,
        category: editForm.category.trim(),
      }),
    }).catch(() => null);
    setBusyDeckId(null);
    if (!res || !res.ok) {
      setError(res ? "Cập nhật thất bại" : "Không kết nối được API");
      return;
    }
    setEditing(null);
    refetch();
  }

  async function remove(deckId: string) {
    if (!(await confirm({ title: "Xoá bộ thẻ?", message: "Bộ thẻ và các thẻ trong đó sẽ bị xoá. Không thể hoàn tác.", confirmLabel: "Xoá" }))) return;
    setBusyDeckId(deckId);
    setError(null);
    const res = await fetch(`/api/flashcards/admin/decks/${deckId}`, {
      method: "DELETE",
    }).catch(() => null);
    setBusyDeckId(null);
    if (res?.ok) {
      refetch();
    } else {
      setError("Xoá thất bại");
    }
  }


  /** Edit / publish / delete on a deck row inside a course. */
  function deckActions(deckId: string) {
    const deck = decks.find((d) => d._id === deckId);
    if (!deck) return null;
    const published = deck.status === "PUBLISHED";
    const buttonClass =
      "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-60";
    return (
      <>
        <button type="button" onClick={() => startEdit(deck)} title="Sửa thông tin" aria-label={`Sửa ${deck.title}`} className={buttonClass}>
          <Icon name="pencil" />
        </button>
        <button
          type="button"
          disabled={busyDeckId === deckId}
          onClick={() => void updateDeck(deckId, { status: published ? "DRAFT" : "PUBLISHED" })}
          title={published ? "Bỏ công khai" : "Công khai"}
          aria-label={`${published ? "Bỏ công khai" : "Công khai"} ${deck.title}`}
          className={buttonClass}
        >
          <Icon name={published ? "eye-off" : "eye"} />
        </button>
        <button
          type="button"
          disabled={busyDeckId === deckId}
          onClick={() => void remove(deckId)}
          title="Xoá"
          aria-label={`Xoá ${deck.title}`}
          className={`${buttonClass} !border-[var(--destructive)] !text-[var(--destructive)]`}
        >
          <Icon name="trash" />
        </button>
      </>
    );
  }

  return (
    <div className={embedded ? "mt-6 w-full" : "mx-auto w-full max-w-6xl px-4 py-8 sm:px-6"}>
      {dialog}
      {filling && (
        <DeckPickerDialog
          courseTitle={filling.deck.title}
          noun="mẫu ngữ pháp"
          themeOptions={themes}
          contextOptions={contexts}
          decks={filling.points}
          onAdd={addGrammar}
          onClose={() => setFilling(null)}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {embedded ? (
          <h2 className="text-lg font-semibold text-[var(--foreground)]">{PILLAR_TEXT[pillar].title}</h2>
        ) : (
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">{PILLAR_TEXT[pillar].title}</h1>
        )}
        {pillar === "vocab" && (
          <Link
            href="/admin/import"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)]"
          >
            ⬆ Nhập từ CSV / XLSX
          </Link>
        )}
      </div>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">
        Bộ thẻ {PILLAR_TEXT[pillar].noun} dùng chung cho người học: bạn chỉnh và thêm thẻ; người
        học chỉ đọc và ôn tập. Bộ thẻ cá nhân của người học không xuất hiện
        ở đây.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]"
        >
          {error}
        </p>
      )}

      {/* Create a shared deck (kanji decks are system-made) */}
      {pillar !== "kanji" && <form
        onSubmit={createDeck}
        className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5"
      >
        <h2 className="text-sm font-semibold text-[var(--foreground)]">
          Tạo bộ thẻ chung
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <label className="block text-sm">
            <span className="text-[var(--muted-foreground)]">Tên (bắt buộc)</span>
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className={`mt-1 ${inputClass}`}
              placeholder="Tủ từ N5"
            />
          </label>
          <div className="block text-sm">
            <span className="text-[var(--muted-foreground)]">Cấp độ</span>
            <LevelSelect value={newLevel} onChange={(lv) => setNewLevel(lv)} />
          </div>
          <label className="block text-sm">
            <span className="text-[var(--muted-foreground)]">Phân loại</span>
            <input
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              list="deck-category-list"
              className={`mt-1 ${inputClass}`}
              placeholder="Từ vựng, Kanji…"
            />
            <datalist id="deck-category-list">
              {deckCategories(decks).map(([c]) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="block text-sm">
            <span className="text-[var(--muted-foreground)]">Mô tả ngắn</span>
            <input
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              className={`mt-1 ${inputClass}`}
              placeholder="Từ vựng cơ bản N5 theo chủ đề"
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={creating || newTitle.trim() === ""}
          className="mt-3 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {creating ? "Đang tạo…" : "Tạo bộ thẻ chung"}
        </button>
      </form>}

      {/* Shared-deck list */}
      {pillar === "vocab" ? (
        <CategoryFilter decks={decks.map((d) => ({ category: filterCategory(d) }))} value={catFilter} onChange={setCatFilter} />
      ) : (
        <div className="mt-5 space-y-3">
          <div className="inline-flex rounded-xl bg-[var(--background-1)] p-1" role="group" aria-label="Cách phân loại">
            {(
              [
                ["level", "Theo JLPT"],
                ["book", "Theo sách"],
                ["theme", "Theo chủ đề"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => {
                  setView(key);
                  setCatFilter("");
                }}
                className={
                  "rounded-lg px-4 py-1.5 text-sm font-medium transition-colors " +
                  (view === key
                    ? "bg-[var(--layer)] text-[var(--foreground)] shadow"
                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]")
                }
              >
                {label}
              </button>
            ))}
          </div>
          {view !== "level" && (
            <CategoryFilter decks={decks.filter((d) => d.systemKey?.startsWith(view === "book" ? "book:" : "theme:"))} value={catFilter} onChange={setCatFilter} />
          )}
        </div>
      )}

      <div className="mt-6 space-y-3">
        {loading && (
          <p className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
            Đang tải…
          </p>
        )}
        {!loading && decks.length === 0 && (
          <p className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
            {pillar === "vocab" ? "Chưa có bộ thẻ chung nào. Tạo bộ đầu tiên phía trên." : "Chưa có bộ thẻ nào."}
          </p>
        )}
        {decks
          .filter((d) =>
            pillar === "vocab"
              ? (!catFilter || filterCategory(d) === catFilter) && !isCatalogDeck(d)
              : view === "level" && !isCatalogDeck(d),
          )
          .map((deck) => {
          const busy = busyDeckId === deck._id;
          const published = deck.status === "PUBLISHED";
          return (
            <div
              key={deck._id}
              role="link"
              tabIndex={0}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a,button,input,select,textarea,label,[role=dialog]")) return;
                router.push(`/admin/decks/${deck._id}`);
              }}
              onKeyDown={(e) => {
                if (e.target === e.currentTarget && e.key === "Enter") router.push(`/admin/decks/${deck._id}`);
              }}
              className="cursor-pointer rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5 transition-colors hover:border-[var(--primary)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--foreground)]">
                    <Link href={`/admin/decks/${deck._id}`} className="hover:text-[var(--primary)] hover:underline">
                      {deck.title}
                    </Link>
                    <span
                      className={
                        "rounded-full px-2 py-0.5 text-xs font-medium " +
                        (published
                          ? "bg-[#f0fdf4] text-[#15803d]"
                          : "bg-[#fef9c3] text-[#a16207]")
                      }
                    >
                      {published ? "Công khai" : "Bản nháp"}
                    </span>
                    <CategoryChip category={deck.category} />
                    {deck.level && (
                      <LevelBadge level={deck.level} />
                    )}
                  </h3>
                  {deck.summary && (
                    <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                      {deck.summary}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {pillar === "vocab" ? (<Link
                    href={`/admin/import?deck=${deck._id}`}
                    title="Nhập file"
                    aria-label="Nhập file"
                    className="inline-flex size-9 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-60"
                  >
                    <Icon name="upload" />
                  </Link>) : pillar === "grammar" && !deck.systemKey ? (
                    <button
                      type="button"
                      onClick={() => void openGrammarPicker(deck)}
                      className="inline-flex h-9 items-center rounded-lg border border-[var(--border)] px-3 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
                    >
                      + Mẫu ngữ pháp
                    </button>
                  ) : null}
                  <a
                    href={`/api/flashcards/admin/decks/${deck._id}/export`}
                    download
                    className="inline-flex size-9 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-60"
                    title="Xuất CSV — tải toàn bộ thẻ của bộ này (nhập lại được)"
                    aria-label="Xuất CSV"
                  >
                    <Icon name="download" />
                  </a>
                  <button
                    type="button"
                    onClick={() => startEdit(deck)}
                    title="Sửa thông tin"
                    aria-label="Sửa thông tin"
                    className="inline-flex size-9 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
                  >
                    <Icon name="pencil" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void updateDeck(deck._id, {
                        status: published ? "DRAFT" : "PUBLISHED",
                      })
                    }
                    title={published ? "Bỏ công khai" : "Công khai"}
                    aria-label={published ? "Bỏ công khai" : "Công khai"}
                    className="inline-flex size-9 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-60"
                  >
                    <Icon name={published ? "eye-off" : "eye"} />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void remove(deck._id)}
                    title="Xoá"
                    aria-label="Xoá"
                    className="inline-flex size-9 items-center justify-center rounded-lg border border-[var(--destructive)] text-[var(--destructive)] hover:bg-[#fef2f2] disabled:opacity-60"
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              </div>

              <dl className="mt-3 flex flex-wrap gap-4 text-xs text-[var(--muted-foreground)]">
                <div>
                  <dt className="inline">Tổng thẻ: </dt>
                  <dd className="inline font-semibold text-[var(--foreground)]">{deck.cardCount}</dd>
                </div>
                {deck.createdAt && (
                  <div>
                    <dt className="inline">Tạo: </dt>
                    <dd className="inline">{new Date(deck.createdAt).toLocaleDateString("vi-VN")}</dd>
                  </div>
                )}
              </dl>

              {deck.examples && (
                <DeckProcessing
                  examples={deck.examples}
                  draft={!published}
                  deckId={deck._id}
                  onChanged={() => void reloadDecks("/api/flashcards/admin/decks", setDecks)}
                />
              )}
            </div>
          );
        })}
      </div>

      {(
        [
          ["Theo giáo trình", "book:"],
          ["Theo chủ đề", "theme:"],
        ] as const
      ).map(([title, prefix]) => {
        if (pillar !== "vocab" && (view === "level" || view !== (prefix === "book:" ? "book" : "theme"))) return null;
        const list = decks.filter(
          (d) => (prefix === "book:" ? isTextbook(d) : d.systemKey?.startsWith(prefix)) && (!catFilter || filterCategory(d) === catFilter),
        );
        // Vocabulary textbooks are courses (editable), not fixed groups.
        if (pillar === "vocab" && prefix === "book:") {
          return !catFilter || catFilter === title ? (
            <SharedCourses key={prefix} title={title} refreshKey={version} deckActions={deckActions} />
          ) : null;
        }
        if (list.length === 0) return null;
        const groups = (
          groupByCategory(list).map(([name, group]) => (
          <details key={name} className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)]">
            <summary className="cursor-pointer rounded-2xl px-5 py-4 text-base font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)]">
              {name}
              <span className="ml-2 text-xs font-normal text-[var(--muted-foreground)]">
                {group.length} bộ · {group.reduce((n, d) => n + d.cardCount, 0)} thẻ
              </span>
            </summary>
            <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {group.map((deck) => {
                const busy = busyDeckId === deck._id;
                const published = deck.status === "PUBLISHED";
                return (
                  <li key={deck._id} className="flex items-center gap-2 px-5 py-2.5">
                    <Link href={`/admin/decks/${deck._id}`} className="min-w-0 grow hover:text-[var(--primary)]">
                      <span className="flex items-center gap-1.5 text-sm font-medium text-[var(--foreground)]">
                        <span className="truncate" title={deck.title}>
                          {deck.title.replace(`${name} · `, "")}
                        </span>
                        {deck.level && <LevelBadge level={deck.level} />}
                        {!published && (
                          <span className="rounded-full bg-[#fef9c3] px-2 py-0.5 text-xs font-medium text-[#a16207]">
                            Bản nháp
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-[var(--muted-foreground)]">{deck.cardCount} thẻ</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => startEdit(deck)}
                      title="Sửa thông tin"
                      aria-label={`Sửa ${deck.title}`}
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
                    >
                      <Icon name="pencil" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void updateDeck(deck._id, { status: published ? "DRAFT" : "PUBLISHED" })}
                      title={published ? "Bỏ công khai" : "Công khai"}
                      aria-label={published ? "Bỏ công khai" : "Công khai"}
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-60"
                    >
                      <Icon name={published ? "eye-off" : "eye"} />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void remove(deck._id)}
                      title="Xoá"
                      aria-label="Xoá"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--destructive)] text-[var(--destructive)] hover:bg-[#fef2f2] disabled:opacity-60"
                    >
                      <Icon name="trash" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
          ))
        );
        return (
          <section key={prefix} className="mt-8">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">{title}</h2>
            <div className="mt-3 space-y-3">{groups}</div>
          </section>
        );
      })}

      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sửa bộ thẻ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(null);
          }}
        >
          <form
            onSubmit={saveEdit}
            className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5"
          >
            <h2 className="text-base font-semibold text-[var(--foreground)]">Sửa bộ thẻ</h2>
            <div className="mt-3 space-y-3">
              <label className="block text-sm">
                <span className="text-[var(--muted-foreground)]">Tên (bắt buộc)</span>
                <input
                  required
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className={`mt-1 ${inputClass}`}
                />
              </label>
              <label className="block text-sm">
                <span className="text-[var(--muted-foreground)]">Nhóm (tên giáo trình / chuyên ngành)</span>
                <input
                  value={editForm.category}
                  onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                  list="deck-category-list"
                  className={`mt-1 ${inputClass}`}
                />
              </label>
              <div className="block text-sm">
                <span className="text-[var(--muted-foreground)]">Cấp độ</span>
                <LevelSelect value={editForm.level} onChange={(lv) => setEditForm({ ...editForm, level: lv })} />
              </div>
              <label className="block text-sm">
                <span className="text-[var(--muted-foreground)]">Mô tả ngắn</span>
                <input
                  value={editForm.summary}
                  onChange={(e) => setEditForm({ ...editForm, summary: e.target.value })}
                  className={`mt-1 ${inputClass}`}
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
              >
                Huỷ
              </button>
              <button
                type="submit"
                disabled={busyDeckId === editing._id || editForm.title.trim() === ""}
                className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:opacity-60"
              >
                Lưu
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
