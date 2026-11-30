"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { SentenceFurigana } from "@/components/learn/furigana";
import { formatClock, type LearnerLesson, type ShadowingSegment } from "@/components/learn/shadowing-types";
import { speakJapaneseOnce } from "@/lib/japanese-speech";
import { toRomaji } from "@/lib/romaji";

/**
 * Practice mode of a shadowing lesson (NP-704, plan-shadowing §4.4): one turn
 * = 1–5 sentences in a row. Replay · Record · Next, hide the text / show the
 * reading / the translation, the 5-step hint, keyboard shortcuts, and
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

type Prefs = { speed: number; turn: number; hideText: boolean; reading: boolean; translation: boolean };
const DEFAULT_PREFS: Prefs = { speed: 1, turn: 1, hideText: false, reading: false, translation: true };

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
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/** The 5-step routine (as Corodomo's coach suggests) — a hint, never enforced. Picking a step sets the display for it. */
const STEPS: { label: string; tip: string; show: Pick<Prefs, "hideText" | "reading" | "translation"> }[] = [
  { label: "Nghe", tip: "Ẩn chữ, nghe 2–3 lần và đoán câu nói gì.", show: { hideText: true, reading: false, translation: false } },
  { label: "Hiểu", tip: "Hiện chữ, cách đọc và bản dịch; để ý chỗ lúc nãy nghe chưa ra.", show: { hideText: false, reading: true, translation: true } },
  { label: "Đọc đè", tip: "Nhìn chữ và đọc cùng lúc với câu mẫu, khớp nhịp và ngữ điệu.", show: { hideText: false, reading: false, translation: false } },
  { label: "Shadowing", tip: "Ẩn chữ, nói theo trễ nửa nhịp sau người đọc.", show: { hideText: true, reading: false, translation: false } },
  { label: "Ghi âm", tip: "Ghi giọng mình (Enter), rồi nghe so với câu mẫu.", show: { hideText: true, reading: false, translation: false } },
];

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

type Take = { url: string; ms: number; from: number };
type RecState = "idle" | "asking" | "recording";

/** After a mouse / touch click, give focus back to the page so Space / Enter reach the shortcuts. */
export function dropFocus(ev: { pointerType: string }) {
  if (ev.pointerType === "mouse" || ev.pointerType === "touch") {
    const el = document.activeElement;
    if (el instanceof HTMLButtonElement) setTimeout(() => el.blur(), 0);
  }
}

