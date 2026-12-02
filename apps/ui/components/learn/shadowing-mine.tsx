"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LessonFace } from "@/components/learn/shadowing-lesson-card";
import { LibraryTabs } from "@/components/learn/shadowing-library-tabs";
import { LessonMedia, type MediaLike } from "@/components/learn/shadowing-media";
import { errorLines, SHADOWING_LEVELS, SHADOWING_TOPICS } from "@/components/learn/shadowing-types";
import { youtubeIdOf } from "@/lib/youtube";
import { MY_TRANSCRIPT_STARTED_EVENT } from "@/components/transcript-tracker";

type MyLesson = {
  _id: string;
  title: string;
  level: string;
  topic: string;
  youtubeId: string;
  segmentCount: number;
  durationMs: number;
  state: "processing" | "ready" | "failed";
  error?: string;
};
type Mine = { lessons: MyLesson[]; quota: { used: number; limit: number | null; maxSeconds: number } };

const field = "w-full rounded-xl border border-[var(--border)] bg-[var(--layer-hover)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]";
/** While a transcript is being written, ask again this often. */
const POLL_MS = 5000;

/** `/learn/shadowing/mine`: my videos, private to me, transcribed by AI or from pasted subtitles. */
export function ShadowingMine() {
  const [data, setData] = useState<Mine | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/shadowing/mine", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return setError("Không tải được video của bạn.");
    setData((await res.json()) as Mine);
    setError(null);
  }, []);

  useEffect(() => {
    // The state is set once the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const working = data?.lessons.some((l) => l.state === "processing") ?? false;
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [working, refresh]);

  const remove = async (id: string) => {
    const res = await fetch(`/api/shadowing/mine/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) setError(res ? (await errorLines(res, "Xoá thất bại"))[0] : "Mất kết nối");
    else await refresh();
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <Link href="/learn" className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">← Khu học tập</Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--foreground)]">Video của tôi</h1>
        <LibraryTabs current="mine" />
      </div>
      <p className="mt-2 max-w-2xl text-sm text-[var(--muted-foreground)]">Video bạn thêm chỉ mình bạn thấy. Chỉ thêm video bạn được phép dùng để học.</p>

      {data && <AddVideo quota={data.quota} onAdded={refresh} />}
      {error && <p role="alert" className="mt-4 rounded-2xl border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-500">{error}</p>}
      {!data && !error && <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1900px]:grid-cols-5">
        {data?.lessons.map((l) => <MyCard key={l._id} lesson={l} onRemove={() => void remove(l._id)} />)}
      </div>
      {data && data.lessons.length === 0 && <p className="py-8 text-center text-sm text-[var(--muted-foreground)]">Bạn chưa thêm video nào.</p>}
    </main>
  );
}

function MyCard({ lesson, onRemove }: { lesson: MyLesson; onRemove: () => void }) {
  const [asking, setAsking] = useState(false);
  const face = (
    <>
      <LessonFace youtubeId={lesson.youtubeId} kind="youtube" level={lesson.level} topic={lesson.topic} segmentCount={lesson.segmentCount} durationMs={lesson.durationMs} />
      <span className="mt-2 line-clamp-2 block font-semibold leading-snug text-[var(--foreground)]">{lesson.title}</span>
    </>
  );
  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-3">
      {lesson.state === "ready" ? (
        <Link href={`/learn/shadowing/${lesson._id}`} className="group block">{face}</Link>
      ) : (
        <div className="opacity-70">{face}</div>
      )}
      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
        {lesson.state === "processing" && <span role="status" className="animate-pulse font-medium text-amber-500">AI đang chép lời… (1–2 phút)</span>}
        {lesson.state === "failed" && <span className="text-red-500">{lesson.error ?? "Chép lời thất bại"} — chưa trừ lượt.</span>}
        {lesson.state === "ready" && <span className="text-[var(--muted-foreground)]">{lesson.segmentCount} câu</span>}
        {lesson.state !== "processing" &&
          (asking ? (
            <span className="ml-auto flex gap-2">
              <button type="button" className="font-semibold text-red-500" onClick={onRemove}>Xoá thật</button>
              <button type="button" className="text-[var(--muted-foreground)]" onClick={() => setAsking(false)}>Thôi</button>
            </span>
          ) : (
            <button type="button" className="ml-auto text-[var(--muted-foreground)] hover:text-red-500" onClick={() => setAsking(true)}>Xoá</button>
          ))}
      </div>
    </article>
  );
}

function AddVideo({ quota, onAdded }: { quota: Mine["quota"]; onAdded: () => Promise<void> }) {
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState("");
  const [topic, setTopic] = useState("");
  const [paste, setPaste] = useState(false);
  const [transcript, setTranscript] = useState("");
  /** Length of the video in the preview player, by video id. */
  const [length, setLength] = useState<{ id: string; seconds: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const mediaRef = useRef<MediaLike | null>(null);
  const id = youtubeIdOf(link);
  const seconds = length?.id === id ? length.seconds : 0;
  const tooLong = seconds > quota.maxSeconds;
  const noQuota = quota.limit !== null && quota.used >= quota.limit;

  const submit = async () => {
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/shadowing/mine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        youtubeId: id,
        title: title.trim(),
        ...(level ? { level } : {}),
        ...(topic ? { topic } : {}),
        ...(paste ? { transcript } : { durationSec: seconds }),
      }),
    }).catch(() => null);
    if (res?.ok) {
      setLink("");
      setTitle("");
      setTranscript("");
      window.dispatchEvent(new Event(MY_TRANSCRIPT_STARTED_EVENT));
      await onAdded();
    } else {
      setMessage(res ? (await errorLines(res, "Chưa thêm được video"))[0] : "Mất kết nối");
    }
    setBusy(false);
  };

  return (
    <section className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[var(--foreground)]">Thêm video YouTube</h2>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${noQuota ? "bg-amber-500/15 text-amber-500" : "bg-emerald-500/15 text-emerald-500"}`}>
          {quota.limit === null ? "AI chép lời: không giới hạn" : `AI chép lời tháng này: ${Math.min(quota.used, quota.limit)}/${quota.limit} · video ≤ ${quota.maxSeconds / 60} phút`}
        </span>
      </div>
      <input
        className={`${field} mt-3`}
        placeholder="Dán link YouTube…"
        aria-label="Link YouTube"
        value={link}
        onChange={(e) => {
          setLink(e.target.value);
          setMessage(null);
        }}
      />
      {link && !id && <p className="mt-2 text-xs text-red-500">Không đọc được mã video từ link này.</p>}
      {id && (
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <LessonMedia
            key={id}
            source={{ kind: "youtube", youtubeId: id }}
            mediaRef={mediaRef}
            onLoadedMetadata={(m) => {
              if (Number.isFinite(m.duration)) setLength({ id, seconds: Math.ceil(m.duration) });
            }}
          />
          <div className="space-y-3">
            <input className={field} maxLength={200} placeholder="Tên video" aria-label="Tên video" value={title} onChange={(e) => setTitle(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <select className={field} aria-label="Cấp độ" value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="">Cấp độ: {paste ? "N4" : "AI tự chọn"}</option>
                {SHADOWING_LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
              <select className={field} aria-label="Chủ đề" value={topic} onChange={(e) => setTopic(e.target.value)}>
                <option value="">Chủ đề: {paste ? "Khác" : "AI tự chọn"}</option>
                {SHADOWING_TOPICS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
              <input type="checkbox" checked={paste} onChange={(e) => setPaste(e.target.checked)} />
              Tôi tự dán phụ đề (không tốn lượt AI)
            </label>
            {paste && (
              <textarea className={`${field} font-mono text-xs`} rows={5} aria-label="Phụ đề" placeholder={"Bản chép lời YouTube, SRT hoặc VTT\n0:00\n皆さん、こんにちは。"} value={transcript} onChange={(e) => setTranscript(e.target.value)} />
            )}
            {!paste && tooLong && <p className="text-xs text-red-500">Video dài hơn {quota.maxSeconds / 60} phút nên AI không chép được.</p>}
            {!paste && noQuota && <p className="text-xs text-amber-500">Bạn đã dùng hết lượt AI của tháng này.</p>}
            <button
              type="button"
              disabled={busy || !title.trim() || (paste ? !transcript.trim() : !seconds || tooLong || noQuota)}
              onClick={() => void submit()}
              className="w-full rounded-full bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-40"
            >
              {busy ? "Đang thêm…" : paste ? "Thêm video" : seconds ? "✨ Tạo transcript bằng AI" : "Đang đọc thời lượng video…"}
            </button>
            {message && <p role="alert" className="text-xs text-red-500">{message}</p>}
          </div>
        </div>
      )}
    </section>
  );
}
