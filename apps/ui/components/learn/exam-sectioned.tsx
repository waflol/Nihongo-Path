"use client";

import { useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { FormattedText, PassageText, stripFormat } from "../rich-text";
import { type StarControls, starParts, StarSentence } from "../star-sentence";
import { ExplainView } from "@/components/explain-view";
import { audioSrc, imageSrc, type ExamResult, type ExamSit, type SitQuestion, type Stimulus, type Verdict } from "./exam-types";

/**
 * JLPT sectional sitting (NP-409): tabs per part (文字・語彙 / 文法 / 読解 / 聴解),
 * every question of the active part on one page grouped by 問題 type, shared
 * passages beside their questions (collapsible on mobile), and a side panel
 * with the clock, submit and a number grid grouped by type. Layout only — the
 * server owns deadlines and grading.
 */

export const SECTION_TITLES: Record<string, string> = {
  vocab: "文字・語彙",
  grammar: "文法",
  reading: "読解",
  listening: "聴解",
  // Parts of a real paper (JLPT structure): the key is the part, the title as printed on it.
  "language-reading": "言語知識（文字・語彙・文法）・読解",
  language: "言語知識（文字・語彙）",
  "grammar-reading": "言語知識（文法）・読解",
};

export const MONDAI_LABELS: Record<string, string> = {
  "kanji-reading": "Cách đọc kanji",
  orthography: "Cách viết kanji",
  "word-formation": "Cấu tạo từ",
  context: "Biểu hiện từ",
  paraphrase: "Đồng nghĩa",
  usage: "Cách dùng từ",
  "grammar-form": "Dạng ngữ pháp",
  "star-order": "Sắp xếp câu ★",
  "text-grammar": "Ngữ pháp theo đoạn văn",
  "reading-short": "Đoạn văn ngắn",
  "reading-mid": "Đoạn văn trung bình",
  "reading-long": "Đoạn văn dài",
  "reading-integrated": "Đọc hiểu tổng hợp",
  "reading-thematic": "Đọc hiểu chủ đề",
  "info-retrieval": "Tìm thông tin",
  listening: "Nghe hiểu",
  "listening-task": "Nghe hiểu chủ đề (課題理解)",
  "listening-point": "Nghe hiểu điểm chính (ポイント理解)",
  "listening-summary": "Nghe hiểu khái quát (概要理解)",
  "listening-utterance": "Diễn đạt bằng lời (発話表現)",
  "listening-quick": "Phản xạ nhanh (即時応答)",
  "listening-integrated": "Nghe hiểu tổng hợp (統合理解)",
};

/** Each part of the paper has its own colour: tab, 問題 frame and answered questions. */
export const SECTION_COLORS: Record<string, string> = {
  vocab: "var(--primary)",
  grammar: "var(--success)",
  reading: "var(--warning)",
  listening: "#0ea5e9",
  "language-reading": "var(--primary)",
  language: "var(--primary)",
  "grammar-reading": "var(--success)",
};
const sectionColor = (key: string) => SECTION_COLORS[key] ?? "var(--primary)";

const CHOOSE = "1・2・3・4から一つ選びなさい。";
const READ_AND_ANSWER = `次の文章を読んで、後の問いに答えなさい。答えは、${CHOOSE.replace("から一つ選びなさい。", "から最もよいものを一つ選びなさい。")}`;
const HEAR = "問題用紙の1から4の中から、最もよいものを一つ選んでください。";

/**
 * The printed instruction of each 問題 type (the paper's wording), used when the
 * question does not carry its own `sub`, so every group reads like the real exam.
 */
export const MONDAI_INSTRUCTIONS: Record<string, string> = {
  "kanji-reading": `＿＿＿の言葉の読み方として最もよいものを、${CHOOSE}`,
  orthography: `＿＿＿の言葉を漢字で書くとき、最もよいものを、${CHOOSE}`,
  "word-formation": `（　　）に入れるのに最もよいものを、${CHOOSE}`,
  context: `（　　）に入れるのに最もよいものを、${CHOOSE}`,
  paraphrase: `＿＿＿の言葉に意味が最も近いものを、${CHOOSE}`,
  usage: `次の言葉の使い方として最もよいものを、${CHOOSE}`,
  "grammar-form": `次の文の（　　）に入れるのに最もよいものを、${CHOOSE}`,
  "star-order": `次の文の ★ に入る最もよいものを、${CHOOSE}`,
  "text-grammar": `次の文章を読んで、文章全体の内容を考えて、（　　）に入れるのに最もよいものを、${CHOOSE}`,
  "reading-short": READ_AND_ANSWER,
  "reading-mid": READ_AND_ANSWER,
  "reading-long": READ_AND_ANSWER,
  "reading-integrated": READ_AND_ANSWER,
  "reading-thematic": READ_AND_ANSWER,
  "info-retrieval": `次のページを読んで、下の問いに答えなさい。答えは、1・2・3・4から最もよいものを一つ選びなさい。`,
  listening: `まず質問を聞いてください。それから話を聞いて、${HEAR}`,
  "listening-task": `まず質問を聞いてください。それから話を聞いて、${HEAR}`,
  "listening-point": `まず質問を聞いてください。そのあと、問題用紙の選択肢を読んでください。読む時間があります。それから話を聞いて、${HEAR}`,
  "listening-summary": `この問題は、全体としてどんな内容かを聞く問題です。話の前に質問はありません。まず話を聞いてください。それから、質問と選択肢を聞いて、${HEAR}`,
  "listening-utterance": "問題用紙の絵を見ながら質問を聞いてください。矢印（→）の人は何と言いますか。1から3の中から、最もよいものを一つ選んでください。",
  "listening-quick": "まず文を聞いてください。それから、それに対する返事を聞いて、1から3の中から、最もよいものを一つ選んでください。",
  "listening-integrated": `長い話を聞きます。質問を聞いて、${HEAR}`,
};

/** The question's own instruction when it has one, else the printed wording of its 問題 type. */
export const mondaiInstruction = (m?: string, sub?: string): string | undefined =>
  sub?.trim() || (m ? MONDAI_INSTRUCTIONS[m] : undefined);

const isListening = (m?: string) => m === "listening" || !!m?.startsWith("listening-");
/** An option that is only heard is stored as its own number: show just the number. */
const isHeardOption = (text: string, i: number) => text.trim() === String(i + 1);

// Always the Japanese name of the part; a payload title only names parts this file does not know.
const sectionTitle = (key: string, title?: string) => SECTION_TITLES[key] ?? title ?? key;
export const mondaiLabel = (m?: string) => (m ? (MONDAI_LABELS[m] ?? m) : "Câu hỏi");
const sectionOf = (q: SitQuestion) => q.sectionKey ?? q.section ?? "vocab";

function fmtClock(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = String(Math.floor((t % 3600) / 60)).padStart(2, "0");
  const s = String(t % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

/** Consecutive questions of one 問題 type (and one passage) form a group. */
interface Group {
  key: string;
  mondai?: string;
  stimulusId?: string;
  items: { q: SitQuestion; no: number }[];
}

export function groupQuestions(questions: SitQuestion[], numberOf: Map<string, number>): Group[] {
  const groups: Group[] = [];
  for (const q of questions) {
    const last = groups[groups.length - 1];
    if (last && last.mondai === q.mondai && last.stimulusId === q.stimulusId) {
      last.items.push({ q, no: numberOf.get(q.qid) ?? 0 });
    } else {
      groups.push({
        key: `${q.mondai ?? "x"}:${q.stimulusId ?? ""}:${q.qid}`,
        mondai: q.mondai,
        stimulusId: q.stimulusId,
        items: [{ q, no: numberOf.get(q.qid) ?? 0 }],
      });
    }
  }
  return groups;
}

export function PassageView({ s }: { s: Stimulus }) {
  return (
    <div className="space-y-4 text-[17px] leading-9 tracking-[0.02em] text-[var(--foreground)]" lang="ja">
      {s.title && (
        <p className="border-b border-[var(--border)] pb-3 text-center text-base font-bold leading-8">
          <FormattedText text={s.title} />
        </p>
      )}
      {s.audio || s.audioUrl ? (
        <audio controls preload="none" src={s.audio ? audioSrc(s.audio) : s.audioUrl} className="w-full" />
      ) : s.kind === "listening" ? (
        <p className="rounded-lg bg-[var(--layer)] px-3 py-2 text-sm text-[var(--muted-foreground)]" lang="vi">
          Âm thanh của câu này chưa có (phần media đang chờ).
        </p>
      ) : null}
      {s.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={s.imageUrl} alt="" className="mx-auto max-h-96 w-auto max-w-full" />
      )}
      {s.body && <PassageText text={s.body} />}
      {s.bodyB && <PassageText text={s.bodyB} className="border-t border-dashed border-[var(--border)] pt-5" />}
      {s.notes && (
        <p className="whitespace-pre-wrap rounded-lg bg-[var(--layer)] px-3 py-2 text-sm leading-7 text-[var(--muted-foreground)]">
          <FormattedText text={s.notes} />
        </p>
      )}
    </div>
  );
}

export function QuestionCard({
  q,
  no,
  picked,
  flagged,
  onPick,
  onFlag,
  verdict,
  disabled,
  footer,
}: {
  q: SitQuestion;
  no: number;
  picked: number | null | undefined;
  flagged?: boolean;
  onPick: (idx: number | null) => void;
  /** Absent: no flag button (practice). */
  onFlag?: () => void;
  /** Set once checked: the card is locked and shows what was right. */
  verdict?: Verdict;
  disabled?: boolean;
  footer?: ReactNode;
}) {
  const parts = q.mondai === "star-order" ? starParts(q.prompt) : null;
  const star = verdict ? null : parts;
  // Options only heard (or numbered on the picture) are just their numbers: one row of buttons.
  const heardOnly = isListening(q.mondai) && q.options.every((o, i) => isHeardOption(o, i));
  const shortOptions = !heardOnly && q.options.every((o) => stripFormat(o).length <= 12);
  const choices = (controls?: StarControls) => (
    <div
      role="radiogroup"
      aria-label={`Câu ${no}`}
      className={`mt-4 grid gap-2.5 ${heardOnly ? "grid-cols-3 sm:grid-cols-4" : shortOptions ? "sm:grid-cols-2" : ""}`}
    >
      {q.options.map((opt, idx) => {
        const on = picked === idx;
        const right = verdict && idx === verdict.correctIndex;
        const wrong = verdict && on && !right;
        return (
          <button
            key={idx}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled || !!verdict}
            onClick={() => (controls ? controls.place(idx) : onPick(idx))}
            {...controls?.drag(idx)}
            className={
              "flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[16px] leading-7 transition-colors " +
              (right
                ? "border-[#16a34a] bg-[color-mix(in_srgb,#16a34a_12%,transparent)] ring-1 ring-[#16a34a]"
                : wrong
                  ? "border-[#dc2626] bg-[color-mix(in_srgb,#dc2626_12%,transparent)] ring-1 ring-[#dc2626]"
                  : on
                    ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] ring-1 ring-[var(--primary)]"
                    : `border-[var(--border)] bg-[var(--background)] ${verdict ? "" : "hover:bg-[var(--layer-hover)]"}`)
            }
          >
            <span
              className={
                "inline-flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors " +
                (on ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]" : "border-[var(--border)] text-[var(--muted-foreground)]")
              }
            >
              {idx + 1}
            </span>
            {isHeardOption(opt, idx) && isListening(q.mondai) ? (
              <span className="min-w-0 flex-1" />
            ) : (
              <span
                className={"min-w-0 flex-1 break-words " + (controls ? "font-medium" : "")}
                lang="ja"
              >
                <FormattedText text={opt} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
  return (
    <article
      id={`q-${q.qid}`}
      className={
        "scroll-mt-4 rounded-2xl border border-l-4 bg-[var(--background-1)] p-4 shadow-sm sm:p-5 " +
        // `--sec` is the colour of the part being sat; practice sets none and keeps the primary colour.
        (picked != null ? "border-[var(--border)] border-l-[var(--sec,var(--primary))]" : "border-[var(--border)] border-l-[var(--border)]")
      }
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--muted-foreground)]">
          <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-[var(--foreground)] px-2 text-sm font-bold tabular-nums text-[var(--background)]">
            {no}
          </span>
        </h3>
        {verdict && (
          <p role="status" className={`text-sm font-semibold ${verdict.correct ? "text-[#16a34a]" : "text-[#dc2626]"}`}>
            {verdict.correct ? "Đúng" : `Sai — đáp án ${verdict.correctIndex + 1}`}
          </p>
        )}
        {onFlag && <button
          type="button"
          aria-pressed={flagged}
          aria-label={flagged ? "Bỏ đánh dấu câu này" : "Đánh dấu câu này"}
          onClick={onFlag}
          className={
            "inline-flex size-8 items-center justify-center rounded-full text-sm transition-colors " +
            (flagged ? "bg-[#f59e0b] text-white" : "text-[var(--muted-foreground)] hover:bg-[var(--layer)] hover:text-[var(--foreground)]")
          }
        >
          ⚑
        </button>}
      </div>
      {!star && (
        <p className="mt-3 break-words text-[18px] font-medium leading-8 text-[var(--foreground)]" lang="ja">
          <FormattedText text={q.prompt} />
        </p>
      )}
      {q.sub && <p className="mt-1 text-sm text-[var(--muted-foreground)]">{q.sub}</p>}
      {q.audio ? (
        <audio controls preload="none" src={audioSrc(q.audio)} className="mt-3 w-full" />
      ) : isListening(q.mondai) && !q.stimulusId ? (
        <p className="mt-3 rounded-lg bg-[var(--layer)] px-3 py-2 text-sm text-[var(--muted-foreground)]">
          Âm thanh của câu này chưa có.
        </p>
      ) : null}
      {q.image && (
        // eslint-disable-next-line @next/next/no-img-element -- a same-origin API picture, not a static asset
        <img src={imageSrc(q.image)} alt={`Hình của câu ${no}`} className="mt-3 h-auto max-h-96 w-auto max-w-full rounded-lg bg-white" />
      )}
      {star ? (
        <div className="mt-3 text-lg text-[var(--foreground)]">
          <StarSentence parts={star} options={q.options} picked={picked ?? null} onPick={onPick}>
            {(controls) => choices(controls)}
          </StarSentence>
          <p className="mt-2 text-sm text-[var(--muted-foreground)]">Bấm hoặc kéo từng cụm vào các ô; cụm nằm ở ô ★ là đáp án của bạn.</p>
        </div>
      ) : (
        choices()
      )}
      {verdict?.explain && (
        <ExplainView text={verdict.explain} className="mt-3" />
      )}
      {footer}
    </article>
  );
}

/** Floating "back to top" button, shown once the page is scrolled down. */
function ScrollTopButton() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 400);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!show) return null;
  return (
    <button
      type="button"
      aria-label="Lên đầu trang"
      title="Lên đầu trang"
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className="fixed right-4 bottom-24 z-40 inline-flex size-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background-1)] text-lg text-[var(--foreground)] shadow-lg transition-colors hover:bg-[var(--layer-hover)] lg:right-6 lg:bottom-6"
    >
      ↑
    </button>
  );
}

export function SectionedSitting({
  sit,
  now,
  remaining,
  answers,
  setAnswers,
  flagged,
  toggleFlag,
  busy,
  saveState,
  onSubmit,
}: {
  sit: ExamSit;
  now: number;
  remaining: number;
  answers: Record<string, number | null>;
  setAnswers: Dispatch<SetStateAction<Record<string, number | null>>>;
  flagged: string[];
  toggleFlag: (qid: string) => void;
  busy: boolean;
  saveState: "idle" | "saving" | "saved" | "error";
  onSubmit: () => void;
}) {
  const sections = useMemo(() => sit.sections ?? [], [sit.sections]);
  const stimuli = useMemo(() => new Map((sit.stimuli ?? []).map((s) => [s.id, s])), [sit.stimuli]);

  // Whole-paper numbering in served order (matches the printed 問題用紙).
  const numberOf = useMemo(() => new Map(sit.questions.map((q, i) => [q.qid, i + 1])), [sit.questions]);
  const bySection = useMemo(() => {
    const m = new Map<string, SitQuestion[]>();
    for (const sec of sections) m.set(sec.key, []);
    for (const q of sit.questions) {
      const k = sectionOf(q);
      (m.get(k) ?? m.set(k, []).get(k)!).push(q);
    }
    return m;
  }, [sit.questions, sections]);

  // Start on the first part whose cumulative deadline has not passed.
  const [active, setActive] = useState(
    () => sections.find((s) => s.deadlineMs === null || s.deadlineMs > Date.now())?.key ?? sections[0]?.key ?? "",
  );
  const [panelOpen, setPanelOpen] = useState(false);

  const answered = (qid: string) => answers[qid] !== null && answers[qid] !== undefined;
  const answeredCount = sit.questions.filter((q) => answered(q.qid)).length;
  const activeSec = sections.find((s) => s.key === active);
  const secRemaining = activeSec?.deadlineMs ? Math.max(0, activeSec.deadlineMs - now) : null;
  const groups = groupQuestions(bySection.get(active) ?? [], numberOf);

  function jump(q: SitQuestion) {
    const target = sectionOf(q);
    if (target !== active) setActive(target);
    setPanelOpen(false);
    // Wait a frame so the target part has rendered before scrolling.
    requestAnimationFrame(() =>
      document.getElementById(`q-${q.qid}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  const clock = sit.deadlineMs ? fmtClock(remaining) : "∞";
  const urgent = !!sit.deadlineMs && remaining <= 5 * 60_000;

  const grid = (
    <nav aria-label="Điều hướng câu hỏi" className="space-y-4 lg:space-y-1.5">
      {sections.map((sec) => {
        const qs = bySection.get(sec.key) ?? [];
        if (qs.length === 0) return null;
        const subs = groupQuestions(qs, numberOf);
        // Merge same-type groups so a passage-per-group still shows one label.
        const byType: { mondai?: string; qs: SitQuestion[] }[] = [];
        for (const g of subs) {
          const last = byType[byType.length - 1];
          if (last && last.mondai === g.mondai) last.qs.push(...g.items.map((i) => i.q));
          else byType.push({ mondai: g.mondai, qs: g.items.map((i) => i.q) });
        }
        return (
          <div key={sec.key}>
            <p className={"text-sm font-semibold " + (sec.key === active ? "text-[var(--primary)]" : "text-[var(--foreground)]")}>
              {sectionTitle(sec.key, sec.title)}
            </p>
            {byType.map((t, i) => (
              <div key={i} className="mt-2 lg:mt-1">
                <p className="text-xs text-[var(--muted-foreground)] lg:text-[10px] lg:leading-3">{mondaiLabel(t.mondai)}</p>
                <div className="mt-1 flex flex-wrap gap-1.5 lg:gap-1">
                  {t.qs.map((q) => {
                    const done = answered(q.qid);
                    const flag = flagged.includes(q.qid);
                    return (
                      <button
                        key={q.qid}
                        type="button"
                        onClick={() => jump(q)}
                        title={flag ? "Đã đánh dấu" : done ? "Đã trả lời" : "Chưa trả lời"}
                        className={
                          "inline-flex size-9 items-center justify-center rounded-full border text-sm font-medium lg:size-6 lg:text-[11px] " +
                          (done
                            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                            : "border-[var(--foreground)]/60 bg-[var(--background)] text-[var(--foreground)]") +
                          (flag ? " ring-2 ring-[#f59e0b] ring-offset-1 ring-offset-[var(--background)]" : "")
                        }
                      >
                        {numberOf.get(q.qid)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </nav>
  );

  const submitBtn = (
    <button
      type="button"
      disabled={busy}
      onClick={onSubmit}
      className="min-h-11 w-full rounded-full bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy ? "Đang nộp…" : "Nộp bài"}
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-28 sm:px-6 lg:pb-8">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h1 className="truncate text-base font-semibold text-[var(--foreground)]">{sit.exam.title}</h1>
            <span className="shrink-0 text-xs text-[var(--muted-foreground)]">
              {saveState === "saving" && "đang lưu…"}
              {saveState === "saved" && "đã lưu"}
              {saveState === "error" && "lỗi lưu nháp"}
            </span>
          </div>

          <div role="tablist" aria-label="Phần thi" className="mt-3 flex justify-center">
            <div className="inline-flex max-w-full overflow-x-auto rounded-full border border-[var(--border)] bg-[var(--layer)] p-1">
              {sections.map((sec) => {
                const on = sec.key === active;
                const n = bySection.get(sec.key)?.length ?? 0;
                return (
                  <button
                    key={sec.key}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    disabled={n === 0}
                    onClick={() => setActive(sec.key)}
                    style={on ? { color: sectionColor(sec.key) } : undefined}
                    className={
                      "whitespace-nowrap rounded-full px-5 py-2 text-sm font-semibold transition-colors disabled:opacity-40 " +
                      (on ? "bg-[var(--background)] shadow-sm" : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]")
                    }
                  >
                    {sectionTitle(sec.key, sec.title)}
                  </button>
                );
              })}
            </div>
          </div>
          {secRemaining !== null && (
            <p className="mt-2 text-center text-xs text-[var(--muted-foreground)]">
              Hạn phần này: {fmtClock(secRemaining)}
            </p>
          )}

          <div className="mt-4 space-y-10" style={{ "--sec": sectionColor(active) } as React.CSSProperties}>
            {groups.map((g, gi) => {
              const stim = g.stimulusId ? stimuli.get(g.stimulusId) : undefined;
              const instruction = mondaiInstruction(g.mondai, g.items[0].q.sub);
              // 問題 numbers run through the part; a passage split into several groups keeps one number.
              const mondaiNo = groups.slice(0, gi + 1).filter((x, i, all) => i === 0 || x.mondai !== all[i - 1].mondai).length;
              const cards = (
                <div className="space-y-4">
                  {g.items.map(({ q, no }) => (
                    <QuestionCard
                      key={q.qid}
                      q={q}
                      no={no}
                      picked={answers[q.qid]}
                      flagged={flagged.includes(q.qid)}
                      onPick={(idx) => setAnswers((a) => ({ ...a, [q.qid]: idx }))}
                      onFlag={() => toggleFlag(q.qid)}
                    />
                  ))}
                </div>
              );
              return (
                <section key={g.key} aria-label={mondaiLabel(g.mondai)}>
                  <div className="rounded-2xl border border-[var(--border)] border-l-4 border-l-[var(--sec,var(--primary))] bg-[var(--background-1)] px-4 py-3.5">
                    <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                      <span lang="ja" className="shrink-0 rounded-md border border-[var(--foreground)]/70 px-2 py-0.5 text-sm font-bold text-[var(--foreground)]">
                        問題{mondaiNo}
                      </span>
                      {instruction && (
                        <p className="min-w-0 flex-1 basis-60 text-[15px] font-semibold leading-7 text-[var(--foreground)]" lang="ja">
                          {instruction}
                        </p>
                      )}
                    </div>
                    <p lang="vi" className="mt-1.5 text-xs text-[var(--muted-foreground)]">
                      {mondaiLabel(g.mondai)}
                    </p>
                  </div>
                  {stim ? (
                    <div className="mt-4">
                      {/* The passage on top, its questions below, as on the printed paper. */}
                      <details open className="mb-4 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5 shadow-sm sm:p-6">
                        <summary className="cursor-pointer text-sm font-semibold text-[var(--muted-foreground)]">
                          Bài đọc / đoạn nghe (bấm để thu gọn)
                        </summary>
                        <div className="mt-2">
                          <PassageView s={stim} />
                        </div>
                      </details>
                      {cards}
                    </div>
                  ) : (
                    <div className="mt-3">{cards}</div>
                  )}
                </section>
              );
            })}
            {groups.length === 0 && (
              <p className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
                Phần này chưa có câu hỏi.
              </p>
            )}
          </div>
        </div>

        {/* Desktop side panel: clock, submit, grid */}
        <aside className="hidden lg:block">
          <div className="rounded-2xl border-2 border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))] p-2.5 lg:fixed lg:top-[4.5rem] lg:z-30 lg:max-h-[calc(100svh-5.5rem)] lg:w-80 lg:overflow-y-auto">
            <div className="flex items-center gap-2">
              <p
                className={"shrink-0 font-mono text-base font-bold tabular-nums " + (urgent ? "text-[#b91c1c]" : "text-[var(--foreground)]")}
                aria-label={`Còn ${clock}`}
              >
                ⏱ {clock}
              </p>
              <div className="min-w-0 flex-1 [&>button]:min-h-9 [&>button]:px-4">{submitBtn}</div>
            </div>
            <p className="mt-1 text-center text-[11px] text-[var(--muted-foreground)]">
              Đã trả lời {answeredCount}/{sit.questions.length} · Đánh dấu {flagged.length}
            </p>
            <div className="mt-2">{grid}</div>
          </div>
        </aside>
      </div>

      {/* Mobile bar: clock + count + grid toggle + submit stay under the thumb */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--background)]/95 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        {panelOpen && (
          <div className="mb-2 max-h-[55svh] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-3">
            {grid}
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-expanded={panelOpen}
            onClick={() => setPanelOpen((v) => !v)}
            className="min-h-11 shrink-0 rounded-full border border-[var(--border)] px-3 text-left"
          >
            <span className={"block font-mono text-sm font-bold tabular-nums leading-tight " + (urgent ? "text-[#b91c1c]" : "text-[var(--foreground)]")}>
              ⏱ {clock}
            </span>
            <span className="block text-[10px] leading-tight text-[var(--muted-foreground)]">
              {answeredCount}/{sit.questions.length} · lưới số câu
            </span>
          </button>
          <div className="min-w-0 flex-1">{submitBtn}</div>
        </div>
      </div>
      <ScrollTopButton />
    </div>
  );
}

/** Per-part score table + the (estimated) 0–60 scale, shown on the result screen. */
export function SectionScoreTable({ result }: { result: ExamResult }) {
  if (result.areas && result.areas.length > 0) {
    return (
      <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--background-1)]">
        <table className="w-full min-w-[20rem] text-left text-sm">
          <thead className="text-xs text-[var(--muted-foreground)]">
            <tr>
              <th className="px-4 py-2 font-semibold">Phần</th>
              <th className="px-4 py-2 font-semibold">Đúng</th>
              <th className="px-4 py-2 font-semibold">Điểm</th>
              <th className="px-4 py-2 font-semibold">Quy đổi ước tính</th>
            </tr>
          </thead>
          <tbody>
            {result.areas.map((a) => (
              <tr key={a.key} className="border-t border-[var(--border)]">
                <td className="px-4 py-2 font-medium text-[var(--foreground)]" lang="ja">{a.title}</td>
                <td className="px-4 py-2">{a.score}/{a.total}</td>
                <td className="px-4 py-2">{a.points}/{a.maxPoints}</td>
                <td className="px-4 py-2">{a.estimate}/{a.estimateMax}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t border-[var(--border)] px-4 py-2 text-xs text-[var(--muted-foreground)]">
          Điểm quy đổi chỉ là <strong>ước tính</strong> theo từng phần chấm của JLPT, không phải thang chấm chính thức.
        </p>
      </div>
    );
  }
  const scores = result.sectionScores;
  if (!scores || Object.keys(scores).length === 0) return null;
  const order = (result.sections ?? []).map((s) => s.key);
  const keys = [...new Set([...order, ...Object.keys(scores)])].filter((k) => scores[k]);
  return (
    <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--background-1)]">
      <table className="w-full min-w-[20rem] text-left text-sm">
        <thead className="text-xs text-[var(--muted-foreground)]">
          <tr>
            <th className="px-4 py-2 font-semibold">Phần</th>
            <th className="px-4 py-2 font-semibold">Đúng</th>
            <th className="px-4 py-2 font-semibold">Điểm</th>
            <th className="px-4 py-2 font-semibold">Quy đổi ước tính</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => {
            const s = scores[k];
            const est = result.sectionEstimates?.[k];
            return (
              <tr key={k} className="border-t border-[var(--border)]">
                <td className="px-4 py-2 font-medium text-[var(--foreground)]" lang="ja">
                  {sectionTitle(k, result.sections?.find((x) => x.key === k)?.title)}
                </td>
                <td className="px-4 py-2">{s.score}/{s.total}</td>
                <td className="px-4 py-2">{s.points}/{s.maxPoints}</td>
                <td className="px-4 py-2">{est !== undefined ? `${est}/60` : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-[var(--border)] px-4 py-2 text-xs text-[var(--muted-foreground)]">
        Điểm quy đổi chỉ là <strong>ước tính</strong> theo thang 0–60 mỗi phần, không phải thang chấm chính thức của JLPT.
      </p>
    </div>
  );
}
