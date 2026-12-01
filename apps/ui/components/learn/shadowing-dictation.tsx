"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ShadowingHeader } from "@/components/learn/shadowing-header";
import { isTimedSource, LessonMedia, type MediaLike } from "@/components/learn/shadowing-media";
import { dropFocus } from "@/components/learn/shadowing-practice";
import { ShadowIcon } from "@/components/learn/shadowing-ui";
import { useLessonChunks, type SubtitleChunk } from "@/components/learn/shadowing-subtitle";
import type { LearnerLesson, ShadowingSegment } from "@/components/learn/shadowing-types";
import { checkDictation, type DictationResult, type Mark } from "@/lib/dictation";
import { speakJapaneseOnce } from "@/lib/japanese-speech";

const SPEEDS = [0.5, 0.75, 1, 1.25];
/** Stop this long before the sentence's end. */
const EARLY_MS = 40;

/** Per lesson, on this device: where I am and the sentences written correctly. */
type Saved = { idx: number; done: number[] };

function load(key: string, count: number): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<Saved>;
    const ok = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < count;
    return { idx: ok(raw.idx) ? raw.idx : 0, done: Array.isArray(raw.done) ? raw.done.filter(ok) : [] };
  } catch {
    return { idx: 0, done: [] };
  }
}

/** A piece the learner has to write (Latin words too — the splitter calls them symbols). */
const isWord = (c: SubtitleChunk) => /[\p{L}\p{N}]/u.test(c.text);

const roundButton = "flex size-10 items-center justify-center rounded-full text-slate-200 transition hover:bg-white/10 disabled:opacity-30";
const softButton =
  "rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:border-[var(--primary)] disabled:opacity-40";

/**
 * "Chép chính tả": hear one sentence, type it, see exactly which characters
 * were missed. Hints open one word at a time; nothing is sent to the server.
 */
