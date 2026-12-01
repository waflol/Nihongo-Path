"use client";

import { useEffect, useRef, useState } from "react";
import { ShadowIcon } from "@/components/learn/shadowing-ui";
import { errorLines, type Playlist } from "@/components/learn/shadowing-types";

/** The "+ Playlist" button of a lesson: tick the playlists it belongs to, or start a new one with it. */
export function AddToPlaylist({ lessonId }: { lessonId: string }) {
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<Playlist[] | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const load = async () => {
    const res = await fetch(`/api/shadowing/playlists?lessonId=${lessonId}`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return setError("Không tải được playlist.");
    const data = (await res.json()) as { mine: Playlist[]; public: Playlist[] };
    // Admins may also fill the public ones.
    setLists([...data.mine, ...data.public.filter((p) => p.editable)]);
  };

  useEffect(() => {
    if (!open) return;
    const outside = (ev: PointerEvent) => !box.current?.contains(ev.target as Node) && setOpen(false);
    const esc = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      // Esc closes the menu only (the video also listens for it).
      ev.stopImmediatePropagation();
      setOpen(false);
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", esc, true);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", esc, true);
    };
  }, [open]);

  const send = async (url: string, method: string, body?: object) => {
    setBusy(true);
    setError(null);
    const res = await fetch(url, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) }).catch(() => null);
    if (res?.ok) await load();
    else setError(res ? (await errorLines(res, "Chưa lưu được"))[0] : "Mất kết nối");
    setBusy(false);
    return !!res?.ok;
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void load();
        }}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background-1)] px-3.5 py-2 text-sm font-medium text-[var(--foreground)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
      >
        <ShadowIcon name="list" className="size-4" />
        Playlist
      </button>
      {open && (
        <div role="dialog" aria-label="Lưu vào playlist" className="absolute right-0 top-full z-40 mt-2 w-72 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-3 text-left shadow-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">Lưu vào playlist</p>
          <ul className="mt-2 max-h-56 space-y-0.5 overflow-y-auto">
            {lists === null && !error && <li className="py-2 text-sm text-[var(--muted-foreground)]">Đang tải…</li>}
            {lists?.length === 0 && <li className="py-2 text-sm text-[var(--muted-foreground)]">Bạn chưa có playlist nào.</li>}
            {lists?.map((p) => (
              <li key={p._id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-[var(--foreground)] hover:bg-[var(--layer-hover)]">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--primary)]"
                    checked={!!p.has}
                    disabled={busy}
                    onChange={() => void send(`/api/shadowing/playlists/${p._id}/lessons/${lessonId}`, p.has ? "DELETE" : "POST")}
                  />
                  <span className="min-w-0 flex-1 truncate">{p.title}</span>
                  <span className="text-[11px] text-[var(--muted-foreground)]">{p.visibility === "public" ? "Công khai" : `${p.count}`}</span>
                </label>
              </li>
            ))}
          </ul>
          <form
            className="mt-2 flex gap-2 border-t border-[var(--border)] pt-3"
            onSubmit={(ev) => {
              ev.preventDefault();
              if (title.trim()) void send("/api/shadowing/playlists", "POST", { title: title.trim(), lessonId }).then((ok) => ok && setTitle(""));
            }}
          >
            <input
              value={title}
              maxLength={100}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tên playlist mới"
              aria-label="Tên playlist mới"
              className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-transparent px-3 py-1.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
            />
            <button type="submit" disabled={busy || !title.trim()} className="rounded-full bg-[var(--primary)] px-3.5 py-1.5 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-40">
              Tạo
            </button>
          </form>
          {error && <p role="alert" className="mt-2 text-xs text-red-500">{error}</p>}
        </div>
      )}
    </div>
  );
}
