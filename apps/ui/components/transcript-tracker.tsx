"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useConfirm } from "@/components/learn/use-confirm";
import { MiniPopup, useMinimizedPopups } from "@/components/progress-popup";
import { CARD_ACTION, TRANSCRIPT_BADGE, TRANSCRIPT_GLYPH, TranscriptJobCard } from "@/components/transcript-job-card";
import {
  dismissTranscript,
  noTranscriptJobs,
  stopTranscript,
  subscribeTranscripts,
  transcriptJobs,
  type TranscriptJob,
} from "@/lib/transcript-jobs";

/** Fired by "Video của tôi" right after it adds a video, so the tracker starts asking at once. */
export const MY_TRANSCRIPT_STARTED_EVENT = "my-transcript-started";
const POLL_MS = 4000;

type Mine = {
  _id: string;
  title: string;
  state: "processing" | "ready" | "failed";
  segmentCount: number;
  error?: string;
  progress?: { done: number; total: number };
  createdAt?: string;
};

/**
 * Floating progress of AI transcripts, mounted once in the root layout: the
 * admin editor's runs (kept in the browser) and a learner's own videos (a
 * server job, asked about until it ends).
 */
export function TranscriptTracker() {
  const jobs = useSyncExternalStore(subscribeTranscripts, transcriptJobs, noTranscriptJobs);
  const [mine, setMine] = useState<Mine[]>([]);
  const { isMinimized, setMinimized } = useMinimizedPopups();
  const { confirm, dialog } = useConfirm();
  /** Videos seen being written since the page loaded: only their results get a card. */
  const watching = useRef(new Set<string>());
  const pollRef = useRef<() => Promise<void>>(async () => {});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const poll = useCallback(async () => {
    const res = await fetch("/api/shadowing/mine", { cache: "no-store" }).catch(() => null);
    if (res && !res.ok) return; // signed out
    const data = res ? ((await res.json().catch(() => null)) as { lessons?: Mine[] } | null) : null;
    if (data?.lessons) {
      for (const l of data.lessons) {
        if (l.state === "processing") watching.current.add(l._id);
        else if (watching.current.has(l._id) && typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification(l.state === "ready" ? "Đã tạo xong transcript" : "Tạo transcript thất bại", { body: l.title, tag: l._id });
        }
      }
      // A finished video stays on screen until its card is closed.
      const watched = new Set(watching.current);
      setMine((now) => data.lessons!.filter((l) => watched.has(l._id) || now.some((n) => n._id === l._id)));
      for (const l of data.lessons) if (l.state !== "processing") watching.current.delete(l._id);
      if (!data.lessons.some((l) => l.state === "processing")) return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void pollRef.current(), res ? POLL_MS : POLL_MS * 3);
  }, []);

  useEffect(() => {
    pollRef.current = poll;
    timer.current = setTimeout(() => void poll(), 0);
    const onStart = () => {
      if (timer.current) clearTimeout(timer.current);
      void pollRef.current();
    };
    window.addEventListener(MY_TRANSCRIPT_STARTED_EVENT, onStart);
    return () => {
      window.removeEventListener(MY_TRANSCRIPT_STARTED_EVENT, onStart);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [poll]);

  const stop = async (job: TranscriptJob) => {
    const ok = await confirm({
      title: "Dừng tạo transcript?",
      message: `Dừng chép lời "${job.title}". ${job.segments.length ? `${job.segments.length} câu đã chép vẫn được giữ lại.` : "Chưa có câu nào được chép."}`,
      confirmLabel: "Dừng chép",
      cancelLabel: "Tiếp tục chép",
      tone: "danger",
    });
    if (ok) stopTranscript(job.youtubeId);
  };

  if (!jobs.length && !mine.length) return null;

  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      <div className="pointer-events-auto contents">{dialog}</div>
      {jobs.map((job) => {
        const key = `transcript:${job.youtubeId}`;
        const pct = job.status === "done" ? 100 : Math.round((job.done / Math.max(1, job.total)) * 100);
        if (isMinimized(key)) {
          return (
            <MiniPopup
              key={key}
              title="Tạo transcript bằng AI"
              glyph={TRANSCRIPT_GLYPH[job.status]}
              badge={TRANSCRIPT_BADGE[job.status]}
              value={job.status === "running" ? `${pct}%` : job.status === "done" ? "Hoàn tất" : job.status === "stopped" ? "Đã dừng" : "Lỗi"}
              pct={job.status === "running" ? pct : undefined}
              onExpand={() => setMinimized(key, false)}
            />
          );
        }
        const count = job.segments.length;
        const next = job.applied ? "Đã đưa vào bảng câu — soát lại rồi bấm Lưu." : "Mở lại bài (hoặc dán lại link video) để nhận kết quả.";
        const message =
          job.status === "running"
            ? `Đã chép ${count} câu. Bạn có thể sang trang khác, đừng tải lại trang.`
            : job.status === "error"
              ? `${job.error}${count ? ` — giữ được ${count} câu. ${next}` : ""}`
              : count
                ? `${job.status === "done" ? "Chép xong" : "Đã dừng, giữ"} ${count} câu. ${next}`
                : "Không có câu nào được chép.";
        return (
          <TranscriptJobCard
            key={key}
            status={job.status}
            name={job.title}
            done={job.done}
            total={job.total}
            startedAt={job.startedAt}
            message={message}
            log={job.log}
            onMinimize={() => setMinimized(key, true)}
            onClose={() => dismissTranscript(job.youtubeId)}
            actions={
              <>
                {job.status === "running" && (
                  <button type="button" className={CARD_ACTION.stop} onClick={() => void stop(job)}>✕ Dừng</button>
                )}
                <Link href="/admin/shadowing" className={CARD_ACTION.open}>Mở trang soạn bài</Link>
              </>
            }
          />
        );
      })}
      {mine.map((l) => {
        const key = `my-transcript:${l._id}`;
        const status = l.state === "processing" ? "running" : l.state === "ready" ? "done" : "error";
        const done = l.progress?.done ?? 0;
        const total = l.progress?.total ?? 1;
        if (isMinimized(key)) {
          return (
            <MiniPopup
              key={key}
              title="Tạo transcript bằng AI"
              glyph={TRANSCRIPT_GLYPH[status]}
              badge={TRANSCRIPT_BADGE[status]}
              value={status === "running" ? `${Math.round((done / total) * 100)}%` : status === "done" ? "Hoàn tất" : "Lỗi"}
              pct={status === "running" ? Math.round((done / total) * 100) : undefined}
              onExpand={() => setMinimized(key, false)}
            />
          );
        }
        return (
          <TranscriptJobCard
            key={key}
            status={status}
            name={l.title}
            done={done}
            total={total}
            startedAt={l.createdAt ? Date.parse(l.createdAt) : undefined}
            message={
              status === "running"
                ? "Bạn có thể sang trang khác hoặc đóng trang, AI vẫn chép tiếp."
                : status === "done"
                  ? `Chép xong ${l.segmentCount} câu.`
                  : `${l.error ?? "Chép lời thất bại"} — chưa trừ lượt.`
            }
            onMinimize={() => setMinimized(key, true)}
            onClose={() => setMine((now) => now.filter((x) => x._id !== l._id))}
            actions={
              status === "done" ? (
                <Link href={`/learn/shadowing/${l._id}`} className={CARD_ACTION.open}>Học video này →</Link>
              ) : (
                <Link href="/learn/shadowing/mine" className={CARD_ACTION.open}>Video của tôi</Link>
              )
            }
          />
        );
      })}
    </div>
  );
}