export function ShadowingDictation({ lesson, tabs }: { lesson: LearnerLesson & { segments: ShadowingSegment[] }; tabs: ReactNode }) {
  const segs = lesson.segments;
  const last = segs.length - 1;
  const timed = isTimedSource(lesson.source);
  const storeKey = `shadowing-dictation:${lesson._id}`;
  const chunks = useLessonChunks(lesson._id === "cards" ? null : lesson._id);

  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState<number[]>([]);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<DictationResult | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [answer, setAnswer] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);

  const mediaRef = useRef<MediaLike | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    // Read after mount: localStorage is not available while rendering on the server.
    const saved = load(storeKey, segs.length);
    loaded.current = true;
    /* eslint-disable react-hooks/set-state-in-effect */
    setIdx(saved.idx);
    setDone(saved.done);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [storeKey, segs.length]);

  const store = (patch: Partial<Saved>) => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(storeKey, JSON.stringify({ idx, done, ...patch }));
    } catch {
      /* storage unavailable */
    }
  };

  const seg = segs[idx];

  /** Play sentence `i` from its start; it stops by itself at its end. */
  const play = useCallback(
    (i: number, rate: number) => {
      const s = segs[i];
      if (!s) return;
      if (!timed) {
        setPlaying(speakJapaneseOnce(s.text, 0.9 * rate, () => setPlaying(false)));
        return;
      }
      const media = mediaRef.current;
      if (!media) return;
      media.playbackRate = rate;
      media.currentTime = (s.startMs ?? 0) / 1000;
      void media.play().catch(() => setPlaying(false));
    },
    [segs, timed],
  );

  useEffect(() => {
    if (!timed || !playing) return;
    let raf = 0;
    const tick = () => {
      const media = mediaRef.current;
      const end = segs[idx]?.endMs ?? 0;
      if (media && !media.paused && !media.seeking && media.currentTime * 1000 >= end - EARLY_MS) media.pause();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [timed, playing, segs, idx]);

  useEffect(
    () => () => {
      if (!timed && "speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    [timed],
  );

  const go = (to: number) => {
    const next = Math.max(0, Math.min(last, to));
    setIdx(next);
    setTyped("");
    setResult(null);
    setRevealed(0);
    setAnswer(false);
    store({ idx: next });
    play(next, speed);
    inputRef.current?.focus();
  };

  const lineChunks = chunks?.[idx] && chunks[idx].map((c) => c.text).join("") === seg?.text ? chunks[idx] : undefined;
  /** The whole sentence in kana, from the lesson or from its words. */
  const reading = seg?.reading || lineChunks?.map((c) => c.reading ?? c.text).join("");

  const check = () => {
    if (!seg || !typed.trim()) return;
    const r = checkDictation(typed, seg.text, reading);
    setResult(r);
    if (r.correct && !done.includes(idx)) {
      const next = [...done, idx];
      setDone(next);
      store({ done: next });
    }
  };

  // Typing with nothing focused goes to the answer box.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.key.length !== 1 || ev.key === " ") return;
      if ((ev.target as HTMLElement | null)?.closest?.("button, a, input, textarea, select, [contenteditable='true']")) return;
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Alt+R replays from anywhere, also while typing.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.altKey && ev.code === "KeyR") {
        ev.preventDefault();
        play(idx, speed);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [play, idx, speed]);

  if (!seg) return <p className="py-20 text-center text-sm text-[var(--muted-foreground)]">Bài này chưa có câu nào.</p>;

  const words = lineChunks?.filter(isWord).length ?? 0;
  const solved = !!result?.correct;

  return (
    <main className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-6" onPointerUp={dropFocus}>
      <ShadowingHeader lesson={lesson} tabs={tabs} />

      <div className="mt-3 flex items-center gap-3 text-xs tabular-nums text-[var(--muted-foreground)]">
        <span>Câu {idx + 1}/{segs.length}</span>
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]">
          <span className="block h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(done.length / segs.length) * 100}%` }} />
        </span>
        <span>Đúng {done.length}</span>
      </div>

      <div className="mt-3 overflow-hidden rounded-3xl bg-slate-950 text-white shadow-xl ring-1 ring-white/10">
        <LessonMedia
          source={lesson.source}
          mediaRef={mediaRef}
          controls={false}
          hideToggle
          className="mx-auto w-full max-w-[calc(30vh*16/9)] pt-3"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
        <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-3">
          <button type="button" className={roundButton} aria-label="Câu trước" disabled={idx === 0} onClick={() => go(idx - 1)}>
            <ShadowIcon name="prev" />
          </button>
          <button
            type="button"
            onClick={() => play(idx, speed)}
            className="flex h-12 items-center gap-2 rounded-full bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-foreground)] shadow-lg transition hover:scale-105"
          >
            <ShadowIcon name={playing ? "headphones" : "play"} className="size-4" />
            {playing ? "Đang phát…" : "Nghe câu này"}
          </button>
          <button type="button" className={roundButton} aria-label="Câu sau" disabled={idx === last} onClick={() => go(idx + 1)}>
            <ShadowIcon name="next" />
          </button>
          <button
            type="button"
            title="Đổi tốc độ"
            className="rounded-full border border-white/20 px-3 py-1 text-xs font-medium text-slate-300 hover:bg-white/10"
            onClick={() => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length])}
          >
            {speed}×
          </button>
        </div>
        {timed && lesson.source.kind === "youtube" && (
          <p className="pb-2 text-center text-[11px] text-slate-500">Video có chữ in sẵn? Ẩn hình để chỉ nghe tiếng.</p>
        )}
      </div>

      <div
        onClick={(e) => {
          // The blanks look like places to type: a click anywhere on the card goes to the box.
          if (!(e.target as HTMLElement).closest("button, textarea, a")) inputRef.current?.focus();
        }}
        className={`mt-4 cursor-text rounded-3xl border-2 bg-[var(--background-1)] p-4 transition ${
          solved ? "border-emerald-500" : result ? "border-amber-500" : "border-[var(--border)] focus-within:border-[var(--primary)]"
        }`}
      >
        {/* Blanks: one box per word, its width the number of characters. */}
        {lineChunks && !answer && !solved && <Blanks chunks={lineChunks} revealed={revealed} />}

        <textarea
          ref={inputRef}
          lang="ja"
          rows={2}
          autoFocus
          value={typed}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Bấm vào đây và gõ câu bạn nghe được (kanji hoặc kana)…"
          aria-label="Câu bạn nghe được"
          onChange={(e) => {
            setTyped(e.target.value);
            setResult(null);
          }}
          onKeyDown={(e) => {
            // Enter while the Japanese input method is composing only confirms the conversion.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            if (solved) go(idx + 1);
            else check();
          }}
          className="mt-3 block min-h-24 w-full resize-y rounded-2xl border-2 border-[var(--border)] bg-[var(--layer-hover)] px-4 py-3 text-xl font-semibold leading-relaxed text-[var(--foreground)] outline-none transition placeholder:text-sm placeholder:font-normal placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary)]"
        />

        {result && (
          <div role="status" className="mt-3 space-y-2 border-t border-[var(--border)] pt-3 text-center">
            <p className={`text-sm font-bold ${solved ? "text-emerald-500" : "text-amber-500"}`}>
              {solved ? "✓ Chính xác!" : `Đúng ${result.score}% — ${result.typed.some((m) => m.ok === false) ? "nghe lại và sửa chỗ đỏ" : "còn thiếu chữ, nghe lại nhé"}`}
            </p>
            {!solved && <Marked marks={result.typed} />}
          </div>
        )}

        {(answer || solved) && (
          <div className="mt-3 space-y-1 border-t border-[var(--border)] pt-3 text-center">
            {result && !solved ? <Marked marks={result.target} /> : <p lang="ja" className="text-lg font-semibold text-[var(--foreground)]">{seg.text}</p>}
            {reading && reading !== seg.text && <p lang="ja" className="text-xs text-[var(--muted-foreground)]">{reading}</p>}
            {seg.translation && <p className="text-sm text-[var(--muted-foreground)]">{seg.translation}</p>}
          </div>
        )}

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {!solved && (
            <>
              <button type="button" className={softButton} disabled={!words || revealed >= words || answer} onClick={() => setRevealed((n) => n + 1)}>
                <ShadowIcon name="spark" className="mr-1.5 inline size-3.5 align-[-2px]" />
                Gợi ý 1 từ
              </button>
              <button type="button" className={softButton} aria-pressed={answer} onClick={() => setAnswer((v) => !v)}>
                {answer ? "Ẩn đáp án" : "Xem đáp án"}
              </button>
            </>
          )}
          {solved ? (
            <button type="button" className="rounded-full bg-emerald-600 px-6 py-2 text-sm font-semibold text-white disabled:opacity-40" disabled={idx === last} onClick={() => go(idx + 1)}>
              Câu tiếp (Enter) →
            </button>
          ) : (
            <button
              type="button"
              className="rounded-full bg-[var(--primary)] px-6 py-2 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-40"
              disabled={!typed.trim()}
              onClick={check}
            >
              Kiểm tra (Enter)
            </button>
          )}
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-[var(--muted-foreground)]">Alt+R nghe lại · Enter kiểm tra / sang câu · Kết quả chỉ lưu trên máy này</p>
    </main>
  );
}

