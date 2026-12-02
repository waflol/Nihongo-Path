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
const TURN_SIZES = [1, 2, 3];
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

/** Instant client-side chunking while `/chunks` is loading on slow networks. */
function fallbackChunks(text: string): SubtitleChunk[] {
  return text
    .split(/([、。！？!?,.\s「」『』（）()・…]+)/)
    .filter(Boolean)
    .map((part) => ({
      text: part,
      kind: /[\p{L}\p{N}]/u.test(part) ? "word" : "symbol",
    }));
}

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
  const [slotValues, setSlotValues] = useState<string[]>([]);
  const [result, setResult] = useState<DictationResult | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [answer, setAnswer] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [turnSize, setTurnSize] = useState(1);
  const [playing, setPlaying] = useState(false);

  const mediaRef = useRef<MediaLike | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const slotRefs = useRef<(HTMLInputElement | null)[]>([]);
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

  const from = idx;
  const to = Math.min(last, idx + turnSize - 1);
  const turnSegs = segs.slice(from, to + 1);
  const targetText = turnSegs.map((s) => s.text).join("");
  const targetTranslation = turnSegs.map((s) => s.translation).filter(Boolean).join(" ");

  /** Play sentence(s) starting at `i` from its start; it stops by itself at the turn's end. */
  const play = useCallback(
    (i: number, rate: number, size = turnSize) => {
      const s = segs[i];
      if (!s) return;
      if (!timed) {
        const text = segs.slice(i, Math.min(last, i + size - 1) + 1).map((x) => x.text).join(" ");
        setPlaying(speakJapaneseOnce(text, 0.9 * rate, () => setPlaying(false)));
        return;
      }
      const media = mediaRef.current;
      if (!media) return;
      media.playbackRate = rate;
      media.currentTime = (s.startMs ?? 0) / 1000;
      void media.play().catch(() => setPlaying(false));
    },
    [segs, timed, turnSize, last],
  );

  useEffect(() => {
    if (!timed || !playing) return;
    let raf = 0;
    const tick = () => {
      const media = mediaRef.current;
      const end = segs[to]?.endMs ?? 0;
      if (media && !media.paused && !media.seeking && media.currentTime * 1000 >= end - EARLY_MS) media.pause();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [timed, playing, segs, to]);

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
    setSlotValues([]);
    setResult(null);
    setRevealed(0);
    setAnswer(false);
    store({ idx: next });
    play(next, speed);
    setTimeout(() => (slotRefs.current.find(Boolean) ?? inputRef.current)?.focus(), 0);
  };

  const serverChunks =
    chunks &&
    turnSegs.length > 0 &&
    turnSegs.every((s, k) => chunks[from + k] && chunks[from + k].map((c) => c.text).join("") === s.text)
      ? turnSegs.flatMap((_, k) => chunks[from + k])
      : undefined;
  const lineChunks = serverChunks ?? (targetText ? fallbackChunks(targetText) : undefined);
  /** The whole turn in kana, from the lesson or from its words. */
  const reading =
    (turnSegs.every((s) => s.reading) ? turnSegs.map((s) => s.reading).join(" ") : undefined) ||
    lineChunks?.map((c) => c.reading ?? c.text).join("");

  const assembledTyped = lineChunks
    ? (() => {
        let wordIdx = 0;
        return lineChunks
          .map((c) => {
            if (!isWord(c)) return c.text;
            const w = wordIdx++;
            return w < revealed ? c.text : (slotValues[w] ?? "");
          })
          .join("");
      })()
    : typed;

  const check = () => {
    if (!targetText || !assembledTyped.trim()) return;
    const r = checkDictation(assembledTyped, targetText, reading);
    setResult(r);
    if (r.correct) {
      const next = [...done];
      let changed = false;
      for (let i = from; i <= to; i++) {
        if (!next.includes(i)) {
          next.push(i);
          changed = true;
        }
      }
      if (changed) {
        setDone(next);
        store({ done: next });
      }
    }
  };

  // Typing with nothing focused goes to the answer box.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.key.length !== 1 || ev.key === " ") return;
      if ((ev.target as HTMLElement | null)?.closest?.("button, a, input, textarea, select, [contenteditable='true']")) return;
      (slotRefs.current.find(Boolean) ?? inputRef.current)?.focus();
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

  if (turnSegs.length === 0) return <p className="py-20 text-center text-sm text-[var(--muted-foreground)]">Bài này chưa có câu nào.</p>;

  const words = lineChunks?.filter(isWord).length ?? 0;
  const solved = !!result?.correct;

  return (
    <main className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-6" onPointerUp={dropFocus}>
      <ShadowingHeader lesson={lesson} tabs={tabs} />

      <div className="mt-3 flex items-center gap-3 text-xs tabular-nums text-[var(--muted-foreground)]">
        <span>{from === to ? `Câu ${from + 1}` : `Câu ${from + 1}–${to + 1}`}/{segs.length}</span>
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
          <button type="button" className={roundButton} aria-label="Câu trước" disabled={idx === 0} onClick={() => go(idx - turnSize)}>
            <ShadowIcon name="prev" />
          </button>
          <button
            type="button"
            onClick={() => play(idx, speed)}
            className="flex h-12 items-center gap-2 rounded-full bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-foreground)] shadow-lg transition hover:scale-105"
          >
            <ShadowIcon name={playing ? "headphones" : "play"} className="size-4" />
            {playing ? "Đang phát…" : turnSize === 1 ? "Nghe câu này" : `Nghe ${turnSegs.length} câu`}
          </button>
          <button type="button" className={roundButton} aria-label="Câu sau" disabled={to >= last} onClick={() => go(to + 1)}>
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
          <div role="group" aria-label="Số câu mỗi lượt" className="flex items-center gap-0.5 rounded-full border border-white/20 p-0.5 text-xs">
            {TURN_SIZES.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={turnSize === n}
                onClick={() => {
                  setTurnSize(n);
                  setTyped("");
                  setSlotValues([]);
                  setResult(null);
                  setRevealed(0);
                  setAnswer(false);
                }}
                className={`rounded-full px-2.5 py-1 font-medium transition ${
                  turnSize === n ? "bg-white text-slate-900" : "text-slate-300 hover:bg-white/10"
                }`}
              >
                {n} câu
              </button>
            ))}
          </div>
        </div>
        {timed && lesson.source.kind === "youtube" && (
          <p className="pb-2 text-center text-[11px] text-slate-500">Video có chữ in sẵn? Ẩn hình để chỉ nghe tiếng.</p>
        )}
      </div>

      <div
        onClick={(e) => {
          // The blanks look like places to type: a click anywhere on the card goes to the box.
          if (!(e.target as HTMLElement).closest("button, input, textarea, a")) {
            (slotRefs.current.find(Boolean) ?? inputRef.current)?.focus();
          }
        }}
        className={`mt-4 cursor-text rounded-3xl border-2 bg-[var(--background-1)] p-4 transition ${
          solved ? "border-emerald-500" : result ? "border-amber-500" : "border-[var(--border)] focus-within:border-[var(--primary)]"
        }`}
      >
        {/* Blanks: inline editable inputs per word, or fallback textarea when chunks unavailable. */}
        {lineChunks ? (
          <Blanks
            chunks={lineChunks}
            revealed={revealed}
            showAll={answer || solved}
            solved={solved}
            checked={result !== null}
            values={slotValues}
            slotRefs={slotRefs}
            onChange={(wordIdx, val) => {
              setSlotValues((prev) => {
                const next = [...prev];
                next[wordIdx] = val;
                return next;
              });
              setResult(null);
            }}
            onCheck={check}
            onNext={() => go(to + 1)}
          />
        ) : (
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
              if (solved) go(to + 1);
              else check();
            }}
            className="mt-3 block min-h-24 w-full resize-y rounded-2xl border-2 border-[var(--border)] bg-[var(--layer-hover)] px-4 py-3 text-xl font-semibold leading-relaxed text-[var(--foreground)] outline-none transition placeholder:text-sm placeholder:font-normal placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary)]"
          />
        )}

        {result && (
          <div role="status" className="mt-3 space-y-2 border-t border-[var(--border)] pt-3 text-center">
            <p className={`text-sm font-bold ${solved ? "text-emerald-500" : "text-amber-500"}`}>
              {solved ? "✓ Chính xác!" : `Đúng ${result.score}% — ${result.typed.some((m) => m.ok === false) ? "nghe lại và sửa chỗ đỏ" : "còn thiếu chữ, nghe lại nhé"}`}
            </p>
            {!solved && !lineChunks && <Marked marks={result.typed} />}
          </div>
        )}

        {(answer || solved) && (
          <div className="mt-3 space-y-1 border-t border-[var(--border)] pt-3 text-center">
            {result && !solved ? <Marked marks={result.target} /> : !lineChunks && <p lang="ja" className="text-lg font-semibold text-[var(--foreground)]">{targetText}</p>}
            {reading && reading !== targetText && <p lang="ja" className="text-xs text-[var(--muted-foreground)]">{reading}</p>}
            {targetTranslation && <p className="text-sm text-[var(--muted-foreground)]">{targetTranslation}</p>}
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
            <button type="button" className="rounded-full bg-emerald-600 px-6 py-2 text-sm font-semibold text-white disabled:opacity-40" disabled={to >= last} onClick={() => go(to + 1)}>
              Câu tiếp (Enter) →
            </button>
          ) : (
            <button
              type="button"
              className="rounded-full bg-[var(--primary)] px-6 py-2 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-40"
              disabled={!assembledTyped.trim()}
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

function Blanks({
  chunks,
  revealed,
  showAll = false,
  solved = false,
  checked = false,
  values,
  slotRefs,
  onChange,
  onCheck,
  onNext,
}: {
  chunks: SubtitleChunk[];
  revealed: number;
  showAll?: boolean;
  solved?: boolean;
  checked?: boolean;
  values: string[];
  slotRefs: React.MutableRefObject<(HTMLInputElement | null)[]>;
  onChange: (wordIdx: number, val: string) => void;
  onCheck: () => void;
  onNext: () => void;
}) {
  // How many words come before each piece, so the first `revealed` words open.
  const order = chunks.map((_, i) => chunks.slice(0, i).filter(isWord).length);
  return (
    <p lang="ja" aria-label="Khung câu" className="flex flex-wrap items-end justify-center gap-1.5 py-2">
      {chunks.map((c, i) => {
        if (!isWord(c)) return <span key={i} className="text-[var(--muted-foreground)]">{c.text}</span>;
        const wordIdx = order[i];
        const open = showAll || wordIdx < revealed;
        if (open) {
          return (
            <span
              key={i}
              className={`rounded-lg border-b-2 px-2 py-0.5 text-lg font-semibold ${
                solved || wordIdx < revealed
                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-500"
                  : "border-[var(--primary)] bg-[var(--primary)]/15 text-[var(--foreground)]"
              }`}
            >
              {c.text}
            </span>
          );
        }
        const val = values[wordIdx] ?? "";
        const widthCh = Math.max(Array.from(c.text).length, Array.from(val).length) + 1.2;
        const slotTone = !checked
          ? "border-[var(--muted-foreground)] bg-[var(--layer-hover)] text-[var(--foreground)] focus:border-[var(--primary)] focus:bg-[var(--background)]"
          : val.trim() && checkDictation(val, c.text, c.reading).correct
            ? "border-emerald-500 bg-emerald-500/10 text-emerald-500"
            : "border-red-500 bg-red-500/10 text-red-500";
        return (
          <input
            key={i}
            ref={(el) => {
              slotRefs.current[wordIdx] = el;
            }}
            type="text"
            lang="ja"
            value={val}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label={`Từ thứ ${wordIdx + 1}`}
            onChange={(e) => onChange(wordIdx, e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (solved) onNext();
                else onCheck();
              } else if (e.key === "Backspace" && !val && wordIdx > 0) {
                for (let prev = wordIdx - 1; prev >= 0; prev--) {
                  if (slotRefs.current[prev]) {
                    e.preventDefault();
                    slotRefs.current[prev]?.focus();
                    break;
                  }
                }
              }
            }}
            style={{ width: `${widthCh}em` }}
            className={`h-8 rounded-lg border-b-2 px-1.5 text-center text-lg font-semibold outline-none transition ${slotTone}`}
          />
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
