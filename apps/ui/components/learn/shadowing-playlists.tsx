"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LibraryTabs } from "@/components/learn/shadowing-library-tabs";
import { PlaylistCard } from "@/components/learn/shadowing-playlist-card";
import { CardSkeletons } from "@/components/learn/shadowing-ui";
import { errorLines, type Playlist } from "@/components/learn/shadowing-types";

type Data = { mine: Playlist[]; public: Playlist[]; canPublish: boolean };

const field = "w-full rounded-xl border border-[var(--border)] bg-[var(--layer-hover)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]";

/** `/learn/shadowing/playlists`: the public playlists and my own, and a form to start one. */
export function ShadowingPlaylists() {
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/shadowing/playlists", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return setError("Không tải được playlist.");
    setData((await res.json()) as Data);
  }, []);

  useEffect(() => {
    // The state is set once the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const create = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/shadowing/playlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), description: description.trim(), ...(shared ? { public: true } : {}) }),
    }).catch(() => null);
    if (res?.ok) {
      const made = (await res.json()) as Playlist;
      // The page keeps its state for the way back: leave it with an empty, closed form.
      setTitle("");
      setDescription("");
      setCreating(false);
      setBusy(false);
      router.push(`/learn/shadowing/playlists/${made._id}`);
      return;
    }
    setError(res ? (await errorLines(res, "Chưa tạo được playlist"))[0] : "Mất kết nối");
    setBusy(false);
  };

  const grid = (list: Playlist[]) => (
    <div className="mt-3 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((p) => (
        <PlaylistCard key={p._id} playlist={p} />
      ))}
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <Link href="/learn" className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">← Khu học tập</Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--foreground)]">Playlist</h1>
        <LibraryTabs current="playlists" />
      </div>
      <p className="mt-2 max-w-2xl text-sm text-[var(--muted-foreground)]">Gom video thành danh sách để học lần lượt. Playlist của bạn chỉ mình bạn thấy.{data?.canPublish ? " Là quản trị viên, bạn có thể tạo playlist cho cộng đồng." : ""}</p>
      {error && <p role="alert" className="mt-4 rounded-2xl border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-500">{error}</p>}
      {!data && !error && <div className="mt-8"><CardSkeletons /></div>}

      {data && (
        <>
            {creating && (
              <form
                className="mt-6 space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-4"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  if (title.trim()) void create();
                }}
              >
                <input autoFocus className={field} maxLength={100} placeholder="Tên playlist" aria-label="Tên playlist" value={title} onChange={(e) => setTitle(e.target.value)} />
                <input className={field} maxLength={500} placeholder="Mô tả (không bắt buộc)" aria-label="Mô tả" value={description} onChange={(e) => setDescription(e.target.value)} />
                {data.canPublish && (
                  <label className="flex items-center gap-2 text-sm text-[var(--muted-foreground)]">
                    <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
                    Hiện cho cộng đồng xem (quản trị viên)
                  </label>
                )}
                <button type="submit" disabled={busy || !title.trim()} className="rounded-full bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-40">
                  {busy ? "Đang tạo…" : "Tạo"}
                </button>
              </form>
            )}
          {(data.public.length > 0 || data.canPublish) && (
            <section className="mt-8">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[var(--foreground)]">Chọn sẵn cho bạn</h2>
                {data.canPublish && (
                  <button
                    type="button"
                    onClick={() => {
                      setShared(true);
                      setCreating(true);
                    }}
                    className="rounded-full border border-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary)]"
                  >
                    + Playlist cộng đồng
                  </button>
                )}
              </div>
              {data.public.length > 0 ? (
                grid(data.public)
              ) : (
                <p className="mt-3 rounded-3xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted-foreground)]">Chưa có playlist cộng đồng.</p>
              )}
            </section>
          )}
          <section className="mt-10">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[var(--foreground)]">Của bạn</h2>
              <button type="button" aria-expanded={creating} onClick={() => {
                  setShared(false);
                  setCreating((v) => !v);
                }} className="rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)]">
                {creating ? "Đóng" : "+ Tạo playlist"}
              </button>
            </div>
            {data.mine.length > 0 ? (
              grid(data.mine)
            ) : (
              <p className="mt-3 rounded-3xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
                Chưa có playlist. Tạo ở đây, hoặc mở một video rồi bấm nút “Playlist”.
              </p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
