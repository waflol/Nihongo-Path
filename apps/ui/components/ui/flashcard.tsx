"use client";

import type { KeyboardEvent } from "react";
import { JaMarkup } from "@/components/learn/furigana";
import { GrammarBack, GrammarFront, type GrammarCardDetail } from "@/components/learn/grammar-card-faces";
import { KanjiBack, KanjiFront, kanjiSpeechText } from "@/components/learn/kanji-card-faces";
import { PosChips, displayFront } from "@/components/learn/reading-fields";
import { cx } from "@/lib/cx";
import { hasJaMarkup, jaMarkupSpeech } from "@/lib/grammar-markup";
import { hanViet } from "@/lib/han-viet";
import { useJapaneseSpeech } from "@/lib/japanese-speech";

export type FlashcardKind = "VOCAB" | "GRAMMAR" | "KANJI";
export type FlashcardGrade = "AGAIN" | "HARD" | "GOOD" | "EASY";

export interface FlashcardExample {
  sentence: string;
  translation?: string;
}

export interface FlashcardData {
  id?: string;
  kind?: FlashcardKind;
  front: string;
  back: string;
  reading?: string;
  image?: string;
  imageCredit?: string;
  partOfSpeech?: string;
  partsOfSpeech?: string[];
  note?: string;
  hanViet?: string;
  examples?: FlashcardExample[];
  grammarDetail?: GrammarCardDetail;
}

function SpeakerIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

/**
 * Pure presentational flashcard (VOCAB / GRAMMAR / KANJI) with 2-face flip,
 * local Web Speech pronunciation, optional Hán Việt / furigana / examples,
 * and keyboard Space/Enter flip (NP-118 / NP-119). Makes zero network calls.
 */
