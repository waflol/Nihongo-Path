"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { dropFocus } from "@/components/learn/shadowing-practice";
import { formatClock, type LearnerLesson, type ShadowingSegment } from "@/components/learn/shadowing-types";
import { speakJapaneseOnce } from "@/lib/japanese-speech";
import { isTimedSource, LessonMedia, type MediaLike } from "@/components/learn/shadowing-media";
import { toRomaji } from "@/lib/romaji";
import { DEFAULT_PREFS, Group, loadPrefs, SettingsPanel, SPEEDS, storePrefs, type Prefs } from "@/components/learn/shadowing-settings";
import { ShadowingHeader } from "@/components/learn/shadowing-header";
import { ShadowIcon } from "@/components/learn/shadowing-ui";
import { SentenceGrammarPanel } from "@/components/learn/shadowing-grammar";
import { SubtitleLine, useLessonChunks, WordCard, type SubtitleChunk } from "@/components/learn/shadowing-subtitle";

/** Act this long before a sentence's end — one animation frame plus seek latency. */
const EARLY_MS = 40;
/** Pause between two synthesised sentences, so there is room to say it back. */
const TTS_GAP_MS = 700;
const SAVE_EVERY_MS = 10_000;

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
  `rounded-full border px-3 py-1 text-xs font-medium transition ${
    on ? "border-cyan-400 bg-cyan-400/15 text-cyan-300" : "border-white/20 text-slate-300 hover:bg-white/10"
  }`;
const roundButton = "flex size-10 items-center justify-center rounded-full text-slate-200 transition hover:bg-white/10 disabled:opacity-30";
const sideTab = (on: boolean) =>
  `flex-1 border-b-2 py-2.5 text-sm font-semibold transition ${
    on ? "border-[var(--primary)] text-[var(--primary)]" : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
  }`;

