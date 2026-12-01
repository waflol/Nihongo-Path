import { errorLines, formatClock, type ShadowingSegment } from "@/components/learn/shadowing-types";

/*
 * The admin's "Tạo transcript bằng AI" runs: the browser asks for one 5-minute
 * window after another. The state lives here, outside any page, so a run keeps
 * going (and its progress popup stays) while the admin moves around the app.
 * A full page reload loses it.
 */

export const TRANSCRIPT_WINDOW = 300;

export type TranscriptLogLine = { at: number; level: "info" | "error"; msg: string };
export type TranscriptJob = {
  youtubeId: string;
  title: string;
  status: "running" | "done" | "stopped" | "error";
  /** Windows finished / in all. */
  done: number;
  total: number;
  seconds: number;
  segments: ShadowingSegment[];
  level?: string;
  topic?: string;
  error?: string;
  startedAt: number;
  /** The editor has taken the sentences into its table. */
  applied: boolean;
  log: TranscriptLogLine[];
};

const NONE: TranscriptJob[] = [];
let jobs: TranscriptJob[] = NONE;
const listeners = new Set<() => void>();
const aborts = new Map<string, AbortController>();

export const subscribeTranscripts = (onChange: () => void) => {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
};
export const transcriptJobs = () => jobs;
export const noTranscriptJobs = () => NONE;

const warnOnLeave = (ev: BeforeUnloadEvent) => ev.preventDefault();

function publish(next: TranscriptJob[]) {
  jobs = next;
  if (next.some((j) => j.status === "running")) window.addEventListener("beforeunload", warnOnLeave);
  else window.removeEventListener("beforeunload", warnOnLeave);
  listeners.forEach((l) => l());
}

const find = (youtubeId: string) => jobs.find((j) => j.youtubeId === youtubeId);
const update = (youtubeId: string, patch: Partial<TranscriptJob>) => publish(jobs.map((j) => (j.youtubeId === youtubeId ? { ...j, ...patch } : j)));
const log = (youtubeId: string, msg: string, level: TranscriptLogLine["level"] = "info") => {
  const job = find(youtubeId);
  if (job) update(youtubeId, { log: [...job.log, { at: Date.now(), level, msg }] });
};
const range = (from: number, to: number) => `${formatClock(from * 1000)}–${formatClock(to * 1000)}`;

/** Start a run (nothing happens when this video is already being transcribed). */
export function startTranscript(youtubeId: string, title: string, seconds: number): void {
  if (find(youtubeId)?.status === "running") return;
  const job: TranscriptJob = {
    youtubeId,
    title,
    status: "running",
    done: 0,
    total: Math.ceil(seconds / TRANSCRIPT_WINDOW),
    seconds,
    segments: [],
    startedAt: Date.now(),
    applied: false,
    log: [],
  };
  publish([...jobs.filter((j) => j.youtubeId !== youtubeId), job]);
  void run(youtubeId, seconds);
}

async function run(youtubeId: string, seconds: number): Promise<void> {
  const abort = new AbortController();
  aborts.set(youtubeId, abort);
  const mine = () => aborts.get(youtubeId) === abort && !abort.signal.aborted;
  for (let at = 0; at < seconds; at += TRANSCRIPT_WINDOW) {
    const end = Math.min(seconds, at + TRANSCRIPT_WINDOW);
    log(youtubeId, `Đang chép đoạn ${range(at, end)}…`);
    const res = await fetch("/api/admin/shadowing/transcribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ youtubeId, startSec: at, endSec: end }),
      signal: abort.signal,
    }).catch(() => null);
    if (!mine()) return;
    const part = res?.ok ? ((await res.json().catch(() => null)) as { segments: ShadowingSegment[]; level?: string; topic?: string } | null) : null;
    if (!mine()) return;
    if (!part) {
      const message = res && !res.ok ? (await errorLines(res, "AI chưa chép lời được"))[0] : "AI chưa chép lời được (mất kết nối)";
      log(youtubeId, `Đoạn ${range(at, end)}: ${message}`, "error");
      update(youtubeId, { status: "error", error: message });
      return;
    }
    const job = find(youtubeId)!;
    update(youtubeId, {
      done: job.done + 1,
      segments: [...job.segments, ...part.segments],
      level: job.level ?? part.level,
      topic: job.topic ?? part.topic,
    });
    log(youtubeId, `Xong đoạn ${range(at, end)}: ${part.segments.length} câu.`);
  }
  update(youtubeId, { status: "done" });
}

/** Stop after what is already written; the sentences so far are kept. */
export function stopTranscript(youtubeId: string): void {
  if (find(youtubeId)?.status !== "running") return;
  aborts.get(youtubeId)?.abort();
  log(youtubeId, "Đã dừng theo yêu cầu.");
  update(youtubeId, { status: "stopped" });
}

export const markTranscriptApplied = (youtubeId: string) => update(youtubeId, { applied: true });

export function dismissTranscript(youtubeId: string): void {
  aborts.get(youtubeId)?.abort();
  publish(jobs.filter((j) => j.youtubeId !== youtubeId));
}
