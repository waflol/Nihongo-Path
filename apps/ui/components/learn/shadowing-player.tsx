"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { SentenceFurigana } from "@/components/learn/furigana";
import { dropFocus } from "@/components/learn/shadowing-practice";
import { formatClock, type LearnerLesson, type ShadowingSegment } from "@/components/learn/shadowing-types";
import { speakJapaneseOnce } from "@/lib/japanese-speech";
import { toRomaji } from "@/lib/romaji";

/**
 * Listen mode of a shadowing lesson (NP-703, plan-shadowing §4.3): the current
 * sentence with furigana / romaji / translation, a clickable sentence list,
 * repeat each sentence N times, A–B loop, auto-pause after each sentence,
 * speed 0.5×–1.5× and "continue where you stopped".
 *
 * `audio` lessons play one file and jump between `startMs`/`endMs`; a
 * requestAnimationFrame watch stops / loops a sentence just before its end so
 * a loop never bleeds into the next sentence (T-P7-11: ≤ ~150 ms). `tts`
 * lessons read each sentence with the browser's Japanese voice.
 */

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];
/** Times each sentence plays; 0 = loop it until told otherwise. */
const REPEATS = [1, 2, 3, 5, 0];
/** Act this long before a sentence's end — one animation frame plus seek latency. */
const EARLY_MS = 40;
/** Pause between two synthesised sentences, so there is room to say it back. */
const TTS_GAP_MS = 700;
const SAVE_EVERY_MS = 10_000;
const PREFS_KEY = "shadowing-listen-prefs";

type Prefs = {
  speed: number;
  repeats: number;
  autoPause: boolean;
  furigana: boolean;
  romaji: boolean;
  translation: boolean;
};
const DEFAULT_PREFS: Prefs = { speed: 1, repeats: 1, autoPause: false, furigana: true, romaji: false, translation: true };

