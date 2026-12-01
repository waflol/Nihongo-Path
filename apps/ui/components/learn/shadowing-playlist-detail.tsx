"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/learn/use-confirm";
import { PlaylistRow } from "@/components/learn/shadowing-playlist-row";
import { ShadowIcon } from "@/components/learn/shadowing-ui";
import { errorLines, type PlaylistDetail } from "@/components/learn/shadowing-types";

const field = "w-full rounded-xl border border-[var(--border)] bg-[var(--layer-hover)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]";
const pill = "rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:border-[var(--primary)]";

/** `/learn/shadowing/playlists/[id]`: the videos in order; the owner (or an admin) renames, reorders and removes. */
export function ShadowingPlaylistDetail({ id }: { id: string }) {
  const router = useRouter();
  const [data, setData] = useState<PlaylistDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ title: string; description: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const { confirm, dialog } = useConfirm();
  const url = `/api/shadowing/playlists/${id}`;

  const load = useCallback(async () => {
    const res = await fetch(url, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return setError(res?.status === 404 ? "Không tìm thấy playlist." : "Không tải được playlist.");
    setData((await res.json()) as PlaylistDetail);
  }, [url]);

  useEffect(() => {
    // The state is set once the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  /** A change; the API answers with the playlist as it now is. */
  const change = async (path: string, method: string, body?: object) => {
    setBusy(true);
    setError(null);
    const res = await fetch(`${url}${path}`, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) }).catch(() => null);
    if (res?.ok) setData((await res.json()) as PlaylistDetail);
    else setError(res ? (await errorLines(res, "Chưa lưu được"))[0] : "Mất kết nối");
    setBusy(false);
    return !!res?.ok;
  };

  const togglePublic = async () => {
    if (!data) return;
    const publish = data.visibility !== "public";
    const ok = await confirm(
      publish
        ? { title: "Hiện cho cộng đồng?", message: `Mọi người dùng sẽ thấy "${data.title}" trong mục “Chọn sẵn cho bạn”.`, confirmLabel: "Công khai", cancelLabel: "Thôi", tone: "primary" }
        : { title: "Ngừng công khai?", message: `Người khác sẽ không còn thấy "${data.title}". Playlist chuyển thành của riêng bạn.`, confirmLabel: "Ẩn khỏi cộng đồng", cancelLabel: "Giữ công khai", tone: "danger" },
    );
    if (ok) await change("", "PATCH", { public: publish });
  };

  const remove = async () => {
    const ok = await confirm({ title: "Xoá playlist?", message: `Xoá "${data?.title}". Các video vẫn còn trong kho.`, confirmLabel: "Xoá playlist", cancelLabel: "Giữ lại", tone: "danger" });
    if (!ok) return;
    const res = await fetch(url, { method: "DELETE" }).catch(() => null);
    if (res?.ok) router.push("/learn/shadowing/playlists");
    else setError("Chưa xoá được playlist.");
  };

  const done = data?.lessons.filter((l) => l.progress && (l.progress.completedCount || l.progress.lastSegmentIdx + 1) >= l.segmentCount).length ?? 0;
  // Carry on at the first video not finished.
  const start =
    data?.lessons.find((l) => !l.locked && !(l.progress && (l.progress.completedCount || l.progress.lastSegmentIdx + 1) >= l.segmentCount)) ??
    data?.lessons.find((l) => !l.locked);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      {dialog}
      <Link href="/learn/shadowing/playlists" className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">← Playlist</Link>
      {error && <p role="alert" className="mt-4 rounded-2xl border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-500">{error}</p>}
      {!data && !error && <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}
      {data && (
        <>
          <header className="mt-4 rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-5">
            {edit ? (
              <form
                className="space-y-3"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  void change("", "PATCH", edit).then((ok) => ok && setEdit(null));
                }}
              >
                <input autoFocus className={field} maxLength={100} aria-label="Tên playlist" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
                <input className={field} maxLength={500} aria-label="Mô tả" placeholder="Mô tả" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
                <div className="flex gap-2">
                  <button type="submit" disabled={busy || !edit.title.trim()} className="rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-40">Lưu</button>
                  <button type="button" className={pill} onClick={() => setEdit(null)}>Thôi</button>
                </div>
              </form>
            ) : (
              <>
                <p className="text-xs font-bold uppercase tracking-widest text-[var(--primary)]">{data.visibility === "public" ? "Playlist công khai" : "Playlist của bạn"}</p>
                <h1 className="mt-1 text-2xl font-bold text-[var(--foreground)]">{data.title}</h1>
                {data.description && <p className="mt-1 text-sm text-[var(--muted-foreground)]">{data.description}</p>}
                <p className="mt-2 text-xs text-[var(--muted-foreground)]">{data.count} video · đã học xong {done}</p>
                {data.visibility === "public" && data.count === 0 && <p className="mt-2 text-xs text-amber-500">Người khác chỉ thấy playlist này khi đã có video.</p>}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {start && (
                    <Link href={`/learn/shadowing/${start._id}?list=${data._id}`} className="inline-flex items-center gap-2 rounded-full bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--primary-foreground)] shadow">
                      <ShadowIcon name="play" className="size-4" />
                      {done > 0 ? "Học tiếp" : "Bắt đầu học"}
                    </Link>
                  )}
                  {data.canPublish && (
                    <button type="button" className={pill} disabled={busy} onClick={() => void togglePublic()}>
                      {data.visibility === "public" ? "Ẩn khỏi cộng đồng" : "Công khai cho cộng đồng"}
                    </button>
                  )}
                  {data.editable && (
                    <>
                      <button type="button" className={pill} onClick={() => setEdit({ title: data.title, description: data.description })}>Đổi tên</button>
                      <button type="button" className={`${pill} hover:!border-red-500 hover:text-red-500`} onClick={() => void remove()}>Xoá playlist</button>
                    </>
                  )}
                </div>
              </>
            )}
          </header>
          {data.lessons.length === 0 ? (
            <p className="mt-4 rounded-3xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
              Chưa có video. Mở một video trong <Link href="/learn/shadowing" className="text-[var(--primary)] hover:underline">kho</Link> rồi bấm nút “Playlist”.
            </p>
          ) : (
            <ol className="mt-4 space-y-2">
              {data.lessons.map((l, i) => (
                <PlaylistRow
                  key={l._id}
                  lesson={l}
                  index={i}
                  playlistId={data._id}
                  edit={
                    data.editable
                      ? {
                          busy,
                          first: i === 0,
                          last: i === data.lessons.length - 1,
                          onMove: (dir) => void change(`/lessons/${l._id}/move`, "POST", { dir }),
                          onRemove: () => void change(`/lessons/${l._id}`, "DELETE"),
                        }
                      : undefined
                  }
                />
              ))}
            </ol>
          )}
        </>
      )}
    </main>
  );
}