function Blanks({ chunks, revealed }: { chunks: SubtitleChunk[]; revealed: number }) {
  // How many words come before each piece, so the first `revealed` words open.
  const order = chunks.map((_, i) => chunks.slice(0, i).filter(isWord).length);
  return (
    <p lang="ja" aria-label="Khung câu" className="flex flex-wrap items-end justify-center gap-1.5">
      {chunks.map((c, i) => {
        if (!isWord(c)) return <span key={i} className="text-[var(--muted-foreground)]">{c.text}</span>;
        const open = order[i] < revealed;
        return open ? (
          <span key={i} className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-base font-semibold text-emerald-500">{c.text}</span>
        ) : (
          <span key={i} aria-hidden="true" className="h-7 rounded-lg border-b-2 border-[var(--muted-foreground)] bg-[var(--layer-hover)]" style={{ width: `${Array.from(c.text).length + 0.6}em` }} />
        );
      })}
    </p>
  );
}

function Marked({ marks }: { marks: Mark[] }) {
  return (
    <p lang="ja" className="text-lg font-semibold leading-relaxed">
      {marks.map((m, i) => (
        <span key={i} className={m.ok === null ? "text-[var(--muted-foreground)]" : m.ok ? "text-emerald-500" : "rounded bg-red-500/15 text-red-500"}>
          {m.char}
        </span>
      ))}
    </p>
  );
}
