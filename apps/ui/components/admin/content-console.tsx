"use client";

import { useConfirm } from "@/components/learn/use-confirm";
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { IconButton } from "@/components/admin/icon-button";
import { GrammarCategoriesPanel } from "@/components/admin/grammar-categories-panel";
import { SharedCourses } from "@/components/admin/shared-courses";
import { SharedDecksConsole } from "@/components/admin/shared-decks-console";
import { GrammarGroupsPanel } from "@/components/admin/grammar-groups-panel";
import { GrammarEditor } from "@/components/admin/grammar-editor";
import { GrammarDetail, type GrammarDetailData } from "@/components/learn/grammar-detail";
import { JaMarkup } from "@/components/learn/furigana";

/**
 * Admin content console (P2-UI-04). One tab per content type (textbooks,
 * grammar); each tab has a create/edit form, a list
 * (Preline-style table), and a delete.
 *
 * All calls go through the `/api/admin/content/...` gateway (never the API
 * directly) so the access token stays server-side (P2-UI-05). A 403 from the
 * API (non-admin caller) surfaces as an error banner (T-P2-04).
 */

export type ContentKind = "textbooks" | "grammar" | "categories" | "groups" | "decks";

interface Item {
  _id: string;
  createdAt: string;
  // shape varies by kind — we only read the fields the UI shows.
  [key: string]: unknown;
}

const PAGE_SIZE = 25;
const LEVELS = ["N5", "N4", "N3", "N2", "N1"];

/** `"N5, N3"` or the older range `"N5–N4"` → the levels it covers, easiest first. */
function parseLevels(value: string | undefined): string[] {
  const found: string[] = (value ?? "").match(/N[1-5]/g) ?? [];
  if (found.length === 2 && /[–-]/.test(value ?? "")) {
    const [a, b] = found.map((l) => LEVELS.indexOf(l)).sort((x, y) => x - y);
    return LEVELS.slice(a, b + 1);
  }
  return LEVELS.filter((l) => found.includes(l));
}

const KINDS: { key: ContentKind; label: string; fields: string[] }[] = [
  { key: "textbooks", label: "Giáo trình", fields: ["title", "level", "status"] },
  { key: "categories", label: "Chủ đề & Bối cảnh", fields: [] },
  { key: "groups", label: "Nhóm ngữ pháp", fields: [] },
  { key: "decks", label: "Bộ thẻ ngữ pháp", fields: [] },
  { key: "grammar", label: "Ngữ pháp", fields: ["label", "meaning", "level", "status"] },
];

const inputClass =
  "block w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary-focus)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-focus)]";

const FURIGANA_KEY = "np.admin.showFurigana";
const furiganaListeners = new Set<() => void>();
// Kept in memory too, so the switch still works when storage is blocked.
let furiganaMemory = true;

function readFurigana(): boolean {
  try {
    const v = localStorage.getItem(FURIGANA_KEY);
    return v === null ? furiganaMemory : v !== "0";
  } catch {
    return furiganaMemory;
  }
}

function writeFurigana(on: boolean) {
  furiganaMemory = on;
  try {
    localStorage.setItem(FURIGANA_KEY, on ? "1" : "0");
  } catch {
    /* storage blocked — the choice lasts for this visit only */
  }
  furiganaListeners.forEach((f) => f());
}

function subscribeFurigana(listener: () => void) {
  furiganaListeners.add(listener);
  return () => void furiganaListeners.delete(listener);
}