function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<Prefs>;
    return {
      speed: SPEEDS.includes(raw.speed ?? -1) ? raw.speed! : DEFAULT_PREFS.speed,
      repeats: REPEATS.includes(raw.repeats ?? -1) ? raw.repeats! : DEFAULT_PREFS.repeats,
      autoPause: typeof raw.autoPause === "boolean" ? raw.autoPause : DEFAULT_PREFS.autoPause,
      furigana: typeof raw.furigana === "boolean" ? raw.furigana : DEFAULT_PREFS.furigana,
      romaji: typeof raw.romaji === "boolean" ? raw.romaji : DEFAULT_PREFS.romaji,
      translation: typeof raw.translation === "boolean" ? raw.translation : DEFAULT_PREFS.translation,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

type Engine = {
  /** Sentence being played. */
  idx: number;
  /** How many times it has started in this run (1-based). */
  plays: number;
  /** Auto-paused after a sentence: the next play moves on. */
  advanceOnPlay: boolean;
  /** Stopped after the last sentence: the next play starts over. */
  ended: boolean;
  /** The next `seeked` event comes from our own jump, not from the learner. */
  ownSeek: boolean;
};

type AB = { a: number | null; b: number | null };

const KANJI = /[㐀-鿿々]/;

const chip = (on: boolean) =>
  `rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
    on
      ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-[var(--primary)]"
      : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]"
  }`;
const iconButton =
  "flex size-11 items-center justify-center rounded-full border border-[var(--border)] text-[var(--foreground)] transition hover:bg-[var(--layer-hover)] disabled:opacity-40";

export function ShadowingPlayer({
  lesson,
  saveProgress = true,
  backHref = "/learn/shadowing",
  intro,
}: {
  lesson: LearnerLesson & { segments: ShadowingSegment[] };
  saveProgress?: boolean;
  backHref?: string;
  intro?: ReactNode;
}) {
  const segs = lesson.segments;
  const last = segs.length - 1;
  const isAudio = lesson.source.kind === "audio" && !!lesson.source.assetId;

  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [timeMs, setTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(lesson.durationMs ?? 0);
  const [ab, setAb] = useState<AB>({ a: null, b: null });
  const resumeIdx =
    lesson.progress && lesson.progress.lastSegmentIdx > 0 && lesson.progress.lastSegmentIdx <= last ? lesson.progress.lastSegmentIdx : null;
  const [askResume, setAskResume] = useState(resumeIdx !== null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const engine = useRef<Engine>({ idx: 0, plays: 1, advanceOnPlay: false, ended: false, ownSeek: false });
  // The rAF watch and speech callbacks read the latest settings from here.
  const live = useRef({ prefs, ab });
  useEffect(() => {
    live.current = { prefs, ab };
  }, [prefs, ab]);
  const ttsToken = useRef(0);
  const ttsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touched = useRef(false);
  const lastSave = useRef(0);

  useEffect(() => {
    // Read after mount: localStorage is not available while rendering on the server.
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

  const startOf = useCallback((i: number) => segs[i]?.startMs ?? 0, [segs]);

  // ---------------------------------------------------------------- progress

  const save = useCallback(
    (force: boolean) => {
      if (!saveProgress || !touched.current) return;
      const now = Date.now();
      if (!force && now - lastSave.current < SAVE_EVERY_MS) return;
      lastSave.current = now;
      const pos = isAudio ? Math.round((audioRef.current?.currentTime ?? 0) * 1000) : 0;
      void fetch(`/api/shadowing/lessons/${lesson._id}/progress`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lastPositionMs: pos, lastSegmentIdx: engine.current.idx }),
        keepalive: true,
      }).catch(() => undefined);
    },
    [saveProgress, isAudio, lesson._id],
  );

  useEffect(() => {
    save(false);
  }, [current, save]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") save(true);
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      save(true);
    };
  }, [save]);

  // ------------------------------------------------------------ the engines

  const seekAudio = useCallback((ms: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    engine.current.ownSeek = true;
    audio.currentTime = ms / 1000;
  }, []);

  const stopTts = useCallback(() => {
    ttsToken.current++;
    if (ttsTimer.current) clearTimeout(ttsTimer.current);
    ttsTimer.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  // Declared before use through a ref so the engines can call each other.
  const onSentenceEnd = useRef<() => void>(() => undefined);

  const speak = useCallback(
    (i: number, delay = 0) => {
      stopTts();
      const token = ttsToken.current;
      const run = () => {
        if (token !== ttsToken.current) return;
        const ok = speakJapaneseOnce(segs[i].text, 0.9 * live.current.prefs.speed, (done) => {
          if (token !== ttsToken.current) return; // cancelled or replaced
          if (done) onSentenceEnd.current();
          else setPlaying(false);
        });
        if (!ok) setPlaying(false);
      };
      setPlaying(true);
      if (delay > 0) ttsTimer.current = setTimeout(run, delay);
      else run();
    },
    [segs, stopTts],
  );

  const pause = useCallback(() => {
    if (isAudio) audioRef.current?.pause();
    else stopTts();
    setPlaying(false);
  }, [isAudio, stopTts]);

  /** Jump to sentence `i` (and play it when `play`). */
  const goTo = useCallback(
    (i: number, play: boolean) => {
      const idx = Math.max(0, Math.min(last, i));
      const e = engine.current;
      touched.current = true;
      e.idx = idx;
      e.plays = 1;
      e.advanceOnPlay = false;
      e.ended = false;
      setCurrent(idx);
      setAskResume(false);
      if (isAudio) {
        seekAudio(startOf(idx));
        if (play) void audioRef.current?.play().catch(() => setPlaying(false));
      } else if (play) {
        speak(idx);
      } else {
        stopTts();
        setPlaying(false);
      }
    },
    [last, isAudio, seekAudio, startOf, speak, stopTts],
  );

  useEffect(() => {
    onSentenceEnd.current = () => {
      const e = engine.current;
      const { prefs: p, ab: loop } = live.current;
      const i = e.idx;
      // 1. Repeat this sentence.
      if (p.repeats === 0 || e.plays < p.repeats) {
        e.plays++;
        if (isAudio) seekAudio(startOf(i));
        else speak(i, TTS_GAP_MS);
        return;
      }
      // 2. A–B loop: back to A after B.
      if (loop.a !== null && loop.b !== null && i === loop.b) {
        e.idx = loop.a;
        e.plays = 1;
        setCurrent(loop.a);
        if (isAudio) seekAudio(startOf(loop.a));
        else speak(loop.a, TTS_GAP_MS);
        return;
      }
      // 3. End of the lesson.
      if (i >= last) {
        pause();
        e.ended = true;
        save(true);
        return;
      }
      // 4. Auto-pause: wait for the learner.
      if (p.autoPause) {
        pause();
        e.advanceOnPlay = true;
        save(true);
        return;
      }
      // 5. Carry on with the next sentence (an audio file simply keeps playing).
      e.idx = i + 1;
      e.plays = 1;
      setCurrent(i + 1);
      if (!isAudio) speak(i + 1, TTS_GAP_MS);
    };
  }, [isAudio, last, pause, save, seekAudio, speak, startOf]);

  // Watch the audio clock while playing: catch each sentence's end on time.
  useEffect(() => {
    if (!isAudio || !playing) return;
    let raf = 0;
    const tick = () => {
      const audio = audioRef.current;
      const seg = segs[engine.current.idx];
      if (audio && seg && !audio.paused && !audio.seeking && audio.currentTime * 1000 >= (seg.endMs ?? 0) - EARLY_MS) {
        onSentenceEnd.current();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isAudio, playing, segs]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.defaultPlaybackRate = prefs.speed;
    audio.playbackRate = prefs.speed;
  }, [prefs.speed]);

  useEffect(() => () => stopTts(), [stopTts]);

  /** The sentence at `ms`: the first one that has not ended yet. */
  const indexAt = useCallback(
    (ms: number) => {
      const i = segs.findIndex((s) => (s.endMs ?? 0) > ms);
      return i < 0 ? last : i;
    },
    [segs, last],
  );

  const togglePlay = useCallback(() => {
    if (playing) {
      pause();
      save(true);
      return;
    }
    const e = engine.current;
    if (e.ended) return goTo(0, true);
    if (e.advanceOnPlay) return goTo(Math.min(e.idx + 1, last), true);
    touched.current = true;
    setAskResume(false);
    if (isAudio) {
      const audio = audioRef.current;
      if (!audio) return;
      const t = audio.currentTime * 1000;
      const seg = segs[e.idx];
      if (seg && (t < (seg.startMs ?? 0) - 50 || t >= (seg.endMs ?? 0) - EARLY_MS)) seekAudio(startOf(e.idx));
      void audio.play().catch(() => setPlaying(false));
    } else {
      speak(e.idx);
    }
  }, [playing, pause, save, goTo, last, isAudio, segs, seekAudio, startOf, speak]);

  // Keyboard: Space play/pause · Shift+←/→ previous/next · R replay the sentence.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const el = ev.target as HTMLElement | null;
      // A focused control keeps its own keys; mouse clicks drop focus (`dropFocus`) so shortcuts work.
      if (el?.closest?.("button, a, input, textarea, select, audio, [contenteditable='true']")) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.code === "Space") {
        ev.preventDefault();
        togglePlay();
      } else if (ev.shiftKey && ev.key === "ArrowRight") {
        ev.preventDefault();
        goTo(engine.current.idx + 1, playing);
      } else if (ev.shiftKey && ev.key === "ArrowLeft") {
        ev.preventDefault();
        goTo(engine.current.idx - 1, playing);
      } else if (ev.key === "r" || ev.key === "R") {
        goTo(engine.current.idx, true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, goTo, playing]);

  // Keep the current sentence in view inside the list (never scroll the page).
  useEffect(() => {
    const list = listRef.current;
    const item = list?.children[current] as HTMLElement | undefined;
    if (!list || !item) return;
    const top = item.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: Math.max(0, top - list.clientHeight / 3), behavior: "smooth" });
    }
  }, [current]);

  const setPoint = (which: "a" | "b") => {
    // Read the sentence now — the updater below may run after the player has moved on.
    const idx = engine.current.idx;
    setAb((cur) => {
      const next = { ...cur, [which]: idx };
      if (next.a !== null && next.b !== null && next.a > next.b) return { a: next.b, b: next.a };
      return next;
    });
  };

  const seg = segs[current];
  if (!seg) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
        <Link href={backHref} className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">← Danh sách bài</Link>
        <p className="mt-8 rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">Bài này chưa có câu nào.</p>
      </main>
    );
  }
  const kanaReading = seg.reading || (KANJI.test(seg.text) ? "" : seg.text);
  const abOn = ab.a !== null && ab.b !== null;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8" onPointerUp={dropFocus}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={backHref} className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">← Danh sách bài</Link>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[var(--primary)]">声 · Shadowing · Nghe theo</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">{lesson.title}</h1>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            {lesson.level} · {segs.length} câu{isAudio && durationMs > 0 ? ` · ${formatClock(durationMs)}` : ""}
            {isAudio ? "" : " · giọng đọc của trình duyệt"}
            {lesson.source.attribution ? ` · Nguồn: ${lesson.source.attribution}` : ""}
          </p>
        </div>
      </div>
      {intro}

      {askResume && resumeIdx !== null && (
        <div role="status" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] p-4 text-sm">
          <span>
            Lần trước bạn dừng ở câu {resumeIdx + 1}/{segs.length}
            {isAudio ? ` (${formatClock(startOf(resumeIdx))})` : ""}. Tiếp tục từ đó?
          </span>
          <span className="flex gap-2">
            <button type="button" className="rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-[var(--primary-foreground)]" onClick={() => goTo(resumeIdx, true)}>
              Tiếp tục
            </button>
            <button type="button" className={chip(false)} onClick={() => goTo(0, false)}>
              Học từ đầu
            </button>
          </span>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="min-w-0">
          <article className="rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-5 shadow-sm sm:p-8">
            <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
              <span>Câu {current + 1} / {segs.length}</span>
              {isAudio && <span className="tabular-nums">{formatClock(seg.startMs ?? 0)} – {formatClock(seg.endMs ?? 0)}</span>}
            </div>
            <div className="mt-6 min-h-32 text-center">
              <p lang="ja" className="text-2xl font-semibold leading-[2.2] text-[var(--foreground)] sm:text-3xl">
                {prefs.furigana ? <SentenceFurigana key={seg.text} text={seg.text} reading={seg.reading} /> : seg.text}
              </p>
              {prefs.romaji && kanaReading && <p className="mt-2 text-sm italic text-[var(--muted-foreground)]">{toRomaji(kanaReading)}</p>}
              {prefs.translation && seg.translation && <p className="mt-4 text-sm text-[var(--muted-foreground)]">{seg.translation}</p>}
            </div>

            {isAudio && (
              <div className="mt-6 flex items-center gap-3 text-xs tabular-nums text-[var(--muted-foreground)]">
                <span>{formatClock(timeMs)}</span>
                <input
                  type="range"
                  aria-label="Vị trí trong bài"
                  min={0}
                  max={Math.max(1, durationMs)}
                  step={100}
                  value={Math.min(timeMs, durationMs)}
                  onChange={(ev) => {
                    const ms = Number(ev.target.value);
                    touched.current = true;
                    seekAudio(ms);
                    setTimeMs(ms);
                    const i = indexAt(ms);
                    Object.assign(engine.current, { idx: i, plays: 1, advanceOnPlay: false, ended: false });
                    setCurrent(i);
                  }}
                  className="h-1.5 flex-1 accent-[var(--primary)]"
                />
                <span>{formatClock(durationMs)}</span>
              </div>
            )}

            <div className="mt-6 flex items-center justify-center gap-3">
              <button type="button" className={iconButton} aria-label="Câu trước (Shift+←)" disabled={current === 0} onClick={() => goTo(current - 1, playing)}>
                ⏮
              </button>
              <button type="button" className={iconButton} aria-label="Nghe lại câu này (R)" onClick={() => goTo(current, true)}>
                ↺
              </button>
              <button
                type="button"
                aria-label={playing ? "Tạm dừng (Space)" : "Phát (Space)"}
                onClick={togglePlay}
                className="flex size-14 items-center justify-center rounded-full bg-[var(--primary)] text-xl text-[var(--primary-foreground)] shadow-sm transition hover:opacity-90"
              >
                {playing ? "❚❚" : "▶"}
              </button>
              <button type="button" className={iconButton} aria-label="Câu sau (Shift+→)" disabled={current === last} onClick={() => goTo(current + 1, playing)}>
                ⏭
              </button>
            </div>
            <p className="mt-3 text-center text-[11px] text-[var(--muted-foreground)]">Space phát/dừng · Shift+←/→ câu trước/sau · R nghe lại câu</p>
          </article>

          <div className="mt-4 space-y-3 rounded-2xl border border-[var(--border)] p-4 text-xs">
            <Row label="Tốc độ">
              {SPEEDS.map((s) => (
                <button key={s} type="button" className={chip(prefs.speed === s)} onClick={() => updatePrefs({ speed: s })}>
                  {s}×
                </button>
              ))}
            </Row>
            <Row label="Mỗi câu phát">
              {REPEATS.map((n) => (
                <button key={n} type="button" className={chip(prefs.repeats === n)} onClick={() => updatePrefs({ repeats: n })}>
                  {n === 0 ? "Lặp mãi" : `${n} lần`}
                </button>
              ))}
            </Row>
            <Row label="Lặp A–B">
              <button type="button" className={chip(ab.a !== null)} onClick={() => setPoint("a")}>
                A = câu {ab.a !== null ? ab.a + 1 : "…"}
              </button>
              <button type="button" className={chip(ab.b !== null)} onClick={() => setPoint("b")}>
                B = câu {ab.b !== null ? ab.b + 1 : "…"}
              </button>
              {(ab.a !== null || ab.b !== null) && (
                <button type="button" className={chip(false)} onClick={() => setAb({ a: null, b: null })}>
                  Bỏ A–B
                </button>
              )}
              <span className="text-[var(--muted-foreground)]">{abOn ? `Đang lặp câu ${ab.a! + 1}–${ab.b! + 1}` : "Đặt A, B bằng câu đang phát"}</span>
            </Row>
            <Row label="Hiển thị">
              <button type="button" className={chip(prefs.furigana)} aria-pressed={prefs.furigana} onClick={() => updatePrefs({ furigana: !prefs.furigana })}>
                Furigana
              </button>
              <button type="button" className={chip(prefs.romaji)} aria-pressed={prefs.romaji} onClick={() => updatePrefs({ romaji: !prefs.romaji })}>
                Romaji
              </button>
              <button type="button" className={chip(prefs.translation)} aria-pressed={prefs.translation} onClick={() => updatePrefs({ translation: !prefs.translation })}>
                Bản dịch
              </button>
              <button type="button" className={chip(prefs.autoPause)} aria-pressed={prefs.autoPause} onClick={() => updatePrefs({ autoPause: !prefs.autoPause })}>
                Tự dừng sau mỗi câu
              </button>
            </Row>
          </div>
        </section>

        <aside className="min-w-0">
          <h2 className="mb-2 text-sm font-semibold text-[var(--foreground)]">Danh sách câu</h2>
          <ol ref={listRef} className="relative max-h-[50vh] space-y-1 overflow-y-auto rounded-2xl border border-[var(--border)] p-2 lg:max-h-[calc(100vh-12rem)]">
            {segs.map((s, i) => {
              const active = i === current;
              const inAb = abOn && i >= ab.a! && i <= ab.b!;
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => goTo(i, true)}
                    aria-current={active ? "true" : undefined}
                    className={`flex w-full gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${
                      active ? "bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-[var(--foreground)]" : "text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]"
                    } ${inAb ? "border-l-2 border-[var(--primary)]" : ""}`}
                  >
                    <span className="w-6 shrink-0 text-xs tabular-nums opacity-70">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span lang="ja" className="block">{s.text}</span>
                      {isAudio && <span className="text-[11px] tabular-nums opacity-70">{formatClock(s.startMs ?? 0)}</span>}
                    </span>
                    {(ab.a === i || ab.b === i) && <span className="text-[11px] font-semibold text-[var(--primary)]">{ab.a === i ? "A" : "B"}</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>

      {isAudio && (
        <audio
          ref={audioRef}
          src={`/api/exam-audio/${lesson.source.assetId}`}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            engine.current.ended = true;
          }}
          onLoadedMetadata={(ev) => {
            const a = ev.currentTarget;
            a.playbackRate = live.current.prefs.speed;
            if (Number.isFinite(a.duration)) setDurationMs(Math.round(a.duration * 1000));
          }}
          onTimeUpdate={(ev) => setTimeMs(Math.round(ev.currentTarget.currentTime * 1000))}
          onSeeked={(ev) => {
            const e = engine.current;
            if (e.ownSeek) {
              e.ownSeek = false;
              return;
            }
            // Moved by the system (media keys): follow it.
            const i = indexAt(ev.currentTarget.currentTime * 1000);
            Object.assign(e, { idx: i, plays: 1, advanceOnPlay: false, ended: false });
            setCurrent(i);
          }}
        />
      )}
    </main>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-24 shrink-0 font-medium text-[var(--foreground)]">{label}</span>
      {children}
    </div>
  );
}
