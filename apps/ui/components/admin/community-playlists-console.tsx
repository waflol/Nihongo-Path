"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ShadowingAdminTabs } from "@/components/admin/shadowing-admin-tabs";
import { useConfirm } from "@/components/learn/use-confirm";
import { PlaylistRow } from "@/components/learn/shadowing-playlist-row";
import { errorLines, type LearnerLesson, type Playlist, type PlaylistDetail } from "@/components/learn/shadowing-types";

const field = "w-full rounded-lg border border-[var(--border)] bg-[var(--background-1)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]";
const button = "rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-40";
const primary = "rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)] disabled:opacity-40";
const fold = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, "");

/** Admin `/admin/shadowing/playlists`: the playlists shown on the community page — create, fill, order, take down. */
export function CommunityPlaylistsConsole() {
  const [lists, setLists] = useState<Playlist[] | null>(null);
  const [library, setLibrary] = useState<LearnerLesson[]>([]);
  const [open, setOpen] = useState<PlaylistDetail | null>(null);
  const [name, setName] = useState("");
  const [form, setForm] = useState({ title: "", description: "" });
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { confirm, dialog } = useConfirm();

  const load = useCallback(async () => {
    const res = await fetch("/api/shadowing/playlists", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return setError("Không tải được playlist.");
    setLists(((await res.json()) as { public: Playlist[] }).public);
  }, []);

  useEffect(() => {
    // The state is set once the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    fetch("/api/shadowing/lessons", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((all: LearnerLesson[]) => setLibrary(Array.isArray(all) ? all : []))
      .catch(() => undefined);
  }, [load]);

  /** One request; `null` when it failed (the reason is shown). */
  const send = async <T,>(url: string, method: string, body?: object): Promise<T | null> => {
    setBusy(true);
    setError(null);
    const res = await fetch(url, { method, cache: "no-store", ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) }).catch(() => null);
    setBusy(false);
    if (res?.ok) return (await res.json()) as T;
    setError(res ? (await errorLines(res, "Chưa lưu được"))[0] : "Mất kết nối");
    return null;
  };

  const show = (detail: PlaylistDetail) => {
    setOpen(detail);
    setForm({ title: detail.title, description: detail.description });
  };
  const select = async (id: string) => {
    const detail = await send<PlaylistDetail>(`/api/shadowing/playlists/${id}`, "GET");
    if (detail) show(detail);
  };
  const apply = async (path: string, method: string, body?: object) => {
    if (!open) return;
    const detail = await send<PlaylistDetail>(`/api/shadowing/playlists/${open._id}${path}`, method, body);
    if (detail) {
      show(detail);
      await load();
    }
  };
  const add = async (lessonId: string) => {
    if (!open) return;
    if (await send(`/api/shadowing/playlists/${open._id}/lessons/${lessonId}`, "POST")) {
      await select(open._id);
      await load();
    }
  };
  const create = async () => {
    const made = await send<Playlist>("/api/shadowing/playlists", "POST", { title: name.trim(), public: true });
    if (!made) return;
    setName("");
    await load();
    await select(made._id);
  };
  const remove = async () => {
    if (!open) return;
    const ok = await confirm({ title: "Xoá playlist cộng đồng?", message: `Người học sẽ không còn thấy "${open.title}". Các video vẫn giữ nguyên.`, confirmLabel: "Xoá playlist", cancelLabel: "Giữ lại", tone: "danger" });
    if (ok && (await send(`/api/shadowing/playlists/${open._id}`, "DELETE"))) {
      setOpen(null);
      await load();
    }
  };

  const inside = new Set(open?.lessons.map((l) => l._id));
  const query = fold(search);
  const candidates = library.filter((l) => !inside.has(l._id) && (!query || fold(l.title).includes(query))).slice(0, 30);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      {dialog}
      <ShadowingAdminTabs current="playlists" />
      <h1 className="text-2xl font-bold text-[var(--foreground)]">Playlist cộng đồng</h1>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">
        Playlist có video sẽ hiện ở trang <Link href="/community" className="text-[var(--primary)] hover:underline">Cộng đồng</Link>. Chỉ video đã xuất bản ở tab Bài học mới thêm được.
      </p>
      {error && <p role="alert" className="mt-3 rounded-xl border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-500">{error}</p>}

      <div className="mt-4 grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
        <section className="rounded-2xl border border-[var(--border)] p-3">
          <form
            className="flex gap-2"
            onSubmit={(ev) => {
              ev.preventDefault();
              if (name.trim()) void create();
            }}
          >
            <input className={field} maxLength={100} placeholder="Tên playlist mới" aria-label="Tên playlist mới" value={name} onChange={(e) => setName(e.target.value)} />
            <button type="submit" className={primary} disabled={busy || !name.trim()}>Tạo</button>
          </form>
          <ul className="mt-3 space-y-1">
            {lists === null && <li className="p-2 text-sm text-[var(--muted-foreground)]">Đang tải…</li>}
            {lists?.length === 0 && <li className="p-2 text-sm text-[var(--muted-foreground)]">Chưa có playlist nào.</li>}
            {lists?.map((p) => (
              <li key={p._id}>
                <button
                  type="button"
                  aria-current={open?._id === p._id}
                  onClick={() => void select(p._id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${open?._id === p._id ? "bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-[var(--primary)]" : "text-[var(--foreground)] hover:bg-[var(--layer-hover)]"}`}
                >
                  <span className="min-w-0 truncate font-medium">{p.title}</span>
                  <span className={`shrink-0 text-[11px] ${p.count ? "text-[var(--muted-foreground)]" : "text-amber-500"}`}>{p.count ? `${p.count} video` : "trống"}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {!open ? (
          <p className="rounded-2xl border border-dashed border-[var(--border)] p-10 text-center text-sm text-[var(--muted-foreground)]">Chọn một playlist bên trái, hoặc tạo mới.</p>
        ) : (
          <div className="space-y-4">
            <section className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
              <input className={field} maxLength={100} aria-label="Tên playlist" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <input className={field} maxLength={500} aria-label="Mô tả" placeholder="Mô tả hiện cho người học" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={primary} disabled={busy || !form.title.trim() || (form.title === open.title && form.description === open.description)} onClick={() => void apply("", "PATCH", form)}>Lưu</button>
                <Link href={`/learn/shadowing/playlists/${open._id}`} className={button}>Xem như người học</Link>
                <button type="button" className={`${button} ml-auto !text-red-500`} disabled={busy} onClick={() => void remove()}>Xoá playlist</button>
              </div>
            </section>
            <section>
              <h2 className="text-sm font-semibold text-[var(--foreground)]">Video trong playlist ({open.lessons.length})</h2>
              {open.lessons.length === 0 && <p className="mt-2 text-sm text-amber-500">Playlist trống nên người học chưa thấy.</p>}
              <ol className="mt-2 space-y-2">
                {open.lessons.map((l, i) => (
                  <PlaylistRow
                    key={l._id}
                    lesson={l}
                    index={i}
                    playlistId={open._id}
                    edit={{
                      busy,
                      first: i === 0,
                      last: i === open.lessons.length - 1,
                      onMove: (dir) => void apply(`/lessons/${l._id}/move`, "POST", { dir }),
                      onRemove: () => void apply(`/lessons/${l._id}`, "DELETE"),
                    }}
                  />
                ))}
              </ol>
            </section>
            <section className="rounded-2xl border border-[var(--border)] p-4">
              <h2 className="text-sm font-semibold text-[var(--foreground)]">Thêm video đã xuất bản</h2>
              <input type="search" className={`${field} mt-2`} placeholder="Tìm theo tên…" aria-label="Tìm video" value={search} onChange={(e) => setSearch(e.target.value)} />
              <ul className="mt-2 max-h-80 divide-y divide-[var(--border)] overflow-y-auto">
                {candidates.map((l) => (
                  <li key={l._id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-[var(--foreground)]">{l.title}</span>
                      <span className="text-[11px] text-[var(--muted-foreground)]">{l.level} · {l.segmentCount} câu</span>
                    </span>
                    <button type="button" className={button} disabled={busy} onClick={() => void add(l._id)}>+ Thêm</button>
                  </li>
                ))}
                {candidates.length === 0 && <li className="py-3 text-sm text-[var(--muted-foreground)]">Không còn video phù hợp.</li>}
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