/**
 * Listen mode of a shadowing lesson (NP-703, plan-shadowing §4.3): one screen
 * with the subtitle (every word opens the dictionary), the video, the app's own
 * controls and settings, and a side panel with the dialogue and the words of the
 * current sentence. Repeat each sentence N times, A–B loop, auto-pause, speed
 * and "continue where you stopped".
 *
 * Timed lessons (an audio file or a YouTube embed) jump between `startMs` /
 * `endMs`; a requestAnimationFrame watch stops / loops a sentence just before
 * its end so a loop never bleeds into the next one (T-P7-11: ≤ ~150 ms). `tts`
 * lessons read each sentence with the browser's Japanese voice.
 */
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
  const timed = isTimedSource(lesson.source);

  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [timeMs, setTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(lesson.durationMs ?? 0);
  const [ab, setAb] = useState<AB>({ a: null, b: null });
  const resumeIdx =
    lesson.progress && lesson.progress.lastSegmentIdx > 0 && lesson.progress.lastSegmentIdx <= last ? lesson.progress.lastSegmentIdx : null;
  const [askResume, setAskResume] = useState(resumeIdx !== null);

  const chunks = useLessonChunks(lesson._id === "cards" ? null : lesson._id);
  const [picked, setPicked] = useState<SubtitleChunk | null>(null);
  const closeCard = useCallback(() => setPicked(null), []);
  const [settings, setSettings] = useState(false);
  const [side, setSide] = useState<"lines" | "words" | "grammar">("lines");
  const stageRef = useRef<HTMLDivElement>(null);

  const audioRef = useRef<MediaLike | null>(null);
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
      storePrefs(next);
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
      const pos = timed ? Math.round((audioRef.current?.currentTime ?? 0) * 1000) : 0;
      void fetch(`/api/shadowing/lessons/${lesson._id}/progress`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lastPositionMs: pos, lastSegmentIdx: engine.current.idx }),
        keepalive: true,
      }).catch(() => undefined);
    },
    [saveProgress, timed, lesson._id],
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
    if (timed) audioRef.current?.pause();
    else stopTts();
    setPlaying(false);
  }, [timed, stopTts]);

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
      if (timed) {
        seekAudio(startOf(idx));
        if (play) void audioRef.current?.play().catch(() => setPlaying(false));
      } else if (play) {
        speak(idx);
      } else {
        stopTts();
        setPlaying(false);
      }
    },
    [last, timed, seekAudio, startOf, speak, stopTts],
  );

  useEffect(() => {
    onSentenceEnd.current = () => {
      const e = engine.current;
      const { prefs: p, ab: loop } = live.current;
      const i = e.idx;
      // 1. Repeat this sentence.
      if (p.repeats === 0 || e.plays < p.repeats) {
        e.plays++;
        if (timed) seekAudio(startOf(i));
        else speak(i, TTS_GAP_MS);
        return;
      }
      // 2. A–B loop: back to A after B.
      if (loop.a !== null && loop.b !== null && i === loop.b) {
        e.idx = loop.a;
        e.plays = 1;
        setCurrent(loop.a);
        if (timed) seekAudio(startOf(loop.a));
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
      if (!timed) speak(i + 1, TTS_GAP_MS);
    };
  }, [timed, last, pause, save, seekAudio, speak, startOf]);

  // Watch the audio clock while playing: catch each sentence's end on time.
  useEffect(() => {
    if (!timed || !playing) return;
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
  }, [timed, playing, segs]);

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
    if (timed) {
      const audio = audioRef.current;
      if (!audio) return;
      const t = audio.currentTime * 1000;
      const seg = segs[e.idx];
      if (seg && (t < (seg.startMs ?? 0) - 50 || t >= (seg.endMs ?? 0) - EARLY_MS)) seekAudio(startOf(e.idx));
      void audio.play().catch(() => setPlaying(false));
    } else {
      speak(e.idx);
    }
  }, [playing, pause, save, goTo, last, timed, segs, seekAudio, startOf, speak]);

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
  }, [current, side]);

  const lookUp = (c: SubtitleChunk) => {
    if (prefs.pauseOnLookup && playing) {
      pause();
      save(true);
    }
    setPicked(c);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stageRef.current?.requestFullscreen?.();
  };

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
  const lineChunks = chunks?.[current];
  const showJa = prefs.show === "ja" || prefs.show === "both";
  const showVi = prefs.show === "vi" || prefs.show === "both";
  const words = (lineChunks ?? []).filter((c) => c.kind === "word");

  const subtitle = (
    <div className="flex min-h-36 flex-col items-center justify-center px-4 py-3 text-center" style={{ backgroundColor: `rgb(2 6 23 / ${prefs.backdrop}%)` }}>
      {showJa && (
        <p lang="ja" className="font-semibold leading-[2]" style={{ fontSize: prefs.jaSize, color: prefs.jaColor }}>
          <SubtitleLine text={seg.text} reading={seg.reading} chunks={lineChunks} furigana={prefs.furigana} onPick={lookUp} />
        </p>
      )}
      {prefs.romaji && showJa && kanaReading && <p className="mt-1 text-sm italic text-slate-400">{toRomaji(kanaReading)}</p>}
      {showVi && seg.translation && (
        <p className="mt-1 leading-snug" style={{ fontSize: prefs.viSize, color: prefs.viColor }}>
          {seg.translation}
        </p>
      )}
      {prefs.show === "off" && <p className="text-xs text-slate-500">Phụ đề đang tắt</p>}
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-full px-3 py-4 sm:px-6" onPointerUp={dropFocus}>
      <ShadowingHeader lesson={{ ...lesson, durationMs: timed ? durationMs : 0 }} tabs={intro} backHref={backHref} />

      {askResume && resumeIdx !== null && (
        <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] px-4 py-2.5 text-sm">
          <span>
            Lần trước bạn dừng ở câu {resumeIdx + 1}/{segs.length}
            {timed ? ` (${formatClock(startOf(resumeIdx))})` : ""}. Tiếp tục từ đó?
          </span>
          <span className="flex gap-2">
            <button type="button" className="rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-[var(--primary-foreground)]" onClick={() => goTo(resumeIdx, true)}>
              Tiếp tục
            </button>
            <button type="button" className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs" onClick={() => goTo(0, false)}>
              Học từ đầu
            </button>
          </span>
        </div>
      )}

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div ref={stageRef} className="flex min-w-0 flex-col self-start overflow-visible rounded-3xl bg-slate-950 text-white shadow-xl ring-1 ring-white/10 [&:fullscreen]:justify-center [&:fullscreen]:rounded-none">
          <div className={`overflow-hidden rounded-t-3xl ${prefs.position === "top" ? "order-1" : "order-2"}`}>{subtitle}</div>
          <div className={`bg-black ${prefs.position === "top" ? "order-2" : "order-1"}`}>
            <LessonMedia
              source={lesson.source}
              mediaRef={audioRef}
              controls={false}
              className="mx-auto w-full max-w-[calc((100vh-27rem)*16/9)] min-w-0 [:fullscreen_&]:max-w-[calc(65vh*16/9)]"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => {
                setPlaying(false);
                engine.current.ended = true;
              }}
              onLoadedMetadata={(a) => {
                a.playbackRate = live.current.prefs.speed;
                if (Number.isFinite(a.duration)) setDurationMs(Math.round(a.duration * 1000));
              }}
              onTimeUpdate={(a) => setTimeMs(Math.round(a.currentTime * 1000))}
              onSeeked={(a) => {
                const e = engine.current;
                if (e.ownSeek) {
                  e.ownSeek = false;
                  return;
                }
                // Moved by the system (media keys): follow it.
                const i = indexAt(a.currentTime * 1000);
                Object.assign(e, { idx: i, plays: 1, advanceOnPlay: false, ended: false });
                setCurrent(i);
              }}
            />
          </div>

          <div className="order-3 px-4 pb-3 pt-2">
            <div className="flex items-center gap-3 text-xs tabular-nums text-slate-400">
              <span className="w-10">{timed ? formatClock(timeMs) : current + 1}</span>
              <input
                type="range"
                aria-label="Vị trí trong bài"
                min={0}
                max={timed ? Math.max(1, durationMs) : Math.max(1, last)}
                step={timed ? 100 : 1}
                value={timed ? Math.min(timeMs, durationMs) : current}
                onChange={(ev) => {
                  const v = Number(ev.target.value);
                  if (!timed) return goTo(v, playing);
                  touched.current = true;
                  seekAudio(v);
                  setTimeMs(v);
                  const i = indexAt(v);
                  Object.assign(engine.current, { idx: i, plays: 1, advanceOnPlay: false, ended: false });
                  setCurrent(i);
                }}
                className="h-1.5 flex-1 cursor-pointer accent-[var(--primary)]"
              />
              <span className="w-10 text-right">{timed ? formatClock(durationMs) : segs.length}</span>
            </div>
            <div className="mt-1 grid grid-cols-2 items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={chip(prefs.speed !== 1)}
                  title="Đổi tốc độ"
                  onClick={() => updatePrefs({ speed: SPEEDS[(SPEEDS.indexOf(prefs.speed) + 1) % SPEEDS.length] })}
                >
                  {prefs.speed}×
                </button>
                <button
                  type="button"
                  className={chip(prefs.repeats === 0)}
                  aria-pressed={prefs.repeats === 0}
                  title="Lặp câu đang phát"
                  onClick={() => updatePrefs({ repeats: prefs.repeats === 0 ? 1 : 0 })}
                >
                  <ShadowIcon name="loop" className="mr-1 inline size-3.5 align-[-2px]" />
                  Câu
                </button>
                <span className="hidden text-xs tabular-nums text-slate-500 sm:inline">
                  {current + 1}/{segs.length}
                </span>
              </div>
              <div className="order-first col-span-2 flex items-center justify-center gap-1 sm:order-none sm:col-span-1">
                <button type="button" className={roundButton} aria-label="Câu trước (Shift+←)" disabled={current === 0} onClick={() => goTo(current - 1, playing)}>
                  <ShadowIcon name="prev" />
                </button>
                <button type="button" className={roundButton} aria-label="Nghe lại câu này (R)" onClick={() => goTo(current, true)}>
                  <ShadowIcon name="replay" />
                </button>
                <button
                  type="button"
                  aria-label={playing ? "Tạm dừng (Space)" : "Phát (Space)"}
                  onClick={togglePlay}
                  className="flex size-14 items-center justify-center rounded-full bg-[var(--primary)] text-xl text-[var(--primary-foreground)] shadow-lg transition hover:scale-105"
                >
                  <ShadowIcon name={playing ? "pause" : "play"} className="size-6" />
                </button>
                <button type="button" className={roundButton} aria-label="Câu sau (Shift+→)" disabled={current === last} onClick={() => goTo(current + 1, playing)}>
                  <ShadowIcon name="next" />
                </button>
              </div>
              <div className="relative flex items-center justify-end gap-1">
                <button type="button" className={roundButton} aria-label="Cài đặt" title="Cài đặt · phím tắt: Space phát/dừng, Shift+←/→ câu trước/sau, R nghe lại" aria-expanded={settings} onClick={() => setSettings((v) => !v)}>
                  <ShadowIcon name="settings" />
                </button>
                <button type="button" className={roundButton} aria-label="Toàn màn hình" onClick={toggleFullscreen}>
                  <ShadowIcon name="fullscreen" />
                </button>
                {settings && (
                  <>
                    <div className="fixed inset-0 z-30" aria-hidden="true" onClick={() => setSettings(false)} />
                    <div className="absolute bottom-12 right-0 z-40 text-left">
                      <SettingsPanel prefs={prefs} onChange={updatePrefs}>
                        <Group title="Lặp A–B">
                          <div className="flex flex-wrap items-center gap-2">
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
                          </div>
                          <p className="text-xs text-slate-400">{abOn ? `Đang lặp câu ${ab.a! + 1}–${ab.b! + 1}` : "Đặt A, B bằng câu đang phát"}</p>
                        </Group>
                      </SettingsPanel>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
          {/* Inside the stage so it also shows in full screen. */}
          {picked && <WordCard chunk={picked} onClose={closeCard} />}
        </div>

        <aside className="flex min-w-0 flex-col self-start overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--background-1)]">
          <div role="tablist" className="flex border-b border-[var(--border)]">
            <button type="button" role="tab" aria-selected={side === "lines"} className={sideTab(side === "lines")} onClick={() => setSide("lines")}>
              Hội thoại
            </button>
            <button type="button" role="tab" aria-selected={side === "words"} className={sideTab(side === "words")} onClick={() => setSide("words")}>
              Từ trong câu{words.length ? ` (${words.length})` : ""}
            </button>
            {lesson._id !== "cards" && (
              <button type="button" role="tab" aria-selected={side === "grammar"} className={sideTab(side === "grammar")} onClick={() => setSide("grammar")}>
                Ngữ pháp
              </button>
            )}
          </div>
          {side === "lines" ? (
            <ol ref={listRef} className="relative max-h-[60vh] space-y-1.5 overflow-y-auto p-2 lg:h-[calc(100vh-13rem)] lg:max-h-none">
              {segs.map((s, i) => {
                const active = i === current;
                const inAb = abOn && i >= ab.a! && i <= ab.b!;
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => goTo(i, true)}
                      aria-current={active ? "true" : undefined}
                      className={`flex w-full gap-3 rounded-2xl border px-3 py-2.5 text-left transition ${
                        active ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_12%,transparent)]" : "border-transparent hover:bg-[var(--layer-hover)]"
                      } ${inAb ? "border-l-4 border-l-[var(--primary)]" : ""}`}
                    >
                      <span
                        className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] tabular-nums ${
                          active ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "bg-[var(--layer-hover)] text-[var(--muted-foreground)]"
                        }`}
                      >
                        {active ? <ShadowIcon name="play" className="size-3.5" /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span lang="ja" className="block text-sm font-semibold leading-relaxed text-[var(--foreground)]">{s.text}</span>
                        {showVi && s.translation && <span className="mt-0.5 block text-xs leading-relaxed text-[var(--muted-foreground)]">{s.translation}</span>}
                        {timed && <span className="mt-1 block text-[10px] tabular-nums text-[var(--muted-foreground)] opacity-70">{formatClock(s.startMs ?? 0)}</span>}
                      </span>
                      {(ab.a === i || ab.b === i) && <span className="text-[11px] font-semibold text-[var(--primary)]">{ab.a === i ? "A" : "B"}</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : side === "grammar" ? (
            <SentenceGrammarPanel
              lessonId={lesson._id}
              idx={current}
              sentence={seg.text}
              onAnalyse={() => {
                // Stay on this sentence while reading its breakdown.
                // Unconditionally: the embed may be playing before it has told us so.
                pause();
                save(true);
              }}
            />
          ) : (
            <div className="max-h-[60vh] space-y-2 overflow-y-auto p-3 lg:h-[calc(100vh-13rem)] lg:max-h-none">
              <p lang="ja" className="text-sm font-semibold leading-relaxed text-[var(--foreground)]">{seg.text}</p>
              {words.length === 0 && <p className="text-sm text-[var(--muted-foreground)]">{chunks ? "Câu này không có từ để tra." : "Chưa tách được từ cho bài này."}</p>}
              {words.map((w, i) => (
                <button
                  key={`${current}-${i}`}
                  type="button"
                  onClick={() => lookUp(w)}
                  className="flex w-full items-baseline justify-between gap-3 rounded-2xl border border-[var(--border)] border-l-4 border-l-emerald-500 px-4 py-3 text-left transition hover:bg-[var(--layer-hover)]"
                >
                  <span lang="ja" className="text-lg font-bold text-[var(--foreground)]">{w.lemma ?? w.text}</span>
                  <span lang="ja" className="text-xs text-[var(--muted-foreground)]">{w.text !== (w.lemma ?? w.text) ? `trong câu: ${w.text}` : (w.reading ?? "")}</span>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