export function Flashcard({
  card,
  flipped,
  onFlip,
  startSide = "front",
  showReading = true,
  showFrontReading = false,
  showHanViet = true,
  showExamples = true,
  onReport,
  className,
}: {
  card: FlashcardData;
  flipped: boolean;
  onFlip: () => void;
  startSide?: "front" | "back";
  showReading?: boolean;
  /** Vocabulary: furigana on the term face (hidden by default; the answer face shows it unless showReading is off). */
  showFrontReading?: boolean;
  showHanViet?: boolean;
  showExamples?: boolean;
  onReport?: () => void;
  className?: string;
}) {
  const { supported, speak, speakingId } = useJapaneseSpeech();
  const isKanji = card.kind === "KANJI";
  const isGrammar = card.kind === "GRAMMAR";
  const term = displayFront(card.front, card.partOfSpeech);
  const reading = card.reading;
  const hv = card.hanViet || hanViet(term);
  const shownExamples = card.grammarDetail?.examples.length ? card.grammarDetail.examples : card.examples;
  const spoken = isKanji
    ? kanjiSpeechText(reading, card.front)
    : isGrammar
      ? jaMarkupSpeech(card.front)
      : reading || term;

  const faceClass =
    "absolute inset-0 overflow-y-auto rounded-2xl border p-5 sm:p-7 text-center shadow-[0_8px_24px_-12px_rgba(30,27,75,0.35)] ring-1 ring-black/5 [backface-visibility:hidden] [-webkit-backface-visibility:hidden]";

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement | null)?.closest("[data-speak]")) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      onFlip();
    }
  }

  const exampleList = showExamples && shownExamples && shownExamples.length > 0 && (
    <div className="mt-4 w-full max-w-md space-y-1.5 text-left">
      {shownExamples.map((ex, i) => (
        <div
          key={i}
          className="flex items-start gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
              Ví dụ{shownExamples.length > 1 ? ` ${i + 1}` : ""}
            </p>
            <p lang="ja" className="mt-0.5 break-words text-base leading-8 text-[var(--foreground)]">
              {hasJaMarkup(ex.sentence) ? (
                <JaMarkup text={ex.sentence} showReading={showReading} />
              ) : (
                ex.sentence
              )}
            </p>
            {ex.translation && (
              <p className="mt-0.5 break-words text-sm text-[var(--muted-foreground)]">{ex.translation}</p>
            )}
          </div>
          {supported && (
            <button
              type="button"
              data-speak
              tabIndex={flipped ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                speak(`example-${i}`, jaMarkupSpeech(ex.sentence));
              }}
              aria-label={`Phát âm câu ví dụ ${i + 1}`}
              title="Phát âm câu ví dụ"
              className={cx(
                "inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background-1)] text-[var(--primary)] transition hover:bg-[var(--layer-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]",
                speakingId === `example-${i}` && "animate-pulse",
              )}
            >
              <SpeakerIcon />
            </button>
          )}
        </div>
      ))}
    </div>
  );

  const termContent = (
    <div className="flex min-h-full flex-col items-center justify-center">
      <div className="text-center">
        {reading && (isKanji || isGrammar || startSide === "back" || showFrontReading) && (
          <p
            lang="ja"
            aria-hidden={!showReading}
            className={cx("mb-2 text-base text-white/80 sm:text-lg", !showReading && "invisible")}
          >
            {reading}
          </p>
        )}
        <p lang="ja" className="break-words text-4xl font-semibold text-white drop-shadow-sm sm:text-5xl">
          {hasJaMarkup(term) ? (
            <JaMarkup text={term} showReading={showReading} markClass="" rtClass="text-white/80" />
          ) : (
            term
          )}
        </p>
        {showHanViet && hv ? (
          <p className="mt-2 text-xs font-semibold tracking-[0.2em] text-white/75 sm:text-sm">{hv}</p>
        ) : null}
      </div>
      {card.partOfSpeech && (
        <div className="mt-3">
          <PosChips pos={card.partOfSpeech} parts={card.partsOfSpeech} />
        </div>
      )}
      <p className="mt-5 text-xs text-white/70">Nhấn Space / bấm vào thẻ để lật</p>
    </div>
  );

  const meaningContent = (
    <div className="flex min-h-full flex-col items-center justify-center">
      {card.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={card.image}
          alt=""
          title={card.imageCredit || undefined}
          className="mb-3 max-h-32 w-auto max-w-full rounded-xl object-contain sm:max-h-36"
        />
      )}
      {card.partOfSpeech && (
        <div className="mb-2">
          <PosChips pos={card.partOfSpeech} parts={card.partsOfSpeech} />
        </div>
      )}
      {/* The answer face reveals the reading; when this face is the question (startSide "back") it would give the answer away. */}
      {reading && showReading && !isKanji && !isGrammar && startSide === "front" && (
        <p lang="ja" className="mb-1 text-lg text-[var(--primary)] sm:text-xl">
          {reading}
        </p>
      )}
      <p className="break-words text-2xl font-semibold text-[var(--foreground)] sm:text-3xl">{card.back}</p>
      {card.note && (
        <p lang="ja" className="mt-1 text-sm text-[var(--muted-foreground)]">
          Đồng nghĩa: {card.note}
        </p>
      )}
      {exampleList}
      <p className="mt-5 text-xs text-[var(--muted-foreground)]">Nhấn Space / bấm vào thẻ để lật</p>
    </div>
  );

  const termPlate = {
    tone: "border-transparent bg-gradient-to-br from-[var(--primary-500)] via-[var(--primary-600)] to-[var(--primary-800)] dark:from-[var(--primary-700)] dark:via-[var(--primary-800)] dark:to-[var(--primary-950)]",
    content: isKanji ? (
      <KanjiFront char={card.front} />
    ) : isGrammar ? (
      <GrammarFront pattern={card.front} showReading={showReading} />
    ) : (
      termContent
    ),
  };

  const meaningPlate = {
    tone: "border-[color-mix(in_srgb,var(--primary)_22%,var(--border))] bg-gradient-to-b from-[var(--background)] to-[color-mix(in_srgb,var(--primary-100)_45%,var(--background))] dark:to-[color-mix(in_srgb,var(--primary-900)_35%,var(--background))]",
    content: isKanji ? (
      <KanjiBack hanViet={hv} reading={reading} />
    ) : isGrammar ? (
      <GrammarBack
        meaning={card.back}
        detail={card.grammarDetail}
        showReading={showReading}
        examples={exampleList}
      />
    ) : (
      meaningContent
    ),
  };

  const plates = startSide === "front" ? [termPlate, meaningPlate] : [meaningPlate, termPlate];

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onFlip}
      onKeyDown={handleKeyDown}
      aria-pressed={flipped}
      aria-label={flipped ? "Hiện mặt câu hỏi" : "Hiện mặt đáp án"}
      className={cx(
        "animate-card-in relative block w-full cursor-pointer rounded-2xl text-center",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-focus)]",
        isGrammar ? "h-[clamp(16rem,calc(100svh-24rem),26rem)]" : "h-64 sm:h-72",
        className,
      )}
      style={{ perspective: "1400px" }}
    >
      <div
        className="relative h-full w-full transition-transform duration-[700ms] ease-[cubic-bezier(0.34,1.2,0.4,1)] motion-reduce:duration-0"
        style={{
          transformStyle: "preserve-3d",
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
      >
        <div aria-hidden={flipped} className={cx(faceClass, plates[0].tone)}>
          {plates[0].content}
        </div>
        <div
          aria-hidden={!flipped}
          className={cx(faceClass, plates[1].tone)}
          style={{ transform: "rotateY(180deg)" }}
        >
          {plates[1].content}
        </div>
      </div>

      {onReport && (
        <button
          type="button"
          data-speak
          onClick={(e) => {
            e.stopPropagation();
            onReport();
          }}
          aria-label="Báo lỗi thẻ"
          title="Báo lỗi / góp ý sửa thẻ này"
          className="absolute left-3 top-3 z-10 inline-flex size-7 items-center justify-center rounded-full border border-white/40 bg-white/85 text-[var(--muted-foreground)] shadow-sm transition hover:bg-white hover:text-[var(--foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 22V4M4 4h13l-2 4 2 4H4" />
          </svg>
        </button>
      )}

      {supported && (
        <button
          type="button"
          data-speak
          onClick={(e) => {
            e.stopPropagation();
            speak("term", spoken);
          }}
          aria-label="Phát âm thanh"
          title="Phát âm (tiếng Nhật)"
          className={cx(
            "absolute right-3 top-3 z-10 inline-flex size-9 items-center justify-center rounded-full border border-white/40 bg-white/90 text-[var(--primary)] shadow-sm transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]",
            speakingId === "term" && "animate-pulse",
          )}
        >
          <SpeakerIcon />
        </button>
      )}
    </div>
  );
}

