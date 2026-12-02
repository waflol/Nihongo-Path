"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { SentenceFurigana } from "@/components/learn/furigana";
import { formatClock, type LearnerLesson, type ShadowingEvaluation, type ShadowingSegment } from "@/components/learn/shadowing-types";
import { speakJapaneseOnce } from "@/lib/japanese-speech";
import { ShadowingHeader } from "@/components/learn/shadowing-header";
import { isTimedSource, LessonMedia, type MediaLike } from "@/components/learn/shadowing-media";
import { toRomaji } from "@/lib/romaji";
import { PRACTICE_STEPS, SentenceNavigator } from "@/components/learn/shadowing-coach";
import { ShadowingPitchChart } from "@/components/learn/shadowing-pitch-chart";
import { ShadowingScorePanel } from "@/components/learn/shadowing-score-panel";
import { ShadowIcon } from "@/components/learn/shadowing-ui";

/**
 * Practice mode of a shadowing lesson (NP-704, plan-shadowing §4.4): one turn
 * = 1–5 sentences in a row. Replay · Record · Next, hide the text / show the
 * reading / the translation, the 5-step coach, keyboard shortcuts, and
 * "x / N sentences practised" kept on the server.
 *
 * Recording stays on this device: MediaRecorder → a blob URL played next to
 * the sample. **No audio is ever sent** — the only request is the practice
 * turn `{fromIdx, toIdx}` (T-P7-15). Without a microphone (refused, no HTTPS,
 * unsupported) everything else still works.
 */

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];
const TURN_SIZES = [1, 2, 3, 4, 5];
const MAX_RECORD_MS = 30_000;
const EARLY_MS = 40;
const TTS_GAP_MS = 400;
const PREFS_KEY = "shadowing-practice-prefs";
const KANJI = /[㐀-鿿々]/;

type PracticeSubMode = "shadowing" | "repeating";
type Prefs = {
  speed: number;
  turn: number;
  hideText: boolean;
  reading: boolean;
  translation: boolean;
  practiceMode: PracticeSubMode;
  autoEvaluate: boolean;
};
const DEFAULT_PREFS: Prefs = {
  speed: 1,
  turn: 1,
  hideText: false,
  reading: false,
  translation: true,
  practiceMode: "shadowing",
  autoEvaluate: true,
};

function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<Prefs>;
    const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
    return {
      speed: SPEEDS.includes(raw.speed ?? -1) ? raw.speed! : DEFAULT_PREFS.speed,
      turn: TURN_SIZES.includes(raw.turn ?? -1) ? raw.turn! : DEFAULT_PREFS.turn,
      hideText: bool(raw.hideText, DEFAULT_PREFS.hideText),
      reading: bool(raw.reading, DEFAULT_PREFS.reading),
      translation: bool(raw.translation, DEFAULT_PREFS.translation),
      practiceMode: raw.practiceMode === "repeating" ? "repeating" : "shadowing",
      autoEvaluate: bool(raw.autoEvaluate, DEFAULT_PREFS.autoEvaluate),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

const SHORTCUTS: [string, string][] = [
  ["Enter", "Ghi âm / dừng ghi"],
  ["Space", "Phát / tạm dừng câu mẫu"],
  ["Alt + R", "Phát lại từ đầu lượt"],
  ["Shift + ← / →", "Lượt trước / lượt sau"],
  ["?", "Hiện / ẩn bảng phím tắt"],
  ["Esc", "Đóng bảng phím tắt"],
];

/** A container the browser can record into; Safari only does `audio/mp4`. */
function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((m) => MediaRecorder.isTypeSupported(m));
}

type Take = { url: string; ms: number; from: number; blob: Blob; mimeType: string };
type RecState = "idle" | "asking" | "recording";
type PracticePhase = "idle" | "listening" | "shadowing" | "tail" | "recording";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === "string" ? reader.result : "";
      const comma = res.indexOf(",");
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Không đọc được file ghi âm"));
    reader.readAsDataURL(blob);
  });
}