export function AdminContentConsole({ initialKind = "textbooks" }: { initialKind?: ContentKind }) {
  const showFurigana = useSyncExternalStore(subscribeFurigana, readFurigana, () => true);
  const { confirm, dialog } = useConfirm();
  const [kind, setKind] = useState<ContentKind>(initialKind);
  const [items, setItems] = useState<Item[]>([]);
  // A load has completed for this kind. "Loading" is DERIVED
  // (`loadedFor !== kind`), not a state flag toggled in the effect.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  // List browsing: paging + filters (search/level only apply to grammar).
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  // The "Tạo …" popup; editing a row opens the same popup via `form.__id`.
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // Bumped after create/delete to re-run the fetch effect.
  const [version, setVersion] = useState(0);

  const spec = KINDS.find((k) => k.key === kind)!;
  const isGrammar = kind === "grammar";
  const listQuery = new URLSearchParams({ limit: String(PAGE_SIZE), page: String(page) });
  if (statusFilter) listQuery.set("status", statusFilter);
  if (isGrammar && level) listQuery.set("level", level);
  if (isGrammar && search) listQuery.set("search", search);
  const listKey = `${kind}?${listQuery.toString()}`;
  const loading = loadedFor !== listKey;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Debounce the search box so we don't query on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch((prev) => {
        const next = searchInput.trim();
        if (next !== prev) setPage(1);
        return next;
      });
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (kind === "categories" || kind === "groups" || kind === "decks") return;
    let cancelled = false;

    (async () => {
      const res = await fetch(
        `/api/admin/content/${listKey}`,
        { cache: "no-store" },
      ).catch(() => null);
      if (cancelled) return;
      if (!res) {
        setError("Không kết nối được API");
        return;
      }
      if (res.status === 403) {
        setError("Bạn không có quyền quản trị nội dung (403)");
        return;
      }
      if (res.status === 401) {
        setError("Cần đăng nhập để quản trị (401)");
        return;
      }
      const data = (await res.json().catch(() => null)) as
        | { items?: Item[]; total?: number }
        | null;
      if (cancelled) return;
      setItems(data?.items ?? []);
      setTotal(data?.total ?? data?.items?.length ?? 0);
      setLoadedFor(listKey);
      setError(null);
    })();

    return () => {
      cancelled = true;
    };
  }, [listKey, version]);

  /** Refetch the list (after create/delete). */
  function refetch() {
    setVersion((v) => v + 1);
  }

  function selectTab(k: ContentKind) {
    // Event handler — synchronous setState is fine here; just don't show the
    // previous tab's rows while the new one loads.
    setKind(k);
    setPage(1);
    setSearchInput("");
    setSearch("");
    setLevel("");
    setStatusFilter("");
    setItems([]);
    setForm({});
    setCreating(false);
    setError(null);
  }

  function closeForm() {
    setForm({});
    setCreating(false);
  }

  const editingId = form.__id ?? null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const isUpdate = editingId !== null;
    if (isUpdate && !(await confirm({ title: "Lưu thay đổi?", message: "Nội dung sẽ được cập nhật.", confirmLabel: "Lưu", tone: "primary" }))) return;
    setSaving(true);
    setError(null);

    const res = await fetch(
      isUpdate ? `/api/admin/content/${kind}/${editingId}` : `/api/admin/content/${kind}`,
      {
        method: isUpdate ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleanForm(form, spec)),
      },
    ).catch(() => null);
    setSaving(false);

    if (!res) {
      setError("Không kết nối được API");
      return;
    }
    if (res.status === 403) {
      setError("Không có quyền (403)");
      return;
    }
    if (res.ok) {
      closeForm();
      refetch();
    } else {
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      setError(data?.message ? `Lỗi: ${data.message}` : `Thất bại (${res.status})`);
    }
  }

  async function remove(id: string) {
    if (!(await confirm({ title: "Xoá mục này?", message: "Không thể hoàn tác.", confirmLabel: "Xoá" }))) return;
    setDeletingId(id);
    setError(null);
    const res = await fetch(`/api/admin/content/${kind}/${id}`, {
      method: "DELETE",
    }).catch(() => null);
    setDeletingId(null);
    if (res?.ok) {
      refetch();
    } else if (res && res.status === 403) {
      setError("Không có quyền (403)");
    } else {
      setError("Xoá thất bại");
    }
  }

  const [togglingId, setTogglingId] = useState<string | null>(null);
  // Grammar review panel: the row being read in full.
  const [reviewing, setReviewing] = useState<Item | null>(null);
  const [reviewDoc, setReviewDoc] = useState<GrammarDetailData | null>(null);
  const [reviewError, setReviewError] = useState(false);

  useEffect(() => {
    if (!reviewing) return;
    let alive = true;
    void fetch(`/api/admin/content/grammar/${reviewing._id}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<GrammarDetailData>) : Promise.reject(new Error())))
      .then((d) => alive && setReviewDoc(d))
      .catch(() => alive && setReviewError(true));
    return () => {
      alive = false;
    };
  }, [reviewing]);

  useEffect(() => {
    if (!reviewing) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeReview();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reviewing]);

  function openReview(item: Item) {
    setReviewDoc(null);
    setReviewError(false);
    setReviewing(item);
  }
  function closeReview() {
    setReviewing(null);
    setReviewDoc(null);
  }

  /** Flip a grammar point DRAFT ⇄ PUBLISHED straight from the list. */
  async function toggleStatus(item: Item) {
    const next = item.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setTogglingId(item._id);
    setError(null);
    const res = await fetch(`/api/admin/content/grammar/${item._id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    }).catch(() => null);
    setTogglingId(null);
    if (!res?.ok) {
      setError(res?.status === 403 ? "Không có quyền (403)" : "Đổi trạng thái thất bại");
      return;
    }
    setReviewing((r) => (r && r._id === item._id ? { ...r, status: next } : r));
    if (statusFilter) refetch();
    else setItems((all) => all.map((i) => (i._id === item._id ? { ...i, status: next } : i)));
  }

  function startEdit(item: Item) {
    setForm({
      ...pickEditable(item, spec),
      __id: item._id,
    });
    // The grammar editor replaces the form above the list; bring it into view.
    if (kind === "grammar") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      {dialog}
      {reviewing && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          onClick={closeReview}
          role="dialog"
          aria-modal="true"
          aria-label="Duyệt ngữ pháp"
        >
          <div
            className="flex h-full w-full max-w-3xl flex-col bg-[var(--background)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3">
              <span
                className={
                  "rounded-full px-2 py-0.5 text-xs font-medium " +
                  (reviewing.status === "PUBLISHED"
                    ? "bg-[#dcfce7] text-[#166534]"
                    : "bg-[var(--layer-hover)] text-[var(--muted-foreground)]")
                }
              >
                {String(reviewing.status)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={togglingId === reviewing._id}
                  onClick={() => toggleStatus(reviewing)}
                  className="rounded-lg bg-[var(--primary)] px-4 py-1.5 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:opacity-60"
                >
                  {reviewing.status === "PUBLISHED" ? "Gỡ về DRAFT" : "Duyệt → PUBLISHED"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const it = reviewing;
                    closeReview();
                    startEdit(it);
                  }}
                  className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
                >
                  Sửa
                </button>
                <button
                  type="button"
                  onClick={closeReview}
                  aria-label="Đóng"
                  className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-5">
              {reviewDoc ? (
                <GrammarDetail item={reviewDoc} />
              ) : (
                <p className="text-sm text-[var(--muted-foreground)]">
                  {reviewError ? "Không tải được nội dung." : "Đang tải…"}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Nội dung học
        </h1>
        <div className="flex items-center gap-4">
        <Link
          href="/learn"
          className="text-sm font-medium text-[var(--primary)] hover:text-[var(--primary-hover)]"
        >
          ← Về khu học
        </Link>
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

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-1 rounded-xl bg-[var(--background-1)] p-1">
        {KINDS.filter((k) => k.key !== "grammar").map((k) => (
          <button
            key={k.key}
            type="button"
            onClick={() => selectTab(k.key)}
            className={
              "rounded-lg px-4 py-2 text-sm font-medium transition-colors " +
              (kind === k.key
                ? "bg-[var(--layer)] text-[var(--foreground)] shadow"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]")
            }
          >
            {k.label}
          </button>
        ))}
      </div>

      {kind === "categories" ? (
        <GrammarCategoriesPanel />
      ) : kind === "groups" ? (
        <GrammarGroupsPanel />
      ) : kind === "decks" ? (
        <>
          <SharedCourses pillar="grammar" embedded />
          <SharedDecksConsole pillar="grammar" embedded />
        </>
      ) : (
      <>
      {/* Grammar points carry much more than the generic fields: use the full editor. */}
      {kind === "grammar" && editingId ? (
        <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5">
          <GrammarEditor
            key={editingId}
            id={editingId}
            onClose={() => setForm({})}
            onSaved={() => {
              setForm({});
              refetch();
            }}
          />
        </div>
      ) : kind === "grammar" || !(creating || editingId) ? null : (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        onClick={closeForm}
        role="dialog"
        aria-modal="true"
        aria-label={editingId ? "Sửa bản ghi" : "Tạo mới"}
      >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5 shadow-2xl"
      >
        <h2 className="text-sm font-semibold text-[var(--foreground)]">
          {editingId ? "Sửa bản ghi" : "Tạo mới"}
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {spec.fields
            .filter((f) => f !== "status" && !(isGrammar && f === "level"))
            .map((field) => field === "level" ? (
              <div key={field} className="block text-sm sm:col-span-2">
                <span className="text-[var(--muted-foreground)]">{humanize(field)}</span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {LEVELS.map((l) => {
                    const on = parseLevels(form.level).includes(l);
                    return (
                      <button
                        key={l}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          setForm((f) => {
                            const cur = parseLevels(f.level);
                            const next = LEVELS.filter((x) => (x === l ? !on : cur.includes(x)));
                            return { ...f, level: next.join(", ") };
                          })
                        }
                        className={`rounded-full px-4 py-1.5 text-sm font-semibold ${on ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"}`}
                      >
                        {l}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <label key={field} className="block text-sm">
                <span className="text-[var(--muted-foreground)] capitalize">
                  {humanize(field)}
                </span>
                <input
                  value={form[field] ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, [field]: e.target.value }))
                  }
                  className={`mt-1 ${inputClass}`}
                  placeholder={placeholderFor(kind, field)}
                />
              </label>
            ))}
          <label className="block text-sm">
            <span className="text-[var(--muted-foreground)]">Trạng thái</span>
            <select
              value={form.status ?? "DRAFT"}
              onChange={(e) =>
                setForm((f) => ({ ...f, status: e.target.value }))
              }
              className={`mt-1 ${inputClass}`}
            >
              <option value="DRAFT">DRAFT (nháp)</option>
              <option value="PUBLISHED">PUBLISHED (công khai)</option>
            </select>
          </label>
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:opacity-60"
          >
            {saving
              ? "Đang lưu…"
              : editingId
                ? "Lưu thay đổi"
                : "Tạo mới"}
          </button>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
            >
              Huỷ
            </button>
        </div>
      </form>
      </div>
      )}

      {/* Browse toolbar: search / level / status filters + result count */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {isGrammar && (
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo nhãn, nghĩa, mẫu câu…"
            aria-label="Tìm ngữ pháp"
            className={`min-w-[14rem] flex-1 ${inputClass}`}
          />
        )}
        {isGrammar && (
          <select
            value={level}
            onChange={(e) => { setLevel(e.target.value); setPage(1); }}
            aria-label="Lọc theo cấp độ"
            style={{ width: "auto" }}
            className={inputClass}
          >
            <option value="">Mọi cấp độ</option>
            {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        )}
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          aria-label="Lọc theo trạng thái"
          style={{ width: "auto" }}
            className={inputClass}
        >
          <option value="">Mọi trạng thái</option>
          <option value="DRAFT">DRAFT</option>
          <option value="PUBLISHED">PUBLISHED</option>
        </select>
        <span className="ml-auto text-xs text-[var(--muted-foreground)]">
          {loading ? "Đang tải…" : `${total} mục`}
        </span>
        {isGrammar && (
          <Link
            href="/admin/content/grammar/new"
            className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:opacity-90"
          >
            + Tạo ngữ pháp
          </Link>
        )}
        {kind === "textbooks" && (
          <button
            type="button"
            onClick={() => {
              setForm({});
              setCreating(true);
            }}
            className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:opacity-90"
          >
            + Tạo mới
          </button>
        )}
      </div>

      {kind === "grammar" && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            aria-pressed={showFurigana}
            onClick={() => writeFurigana(!showFurigana)}
            className={
              "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors " +
              (showFurigana
                ? "border-[var(--primary)] text-[var(--primary)]"
                : "border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]")
            }
          >
            Furigana: {showFurigana ? "Bật" : "Tắt"}
          </button>
        </div>
      )}

      {/* List */}
      <div className="mt-3 overflow-hidden rounded-2xl border border-[var(--border)]">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--background-1)] text-left text-[var(--muted-foreground)]">
              <tr>
                {spec.fields.map((f) => (
                  <th key={f} className="px-4 py-3 font-medium capitalize">
                    {humanize(f)}
                  </th>
                ))}
                <th className="px-4 py-3 text-right font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--table-line)]">
              {loading && items.length === 0 && (
                <tr>
                  <td
                    colSpan={spec.fields.length + 1}
                    className="px-4 py-6 text-center text-[var(--muted-foreground)]"
                  >
                    Đang tải…
                  </td>
                </tr>
              )}
              {!loading && items.length === 0 && (
                <tr>
                  <td
                    colSpan={spec.fields.length + 1}
                    className="px-4 py-8 text-center text-[var(--muted-foreground)]"
                  >
                    {search || level || statusFilter
                      ? "Không có kết quả khớp bộ lọc."
                      : `Chưa có ${spec.label.toLowerCase()} nào. Tạo bản đầu tiên phía trên.`}
                  </td>
                </tr>
              )}
              {items.map((item) => (
                <tr key={item._id} className="hover:bg-[var(--layer-hover)]">
                  {spec.fields.map((f) => (
                    <td key={f} className="px-4 py-3 text-[var(--foreground)]">
                      {f === "label" && isGrammar ? (
                        <button
                          type="button"
                          onClick={() => openReview(item)}
                          title="Xem toàn bộ nội dung"
                          className="text-left hover:text-[var(--primary)]"
                        >
                          {cellValue(f, item, showFurigana)}
                        </button>
                      ) : f === "status" && isGrammar ? (
                        <span
                          className={
                            "rounded-full px-2 py-0.5 text-xs font-medium " +
                            (item.status === "PUBLISHED"
                              ? "bg-[#dcfce7] text-[#166534]"
                              : "bg-[var(--layer-hover)] text-[var(--muted-foreground)]")
                          }
                        >
                          {String(item.status)}
                        </span>
                      ) : (
                        cellValue(f, item, showFurigana)
                      )}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      {isGrammar && (
                        <IconButton
                          label={item.status === "PUBLISHED" ? "Gỡ (về DRAFT)" : "Duyệt (PUBLISHED)"}
                          disabled={togglingId === item._id}
                          onClick={() => toggleStatus(item)}
                          tone={item.status === "PUBLISHED" ? "muted" : "primary"}
                        >
                          {item.status === "PUBLISHED" ? (
                            <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A10 10 0 0112 5c5 0 8.5 4 10 7a17 17 0 01-3.2 4M6.1 6.1A17 17 0 002 12c1.5 3 5 7 10 7a10 10 0 004-.8" />
                          ) : (
                            <path d="M5 12.5l4.5 4.5L19 7.5" />
                          )}
                        </IconButton>
                      )}
                      <IconButton label="Sửa" onClick={() => startEdit(item)}>
                        <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                      </IconButton>
                      {deletingId === item._id ? (
                        <span className="text-xs text-[var(--muted-foreground)]">…</span>
                      ) : (
                        <IconButton label="Xoá" tone="danger" onClick={() => remove(item._id)}>
                          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                        </IconButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-50"
          >
            ← Trước
          </button>
          <span className="text-[var(--muted-foreground)]">
            Trang {page} / {pageCount}
          </span>
          <button
            type="button"
            disabled={page >= pageCount || loading}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-50"
          >
            Sau →
          </button>
        </div>
      )}

      </>
      )}
    </div>
  );
}

// ── helpers ──────────────────────────────────────────────────────────

function humanize(field: string): string {
  const map: Record<string, string> = {
    title: "Tên",
    level: "Cấp độ",
    status: "Trạng thái",
    term: "Từ",
    meaning: "Nghĩa",
    label: "Nhãn",
    textbook: "Giáo trình",
  };
  return map[field] ?? field;
}

function placeholderFor(kind: ContentKind, field: string): string {
  const map: Record<ContentKind, Record<string, string>> = {
    textbooks: { title: "Tên giáo trình", level: "N5" },
    grammar: { label: "は / が", meaning: "nhấn đề tài" },
    categories: {},
    groups: {},
    decks: {},
  };
  return map[kind][field] ?? "";
}

/** Units reference a textbook by ObjectId via `textbookId` in the DTO; the
 *  table shows the raw `textbook` reference from the document. */
function pickEditable(
  item: Item,
  spec: { fields: string[] },
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of spec.fields) {
    if (f === "status") continue;
    const v = item[f];
    // The form edits the unit's textbook reference as `textbookId`.
    if (typeof v === "string") out[f === "textbook" ? "textbookId" : f] = v;
  }
  return out;
}

function cleanForm(
  form: Record<string, string>,
  spec: { fields: string[] },
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of spec.fields) {
    if (f === "status") continue;
    // The form edits the unit's textbook reference as `textbookId` — that is
    // the key the backend `UnitDto` accepts.
    const key = f === "textbook" ? "textbookId" : f;
    const v = form[key];
    if (typeof v === "string" && v.length > 0) out[key] = v;
  }
  out.status = form.status ?? "DRAFT";
  return out;
}

function cellValue(
  field: string,
  item: Item,
  showFurigana: boolean,
): ReactNode {
  const v = item[field];
  if (v == null) return "—";
  // Japanese text may carry readings as `漢字[かんじ]`.
  if (field === "label" || field === "term" || field === "meaning") {
    return <JaMarkup text={String(v)} showReading={showFurigana} markClass="" />;
  }
  return String(v);
}