const chip = (on: boolean) =>
  `rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
    on
      ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-[var(--primary)]"
      : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]"
  }`;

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
  const isAudio = lesson.source.kind === "audio" && !!lesson.source.assetId;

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
  const [recMs, setRecMs] = useState(0);
  const [take, setTake] = useState<Take | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [step, setStep] = useState<number | null>(null);
  const [showKeys, setShowKeys] = useState(false);

  const from = Math.min(start, last);
  const to = Math.min(from + prefs.turn - 1, last);

  const audioRef = useRef<HTMLAudioElement>(null);
  const takeRef = useRef<HTMLAudioElement>(null);
  const barRef = useRef<HTMLOListElement>(null);
  const stopAtMs = useRef<number | null>(null);
  const thenTake = useRef(false);
  const played = useRef(false);
  const ttsToken = useRef(0);
  const ttsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const recTimers = useRef<{ tick?: ReturnType<typeof setInterval>; cap?: ReturnType<typeof setTimeout> }>({});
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
    if (isAudio) audioRef.current?.pause();
    else stopTts();
    setPlaying(false);
  }, [isAudio, stopTts]);

  /** The sample finished on its own: play the learner's take next when asked to compare. */
  const sampleEnded = useCallback(() => {
    setPlaying(false);
    if (thenTake.current) {
      thenTake.current = false;
      void takeRef.current?.play().catch(() => undefined);
    }
  }, []);

  /** Play the whole turn: from the first sentence's start to the last one's end. */
  const playTurn = useCallback(
    (compare = false) => {
      takeRef.current?.pause();
      played.current = true;
      thenTake.current = compare;
      if (isAudio) {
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
    [isAudio, segs, from, to, stopTts, sampleEnded],
  );

  const togglePlay = useCallback(() => {
    if (playing) stopSample();
    else playTurn();
  }, [playing, stopSample, playTurn]);

  // Stop the sample at the end of the turn (one animation frame ≈ 16 ms of precision).
  useEffect(() => {
    if (!isAudio || !playing) return;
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
  }, [isAudio, playing, sampleEnded]);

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
    recTimers.current = {};
  };

  const stopRecording = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const startRecording = useCallback(async () => {
    stopSample();
    setMicError(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMicError("Ghi âm cần trang mở qua HTTPS. Bạn vẫn nghe và nói theo được bình thường.");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setMicError("Trình duyệt này chưa hỗ trợ ghi âm. Bạn vẫn nghe và nói theo được bình thường.");
      return;
    }
    setRec("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      setRec("idle");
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
      setRec("idle");
      if (!chunks.length) return;
      const blob = new Blob(chunks, { type: mr.mimeType || mime || "audio/webm" });
      const url = URL.createObjectURL(blob); // stays in this tab; never uploaded
      setTake((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { url, ms: Date.now() - startedAt, from: turnFrom };
      });
      markPracticed(turnFrom, turnTo);
    };
    recorder.current = mr;
    mr.start();
    setRecMs(0);
    setRec("recording");
    recTimers.current.tick = setInterval(() => setRecMs(Date.now() - startedAt), 200);
    recTimers.current.cap = setTimeout(() => mr.state === "recording" && mr.stop(), MAX_RECORD_MS);
  }, [stopSample, from, to, markPracticed]);

  const toggleRecording = useCallback(() => {
    if (rec === "recording") stopRecording();
    else if (rec === "idle") void startRecording();
  }, [rec, stopRecording, startRecording]);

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
      else if (ev.key === "Escape" && showKeys) setShowKeys(false);
      else handled = false;
      if (handled) ev.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleRecording, togglePlay, playTurn, next, prev, showKeys]);

  // Keep the current turn in view in the sentence bar.
  useEffect(() => {
    const bar = barRef.current;
    const item = bar?.children[from] as HTMLElement | undefined;
    if (!bar || !item) return;
    const left = item.offsetLeft - bar.offsetLeft;
    if (left < bar.scrollLeft || left + item.offsetWidth > bar.scrollLeft + bar.clientWidth) {
      bar.scrollTo({ left: Math.max(0, left - bar.clientWidth / 3), behavior: "smooth" });
    }
  }, [from]);

  const turn = useMemo(() => segs.slice(from, to + 1), [segs, from, to]);

  if (segs.length === 0) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
        <Link href={backHref} className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">← Danh sách bài</Link>
        <p className="mt-8 rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">Bài này chưa có câu nào.</p>
      </main>
    );
  }

  const recLabel = rec === "recording" ? `■ Dừng ghi (${Math.floor(recMs / 1000)}s / 30s)` : rec === "asking" ? "Đang xin quyền micro…" : "● Ghi âm";

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-32 pt-6 sm:px-6 sm:pb-10 sm:pt-8" onPointerUp={dropFocus}>
      <Link href={backHref} className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">← Danh sách bài</Link>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[var(--primary)]">声 · Shadowing · Luyện từng câu</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">{lesson.title}</h1>
      <p className="mt-1 text-xs text-[var(--muted-foreground)]">
        {lesson.level} · Đã luyện <strong className="text-[var(--foreground)]">{practiced.size}/{segs.length}</strong> câu
        {lesson.source.attribution ? ` · Nguồn: ${lesson.source.attribution}` : ""}
      </p>
      {tabs}

      {/* 5-step hint */}
      <ol className="mt-5 flex flex-wrap gap-1.5 text-xs" aria-label="Gợi ý 5 bước">
        {STEPS.map((s, i) => (
          <li key={s.label}>
            <button
              type="button"
              className={chip(step === i)}
              onClick={() => {
                setStep(i);
                updatePrefs(s.show);
              }}
            >
              {i + 1}. {s.label}
            </button>
          </li>
        ))}
      </ol>
      {step !== null && <p className="mt-2 text-xs text-[var(--muted-foreground)]">{STEPS[step].tip} (Chỉ là gợi ý — làm theo thứ tự nào cũng được.)</p>}

      {/* sentence bar */}
      <ol ref={barRef} aria-label="Các câu trong bài" className="mt-5 flex gap-1 overflow-x-auto pb-2">
        {segs.map((_, i) => {
          const inTurn = i >= from && i <= to;
          const done = practiced.has(i);
          return (
            <li key={i} className="shrink-0">
              <button
                type="button"
                onClick={() => goTurn(i)}
                aria-current={inTurn ? "true" : undefined}
                aria-label={`Câu ${i + 1}${done ? " — đã luyện" : ""}`}
                className={`size-8 rounded-lg border text-xs tabular-nums transition ${
                  inTurn
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : done
                      ? "border-emerald-500/60 text-emerald-600 hover:bg-[var(--layer-hover)]"
                      : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]"
                }`}
              >
                {i + 1}
              </button>
            </li>
          );
        })}
      </ol>

      {/* the turn */}
      <article className="mt-3 rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-5 shadow-sm sm:p-8">
        <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
          <span>{from === to ? `Câu ${from + 1}` : `Câu ${from + 1}–${to + 1}`} / {segs.length}</span>
          {isAudio && <span className="tabular-nums">{formatClock(segs[from].startMs ?? 0)} – {formatClock(segs[to].endMs ?? 0)}</span>}
        </div>
        <div className="mt-5 space-y-5 text-center">
          {turn.map((s, k) => {
            const kana = s.reading || (KANJI.test(s.text) ? "" : s.text);
            return (
              <div key={from + k}>
                {prefs.hideText ? (
                  <p className="select-none rounded-xl bg-[var(--layer-hover)] py-3 text-sm text-[var(--muted-foreground)]">Chữ đang ẩn — nghe và nói theo</p>
                ) : (
                  <p lang="ja" className="text-2xl font-semibold leading-[2.2] text-[var(--foreground)] sm:text-3xl">
                    <SentenceFurigana key={s.text} text={s.text} reading={s.reading} />
                  </p>
                )}
                {prefs.reading && kana && (
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                    <span lang="ja">{kana}</span> · <i>{toRomaji(kana)}</i>
                  </p>
                )}
                {prefs.translation && s.translation && <p className="mt-2 text-sm text-[var(--muted-foreground)]">{s.translation}</p>}
              </div>
            );
          })}
        </div>

        {take && take.from === from && (
          <div className="mt-6 rounded-2xl border border-[var(--border)] p-3 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--foreground)]">Bản ghi của bạn · {(take.ms / 1000).toFixed(1)}s</span>
              <button type="button" className={chip(false)} onClick={() => playTurn(true)}>
                ▶ Nghe mẫu rồi nghe bản ghi
              </button>
            </div>
            <audio ref={takeRef} controls src={take.url} className="mt-2 w-full" />
          </div>
        )}
        <p className="mt-4 text-center text-[11px] text-[var(--muted-foreground)]">
          Bản ghi chỉ nằm trên máy bạn, không gửi lên máy chủ, và mất khi rời trang.
        </p>
        {micError && <p role="alert" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">{micError}</p>}
      </article>

      {/* controls — a bar at the bottom of the screen on phones */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--background)] px-4 py-3 sm:static sm:mt-4 sm:border-0 sm:bg-transparent sm:p-0">
        <div className="mx-auto flex max-w-4xl items-center justify-center gap-2">
          <button type="button" onClick={prev} disabled={from === 0} aria-label="Lượt trước (Shift+←)" className="rounded-xl border border-[var(--border)] px-3 py-3 text-sm disabled:opacity-40">
            ←
          </button>
          <button type="button" onClick={togglePlay} className="flex-1 rounded-xl border border-[var(--border)] px-4 py-3 text-sm font-semibold sm:flex-none">
            {playing ? "❚❚ Dừng" : "▶ Phát lại"}
          </button>
          <button
            type="button"
            onClick={toggleRecording}
            disabled={rec === "asking"}
            className={`flex-[1.4] rounded-xl px-4 py-3 text-sm font-semibold sm:flex-none ${
              rec === "recording" ? "bg-red-600 text-white" : "bg-[var(--primary)] text-[var(--primary-foreground)]"
            } disabled:opacity-60`}
          >
            {recLabel}
          </button>
          <button type="button" onClick={next} className="flex-1 rounded-xl border border-[var(--border)] px-4 py-3 text-sm font-semibold sm:flex-none">
            {to < last ? "Tiếp →" : "Xong"}
          </button>
        </div>
      </div>

      {/* settings */}
      <div className="mt-4 space-y-3 rounded-2xl border border-[var(--border)] p-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-24 shrink-0 font-medium">Mỗi lượt</span>
          {TURN_SIZES.map((n) => (
            <button key={n} type="button" className={chip(prefs.turn === n)} onClick={() => updatePrefs({ turn: n })}>
              {n} câu
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-24 shrink-0 font-medium">Tốc độ</span>
          {SPEEDS.map((s) => (
            <button key={s} type="button" className={chip(prefs.speed === s)} onClick={() => updatePrefs({ speed: s })}>
              {s}×
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-24 shrink-0 font-medium">Hiển thị</span>
          <button type="button" className={chip(prefs.hideText)} aria-pressed={prefs.hideText} onClick={() => updatePrefs({ hideText: !prefs.hideText })}>
            Ẩn chữ
          </button>
          <button type="button" className={chip(prefs.reading)} aria-pressed={prefs.reading} onClick={() => updatePrefs({ reading: !prefs.reading })}>
            Cách đọc
          </button>
          <button type="button" className={chip(prefs.translation)} aria-pressed={prefs.translation} onClick={() => updatePrefs({ translation: !prefs.translation })}>
            Bản dịch
          </button>
          <button type="button" className={`${chip(showKeys)} ml-auto`} aria-pressed={showKeys} onClick={() => setShowKeys((v) => !v)}>
            Phím tắt (?)
          </button>
        </div>
        {showKeys && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-[var(--layer-hover)] p-3">
            {SHORTCUTS.map(([k, v]) => (
              <div key={k} className="contents">
                <dt><kbd className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[11px]">{k}</kbd></dt>
                <dd className="text-[var(--muted-foreground)]">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {isAudio && (
        <audio
          ref={audioRef}
          src={`/api/exam-audio/${lesson.source.assetId}`}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={sampleEnded}
        />
      )}
    </main>
  );
}