/** After a mouse / touch click, give focus back to the page so Space / Enter reach the shortcuts. */
export function dropFocus(ev: { pointerType: string }) {
  if (ev.pointerType === "mouse" || ev.pointerType === "touch") {
    const el = document.activeElement;
    if (el instanceof HTMLButtonElement) setTimeout(() => el.blur(), 0);
  }
}

const chip = (on: boolean) =>
  `rounded-full px-3 py-1 text-xs font-medium transition ${
    on ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm" : "text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]"
  }`;
const group = "flex flex-wrap items-center gap-0.5 rounded-full border border-[var(--border)] p-0.5";
const side =
  "flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--background-1)] px-5 py-3 text-sm font-semibold text-[var(--foreground)] transition hover:border-[var(--primary)] disabled:opacity-40 sm:flex-none";

export function ShadowingPracticeMode({
  lesson,
  saveProgress = true,
  backHref = "/learn/shadowing",
  tabs,
}: {
  lesson: LearnerLesson & { segments: ShadowingSegment[] };
  saveProgress?: boolean;
  backHref?: string;
  tabs?: ReactNode;
}) {
  const segs = lesson.segments;
  const last = segs.length - 1;
  const timed = isTimedSource(lesson.source);

  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [practiced, setPracticed] = useState<Set<number>>(() => new Set((lesson.progress?.segments ?? []).map((s) => s.idx)));
  // Start at the first sentence not practised yet.
  const [start, setStart] = useState(() => {
    const done = new Set((lesson.progress?.segments ?? []).map((s) => s.idx));
    const first = segs.findIndex((_, i) => !done.has(i));
    return first < 0 ? 0 : first;
  });
  const [playing, setPlaying] = useState(false);
  const [rec, setRec] = useState<RecState>("idle");
  const [phase, setPhase] = useState<PracticePhase>("idle");
  const [recMs, setRecMs] = useState(0);
  const [take, setTake] = useState<Take | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [showKeys, setShowKeys] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [evaluation, setEvaluation] = useState<ShadowingEvaluation | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [selectedWordIdx, setSelectedWordIdx] = useState<number | null>(null);

  const from = Math.min(start, last);
  const to = Math.min(from + prefs.turn - 1, last);

  const audioRef = useRef<MediaLike | null>(null);
  const takeRef = useRef<HTMLAudioElement>(null);
  const stopAtMs = useRef<number | null>(null);
  const thenTake = useRef(false);
  const played = useRef(false);
  const ttsToken = useRef(0);
  const ttsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const recTimers = useRef<{ tick?: ReturnType<typeof setInterval>; cap?: ReturnType<typeof setTimeout>; tail?: ReturnType<typeof setTimeout> }>({});
  const shadowingActive = useRef(false);
  const recordAfterSample = useRef(false);
  const autoEvalRef = useRef(prefs.autoEvaluate);
  useEffect(() => {
    autoEvalRef.current = prefs.autoEvaluate;
  }, [prefs.autoEvaluate]);
  const speedRef = useRef(prefs.speed);
  useEffect(() => {
    speedRef.current = prefs.speed;
  }, [prefs.speed]);

  useEffect(() => {
    // localStorage is only readable after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPrefs(loadPrefs());
  }, []);
  const updatePrefs = (patch: Partial<Prefs>) =>
    setPrefs((p) => {
      const next = { ...p, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });

  // ----------------------------------------------------------- the sample

  const stopTts = useCallback(() => {
    ttsToken.current++;
    if (ttsTimer.current) clearTimeout(ttsTimer.current);
    ttsTimer.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const stopSample = useCallback(() => {
    stopAtMs.current = null;
    thenTake.current = false;
    if (timed) audioRef.current?.pause();
    else stopTts();
    setPlaying(false);
  }, [timed, stopTts]);

  const startRecRef = useRef<((opts?: { simultaneous?: boolean; maxMs?: number }) => Promise<void>) | null>(null);

  /** The sample finished on its own: handle shadowing tail, repeating auto-record, or A/B compare. */
  const sampleEnded = useCallback(() => {
    setPlaying(false);
    if (shadowingActive.current) {
      setPhase("tail");
      recTimers.current.tail = setTimeout(() => {
        if (recorder.current?.state === "recording") recorder.current.stop();
      }, 1000);
      return;
    }
    if (recordAfterSample.current) {
      recordAfterSample.current = false;
      const turnMs = Math.max(0, (segs[to]?.endMs ?? 0) - (segs[from]?.startMs ?? 0));
      const maxMs = turnMs > 0 ? Math.min(MAX_RECORD_MS, Math.max(4000, Math.round(turnMs * 1.35))) : MAX_RECORD_MS;
      void startRecRef.current?.({ simultaneous: false, maxMs });
      return;
    }
    if (thenTake.current) {
      thenTake.current = false;
      void takeRef.current?.play().catch(() => undefined);
    }
  }, [segs, from, to]);

  /** Play the whole turn: from the first sentence's start to the last one's end. */
  const playTurn = useCallback(
    (compare = false) => {
      takeRef.current?.pause();
      played.current = true;
      thenTake.current = compare;
      if (timed) {
        const audio = audioRef.current;
        if (!audio) return;
        stopAtMs.current = segs[to]?.endMs ?? null;
        audio.currentTime = (segs[from]?.startMs ?? 0) / 1000;
        audio.playbackRate = speedRef.current;
        void audio.play().catch(() => setPlaying(false));
        return;
      }
      stopTts();
      const token = ttsToken.current;
      const say = (i: number) => {
        if (token !== ttsToken.current) return;
        const ok = speakJapaneseOnce(segs[i].text, 0.9 * speedRef.current, (done) => {
          if (token !== ttsToken.current) return;
          if (!done) return setPlaying(false);
          if (i < to) ttsTimer.current = setTimeout(() => say(i + 1), TTS_GAP_MS);
          else sampleEnded();
        });
        if (!ok) setPlaying(false);
      };
      setPlaying(true);
      say(from);
    },
    [timed, segs, from, to, stopTts, sampleEnded],
  );

  const togglePlay = useCallback(() => {
    if (playing) stopSample();
    else playTurn();
  }, [playing, stopSample, playTurn]);

  // Stop the sample at the end of the turn (one animation frame ≈ 16 ms of precision).
  useEffect(() => {
    if (!timed || !playing) return;
    let raf = 0;
    const tick = () => {
      const audio = audioRef.current;
      const stop = stopAtMs.current;
      if (audio && stop !== null && !audio.paused && !audio.seeking && audio.currentTime * 1000 >= stop - EARLY_MS) {
        audio.pause();
        stopAtMs.current = null;
        sampleEnded();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [timed, playing, sampleEnded]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = prefs.speed;
  }, [prefs.speed]);

  // ------------------------------------------------------------- progress

  const markPracticed = useCallback(
    (a: number, b: number) => {
      setPracticed((prev) => {
        const next = new Set(prev);
        for (let i = a; i <= b; i++) next.add(i);
        return next;
      });
      if (!saveProgress) return;
      void fetch(`/api/shadowing/lessons/${lesson._id}/practice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromIdx: a, toIdx: b }),
        keepalive: true,
      }).catch(() => undefined);
    },
    [saveProgress, lesson._id],
  );

  // ------------------------------------------------------------ recording

  const clearRecTimers = () => {
    if (recTimers.current.tick) clearInterval(recTimers.current.tick);
    if (recTimers.current.cap) clearTimeout(recTimers.current.cap);
    if (recTimers.current.tail) clearTimeout(recTimers.current.tail);
    recTimers.current = {};
  };

  const stopRecording = useCallback(() => {
    shadowingActive.current = false;
    recordAfterSample.current = false;
    if (recTimers.current.tail) {
      clearTimeout(recTimers.current.tail);
      recTimers.current.tail = undefined;
    }
    if (recorder.current?.state === "recording") recorder.current.stop();
    setPhase("idle");
  }, []);

  const evaluateTake = useCallback(async (target?: Take) => {
    const t = target ?? take;
    if (!t || t.from !== from || lesson._id === "cards" || evaluating) return;
    setEvaluating(true);
    setEvalError(null);
    try {
      const audioBase64 = await blobToBase64(t.blob);
      const res = await fetch(`/api/shadowing/lessons/${lesson._id}/practice/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromIdx: from, toIdx: to, audioBase64, mimeType: t.mimeType }),
      });
      const data = (await res.json().catch(() => null)) as (ShadowingEvaluation & { message?: string; error?: string }) | null;
      if (!res.ok || !data || typeof data.overallScore !== "number") {
        throw new Error(data?.message || data?.error || "Chưa chấm điểm được, thử lại sau");
      }
      setEvaluation(data);
      const firstIssue = data.words.findIndex((w) => w.status !== "ok");
      setSelectedWordIdx(firstIssue >= 0 ? firstIssue : 0);
    } catch (err) {
      setEvalError((err as Error).message || "Chưa chấm điểm được, thử lại sau");
    } finally {
      setEvaluating(false);
    }
  }, [take, from, to, lesson._id, evaluating]);

  const evalRef = useRef(evaluateTake);
  useEffect(() => {
    evalRef.current = evaluateTake;
  }, [evaluateTake]);

  const startRecording = useCallback(async (opts?: { simultaneous?: boolean; maxMs?: number }) => {
    if (!opts?.simultaneous) stopSample();
    setMicError(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMicError("Ghi âm cần trang mở qua HTTPS. Bạn vẫn nghe và nói theo được bình thường.");
      setPhase("idle");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setMicError("Trình duyệt này chưa hỗ trợ ghi âm. Bạn vẫn nghe và nói theo được bình thường.");
      setPhase("idle");
      return;
    }
    setRec("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (err) {
      setRec("idle");
      setPhase("idle");
      shadowingActive.current = false;
      const name = err instanceof DOMException ? err.name : "";
      setMicError(
        name === "NotAllowedError" || name === "SecurityError"
          ? "Bạn chưa cho trang dùng micro. Muốn ghi âm, bấm biểu tượng ổ khoá cạnh địa chỉ trang → cho phép Micro, rồi thử lại. Các nút nghe vẫn dùng được."
          : name === "NotFoundError"
            ? "Không tìm thấy micro trên máy. Các nút nghe vẫn dùng được."
            : "Không mở được micro. Các nút nghe vẫn dùng được.",
      );
      return;
    }
    const mime = pickMime();
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    const turnFrom = from;
    const turnTo = to;
    const startedAt = Date.now();
    mr.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop()); // release the mic right away
      clearRecTimers();
      recorder.current = null;
      shadowingActive.current = false;
      setRec("idle");
      setPhase("idle");
      if (!chunks.length) return;
      const blob = new Blob(chunks, { type: mr.mimeType || mime || "audio/webm" });
      const url = URL.createObjectURL(blob); // stays in this tab; only sent if the learner evaluates
      const nextTake: Take = { url, ms: Date.now() - startedAt, from: turnFrom, blob, mimeType: blob.type || "audio/webm" };
      setEvaluation(null);
      setEvalError(null);
      setSelectedWordIdx(null);
      setTake((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return nextTake;
      });
      markPracticed(turnFrom, turnTo);
      if (autoEvalRef.current && lesson._id !== "cards") {
        void evalRef.current(nextTake);
      }
    };
    recorder.current = mr;
    mr.start();
    setRecMs(0);
    setRec("recording");
    setPhase(opts?.simultaneous ? "shadowing" : "recording");
    if (opts?.simultaneous) {
      shadowingActive.current = true;
      playTurn(false);
    }
    const capMs = opts?.maxMs ?? MAX_RECORD_MS;
    recTimers.current.tick = setInterval(() => setRecMs(Date.now() - startedAt), 200);
    recTimers.current.cap = setTimeout(() => mr.state === "recording" && mr.stop(), capMs);
  }, [stopSample, from, to, markPracticed, lesson._id, playTurn]);

  useEffect(() => {
    startRecRef.current = startRecording;
  }, [startRecording]);

  const toggleRecording = useCallback(() => {
    if (rec === "recording") {
      stopRecording();
      return;
    }
    if (phase === "listening") {
      recordAfterSample.current = false;
      stopSample();
      setPhase("idle");
      return;
    }
    if (rec !== "idle") return;
    if (prefs.practiceMode === "shadowing") {
      void startRecording({ simultaneous: true });
    } else {
      recordAfterSample.current = true;
      setPhase("listening");
      playTurn(false);
    }
  }, [rec, phase, prefs.practiceMode, stopRecording, stopSample, startRecording, playTurn]);

  // Release the mic and the take when leaving the page.
  useEffect(
    () => () => {
      if (recorder.current?.state === "recording") recorder.current.stop();
      stopTts();
    },
    [stopTts],
  );
  useEffect(() => () => {
    if (take) URL.revokeObjectURL(take.url);
  }, [take]);

  // ------------------------------------------------------------ moving on

  const goTurn = useCallback(
    (nextStart: number) => {
      if (rec === "recording") stopRecording();
      stopSample();
      played.current = false;
      setTake(null);
      setEvaluation(null);
      setEvalError(null);
      setSelectedWordIdx(null);
      setStart(Math.max(0, Math.min(last, nextStart)));
    },
    [rec, stopRecording, stopSample, last],
  );

  const next = useCallback(() => {
    // Listening through a turn and saying it along counts as practice even without a recording.
    if (played.current) markPracticed(from, to);
    if (to < last) goTurn(to + 1);
    else stopSample();
  }, [from, to, last, goTurn, markPracticed, stopSample]);
  const prev = useCallback(() => goTurn(from - prefs.turn), [goTurn, from, prefs.turn]);

  // Keyboard (plan-shadowing §4.4). A focused control keeps its own keys (keyboard users);
  // after a mouse click focus is dropped (see `dropFocus`), so the shortcuts work again.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const el = ev.target as HTMLElement | null;
      if (el?.closest?.("button, a, input, textarea, select, audio, [contenteditable='true']")) return;
      if (ev.ctrlKey || ev.metaKey) return;
      let handled = true;
      if (ev.key === "Enter" && !ev.altKey) toggleRecording();
      else if (ev.code === "Space" && !ev.altKey) togglePlay();
      else if (ev.altKey && ev.code === "KeyR") playTurn();
      else if (ev.shiftKey && ev.key === "ArrowRight") next();
      else if (ev.shiftKey && ev.key === "ArrowLeft") prev();
      else if (ev.key === "?") setShowKeys((v) => !v);
      else if (ev.key === "Escape" && (showKeys || showGuide)) {
        setShowKeys(false);
        setShowGuide(false);
      }
      else handled = false;
      if (handled) ev.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleRecording, togglePlay, playTurn, next, prev, showKeys, showGuide]);

  const turn = useMemo(() => segs.slice(from, to + 1), [segs, from, to]);

  if (segs.length === 0) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
        <Link href={backHref} className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">← Danh sách bài</Link>
        <p className="mt-8 rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">Bài này chưa có câu nào.</p>
      </main>
    );
  }

  const recLabel =
    phase === "tail"
      ? "Thu đuôi câu (+1s)…"
      : rec === "recording"
        ? `Dừng · ${Math.floor(recMs / 1000)}s`
        : rec === "asking"
          ? "Đang xin quyền micro…"
          : phase === "listening"
            ? "Đang nghe mẫu… (Bấm hủy)"
            : prefs.practiceMode === "shadowing"
              ? "Bắt đầu Shadowing"
              : "Nghe & Lặp lại";

  const phaseBanner =
    phase === "shadowing"
      ? "● Đang Shadowing — hãy nói đuổi theo video!"
      : phase === "tail"
        ? "● Đang thu nốt đuôi câu (+1s)…"
        : phase === "listening"
          ? "▶ Đang phát câu mẫu — chuẩn bị lặp lại…"
          : phase === "recording"
            ? "● Đang ghi âm lượt lặp lại của bạn…"
            : null;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-3 sm:px-6 lg:flex lg:h-[calc(100dvh-4.5rem)] lg:flex-col lg:overflow-hidden lg:pb-3 lg:pt-2" onPointerUp={dropFocus}>
      <ShadowingHeader lesson={lesson} tabs={tabs} backHref={backHref} />

      <div className="mt-2.5 grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <aside className="flex min-h-0 flex-col gap-2 lg:order-last lg:h-full lg:overflow-y-auto">
          <ShadowingScorePanel
            evaluation={evaluation}
            evaluating={evaluating}
            error={evalError}
            selectedIdx={selectedWordIdx}
            onSelectWord={setSelectedWordIdx}
          />
        </aside>

        <div className="flex min-h-0 min-w-0 flex-col gap-2.5 lg:h-full">
          <SentenceNavigator total={segs.length} from={from} to={to} practiced={practiced} onGo={goTurn} />

          <LessonMedia
            source={lesson.source}
            mediaRef={audioRef}
            className="mx-auto w-full max-w-md shrink-0 [&>button]:mx-auto [&>button]:flex"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={sampleEnded}
          />

          {/* the turn */}
          <article className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--background-1)] shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs tabular-nums text-[var(--muted-foreground)]">
                  <strong className="text-sm text-[var(--foreground)]">{from === to ? `Câu ${from + 1}` : `Câu ${from + 1}–${to + 1}`}</strong>
                  {timed && ` · ${formatClock(segs[from].startMs ?? 0)} – ${formatClock(segs[to].endMs ?? 0)}`}
                </p>
                <div role="group" aria-label="Kiểu luyện nói" className={group}>
                  <button
                    type="button"
                    className={chip(prefs.practiceMode === "shadowing")}
                    aria-pressed={prefs.practiceMode === "shadowing"}
                    onClick={() => updatePrefs({ practiceMode: "shadowing" })}
                  >
                    Nói đuổi
                  </button>
                  <button
                    type="button"
                    className={chip(prefs.practiceMode === "repeating")}
                    aria-pressed={prefs.practiceMode === "repeating"}
                    onClick={() => updatePrefs({ practiceMode: "repeating" })}
                  >
                    Nghe rồi lặp
                  </button>
                </div>
              </div>
              <div role="group" aria-label="Hiển thị" className={group}>
                <button type="button" className={chip(!prefs.hideText)} aria-pressed={!prefs.hideText} onClick={() => updatePrefs({ hideText: !prefs.hideText })}>
                  Chữ Nhật
                </button>
                <button type="button" className={chip(prefs.reading)} aria-pressed={prefs.reading} onClick={() => updatePrefs({ reading: !prefs.reading })}>
                  Cách đọc
                </button>
                <button type="button" className={chip(prefs.translation)} aria-pressed={prefs.translation} onClick={() => updatePrefs({ translation: !prefs.translation })}>
                  Bản dịch
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title="Phím tắt (?)"
                  className={chip(showKeys)}
                  aria-pressed={showKeys}
                  onClick={() => setShowKeys((v) => !v)}
                >
                  Phím tắt
                </button>
                <button
                  type="button"
                  className={chip(showGuide)}
                  aria-pressed={showGuide}
                  onClick={() => setShowGuide((v) => !v)}
                >
                  ? Hướng dẫn
                </button>
              </div>
            </div>

            {phaseBanner && (
              <div className="border-b border-[var(--border)] bg-[var(--primary)]/10 px-4 py-1.5 text-center text-xs font-semibold text-[var(--primary)]">
                {phaseBanner}
              </div>
            )}

            <div className="flex min-h-24 flex-1 flex-col justify-center gap-2 overflow-y-auto px-4 py-3 text-center sm:px-6">
              {turn.map((s, k) => {
                const kana = s.reading || (KANJI.test(s.text) ? "" : s.text);
                return (
                  <div key={from + k}>
                    {prefs.hideText ? (
                      <button
                        type="button"
                        onClick={() => updatePrefs({ hideText: false })}
                        className="group w-full select-none rounded-2xl border border-dashed border-[var(--border)] px-4 py-3 transition hover:border-[var(--primary)]"
                      >
                        <span aria-hidden="true" className="flex justify-center gap-1.5">
                          {[14, 22, 10, 18].map((w, j) => (
                            <span key={j} className="h-3 rounded-full bg-[var(--layer-hover)]" style={{ width: `${w}%` }} />
                          ))}
                        </span>
                        <span className="mt-1.5 block text-xs text-[var(--muted-foreground)] group-hover:text-[var(--primary)]">Chữ đang giấu — bấm để xem</span>
                      </button>
                    ) : (
                      <p lang="ja" className="text-xl font-semibold leading-[1.85] text-[var(--foreground)] sm:text-2xl">
                        <SentenceFurigana key={s.text} text={s.text} reading={s.reading} />
                      </p>
                    )}
                    {prefs.reading && kana && (
                      <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                        <span lang="ja">{kana}</span> · <i>{toRomaji(kana)}</i>
                      </p>
                    )}
                    {prefs.translation && s.translation && <p className="mt-2 text-base text-[var(--primary)]">{s.translation}</p>}
                  </div>
                );
              })}
            </div>

            {evaluation && evaluation.words.length > 0 && !prefs.hideText && (
              <div className="mx-4 mb-3 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--background)] px-3 py-2.5" lang="ja">
                {evaluation.words.map((w, idx) => {
                  const tone =
                    w.status === "ok"
                      ? "text-emerald-500 hover:bg-emerald-500/10"
                      : w.status === "pitch"
                        ? "text-amber-500 hover:bg-amber-500/10"
                        : "text-red-500 underline decoration-wavy hover:bg-red-500/10";
                  const active = selectedWordIdx === idx ? "ring-1 ring-[var(--primary)] bg-[var(--primary)]/10" : "";
                  return (
                    <button
                      key={`${w.text}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSelectedWordIdx(idx);
                      }}
                      className={`rounded-lg px-2 py-0.5 text-base font-bold transition ${tone} ${active}`}
                    >
                      {w.text}
                    </button>
                  );
                })}
              </div>
            )}

            {take && take.from === from && (
              <ShadowingPitchChart
                takeUrl={take.url}
                durationMs={take.ms}
                takeRef={takeRef}
                pitchCurve={evaluation?.pitchCurve}
                onCompare={() => playTurn(true)}
                onEvaluate={() => void evaluateTake()}
                evaluating={evaluating}
                canEvaluate={lesson._id !== "cards"}
              />
            )}
            {micError && <p role="alert" className="mx-4 mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">{micError}</p>}
          </article>

          {/* controls — a bar at the bottom of the screen on phones */}
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--background)] px-4 py-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
            <div className="flex items-center justify-center gap-2 sm:gap-3">
              <button type="button" onClick={prev} disabled={from === 0} aria-label="Câu trước (Shift+←)" title="Câu trước (Shift+←)" className={`${side} !flex-none !px-3`}>
                <ShadowIcon name="prev" className="size-4" />
              </button>
              <button type="button" onClick={togglePlay} title="Space" className={side}>
                <ShadowIcon name={playing ? "pause" : "play"} className="size-4" />
                {playing ? "Dừng" : "Nghe mẫu"}
              </button>
              <button
                type="button"
                onClick={toggleRecording}
                disabled={rec === "asking"}
                title="Enter"
                className={`flex flex-[1.4] items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold shadow-lg transition hover:opacity-90 disabled:opacity-60 sm:flex-none ${
                  rec === "recording" ? "animate-pulse bg-red-600 text-white" : "bg-[var(--primary)] text-[var(--primary-foreground)]"
                }`}
              >
                {rec === "recording" ? <span aria-hidden="true" className="size-3 rounded-sm bg-white" /> : <ShadowIcon name="mic" />}
                {recLabel}
              </button>
              <button type="button" onClick={next} title="Shift+→" className={side}>
                {to < last ? "Tiếp" : "Xong"}
                <ShadowIcon name="next" className="size-4" />
              </button>
            </div>
          </div>
          <p className="text-center text-[11px] text-[var(--muted-foreground)]">
            {prefs.practiceMode === "shadowing"
              ? "Nên đeo tai nghe để AI chấm phát âm & nhấn nhá chuẩn nhất. Bản ghi chỉ dùng để chấm điểm, không lưu trên máy chủ."
              : "Bản ghi chỉ lưu tạm trên trình duyệt và dùng khi chấm điểm AI."}
          </p>

          {/* settings */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-[var(--muted-foreground)]">
            <button
              type="button"
              className={chip(prefs.autoEvaluate)}
              aria-pressed={prefs.autoEvaluate}
              onClick={() => updatePrefs({ autoEvaluate: !prefs.autoEvaluate })}
            >
              Tự chấm AI: {prefs.autoEvaluate ? "Bật" : "Tắt"}
            </button>
            <div className="flex items-center gap-2">
              <span>Số câu mỗi lượt</span>
              <div role="group" aria-label="Số câu mỗi lượt" className={group}>
                {TURN_SIZES.map((n) => (
                  <button key={n} type="button" className={chip(prefs.turn === n)} aria-pressed={prefs.turn === n} onClick={() => updatePrefs({ turn: n })}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span>Tốc độ</span>
              <div role="group" aria-label="Tốc độ" className={group}>
                {SPEEDS.map((s) => (
                  <button key={s} type="button" className={chip(prefs.speed === s)} aria-pressed={prefs.speed === s} onClick={() => updatePrefs({ speed: s })}>
                    {s}×
                  </button>
                ))}
              </div>
            </div>
          </div>
          {showGuide && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs" onClick={() => setShowGuide(false)}>
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Hướng dẫn luyện Shadowing 5 bước"
                className="w-full max-w-md space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-5 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--foreground)]">Luyện một câu qua 5 bước</h2>
                  <button
                    type="button"
                    onClick={() => setShowGuide(false)}
                    className="rounded-full border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--muted-foreground)] hover:border-[var(--primary)] hover:text-[var(--foreground)]"
                  >
                    Đóng
                  </button>
                </div>
                <ol className="space-y-2">
                  {PRACTICE_STEPS.map((st, i) => (
                    <li key={st.label} className="flex items-start gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-2.5 text-xs">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--primary)]/15 font-bold text-[var(--primary)]">
                        {i + 1}
                      </span>
                      <div>
                        <p className="font-semibold text-[var(--foreground)]">{st.label}</p>
                        <p className="text-[var(--muted-foreground)]">{st.short}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
          {showKeys && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs" onClick={() => setShowKeys(false)}>
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Bảng phím tắt"
                className="w-full max-w-sm space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-5 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--foreground)]">Phím tắt</h2>
                  <button
                    type="button"
                    onClick={() => setShowKeys(false)}
                    className="rounded-full border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--muted-foreground)] hover:border-[var(--primary)] hover:text-[var(--foreground)]"
                  >
                    Đóng
                  </button>
                </div>
                <dl className="space-y-2 text-xs">
                  {SHORTCUTS.map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background)] px-3 py-2">
                      <dd className="text-[var(--muted-foreground)]">{v}</dd>
                      <dt><kbd className="rounded border border-[var(--border)] bg-[var(--background-1)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--foreground)]">{k}</kbd></dt>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