const GRADE_ITEMS: {
  key: string;
  grade: FlashcardGrade;
  label: string;
  hint: string;
  tone: string;
}[] = [
  {
    key: "0",
    grade: "AGAIN",
    label: "Quên",
    hint: "Chưa thuộc — học lại sau 10 phút",
    tone: "border-[color-mix(in_srgb,var(--destructive)_40%,transparent)] bg-[color-mix(in_srgb,var(--destructive)_10%,transparent)] text-[var(--destructive)] hover:bg-[color-mix(in_srgb,var(--destructive)_18%,transparent)]",
  },
  {
    key: "1",
    grade: "HARD",
    label: "Khó",
    hint: "Nhớ được, nhưng còn lâu",
    tone: "border-[color-mix(in_srgb,var(--warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--warning)_10%,transparent)] text-[var(--warning)] hover:bg-[color-mix(in_srgb,var(--warning)_18%,transparent)]",
  },
  {
    key: "2",
    grade: "GOOD",
    label: "Tốt",
    hint: "Nhớ bình thường",
    tone: "border-[color-mix(in_srgb,var(--success)_40%,transparent)] bg-[color-mix(in_srgb,var(--success)_10%,transparent)] text-[var(--success)] hover:bg-[color-mix(in_srgb,var(--success)_18%,transparent)]",
  },
  {
    key: "3",
    grade: "EASY",
    label: "Thuộc",
    hint: "Nhớ chắc, khoảng cách dài hơn",
    tone: "border-[color-mix(in_srgb,var(--primary)_40%,transparent)] bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary-700)] dark:text-[var(--primary)] hover:bg-[color-mix(in_srgb,var(--primary)_18%,transparent)]",
  },
];

/** Four FSRS recall-grade buttons (Quên / Khó / Tốt / Thuộc) using semantic tokens. */
export function FlashcardGradeBar({
  onGrade,
  intervals,
  disabled = false,
  className,
}: {
  onGrade: (grade: FlashcardGrade) => void;
  intervals?: Partial<Record<FlashcardGrade, string>>;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("grid grid-cols-4 gap-1.5 sm:gap-2", className)}>
      {GRADE_ITEMS.map((g) => (
        <button
          key={g.grade}
          type="button"
          disabled={disabled}
          title={g.hint}
          onClick={() => onGrade(g.grade)}
          className={cx(
            "flex flex-col items-center rounded-lg border px-1.5 py-2 text-sm font-semibold transition-colors sm:px-3 sm:py-2.5 sm:text-base",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]",
            "disabled:cursor-not-allowed disabled:opacity-50",
            g.tone,
          )}
        >
          <span>
            <span className="mr-1 text-xs opacity-70 max-sm:hidden">{g.key}</span>
            {g.label}
          </span>
          {intervals?.[g.grade] && (
            <span className="mt-0.5 text-[11px] font-normal opacity-80">{intervals[g.grade]}</span>
          )}
        </button>
      ))}
    </div>
  );
}
