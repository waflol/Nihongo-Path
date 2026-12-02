"use client";

import { useCallback, useEffect, useState } from "react";
import { deskButton as btn, deskButtonPrimary as btnPrimary } from "./exam-import-draft-model";
import { FuriganaPopover } from "./furigana-popover";
import { useConfirm } from "@/components/learn/use-confirm";
import { alignSelection, listSelection, type CaretFormat, formatAtCaret, insertTable, pickFurigana, RichInput, tableAction, type TableAction, TEXT_SIZES, type FuriganaPick } from "./rich-input";

export interface EditStimulus {
  key: string;
  kind: string;
  title?: string;
  body: string;
  bodyB?: string;
  notes?: string;
}
export interface EditQuestion {
  /** The number printed on the paper (55…); empty = unknown. */
  printedNo?: number;
  prompt: string;
  options: string[];
  stimulusKey: string;
  /** 1-based picked option, `0` = none yet. */
  answer: number;
  /** What learners read after answering: the analysis of each option. */
  explain?: string;
}

const KINDS: { value: string; label: string }[] = [
  { value: "passage", label: "Bài đọc" },
  { value: "cloze", label: "Bài điền chỗ trống" },
  { value: "notice", label: "Thông báo / bảng" },
  { value: "pair", label: "Hai bài A / B" },
];

/** The next unused blank number for a cloze: one after the largest `[n]` already in the passage. */
function nextBlank(body: string, fallback: number): number {
  const used = [...body.matchAll(/\[(\d{1,3})\]/g)].map((m) => Number(m[1]));
  return used.length > 0 ? Math.max(...used) + 1 : fallback;
}

/**
 * Word-like editor of one draft block: each passage is a page you type straight
 * into (undo/redo, line breaks, paste all behave as in a word processor), the
 * questions are editable fields with the right answer picked in place.
 * Bold / italic / underline / furigana are kept (as tags) and shown to learners.
 */
export function DraftEditor({
  initialInstruction,
  initialStimuli,
  initialQuestions,
  draftId,
  rawText,
  optionCount,
  saving,
  error,
  onSave,
  onCancel,
}: {
  initialInstruction: string;
  initialStimuli: EditStimulus[];
  initialQuestions: EditQuestion[];
  draftId: string;
  rawText: string;
  optionCount: number;
  saving: boolean;
  error: string | null;
  onSave: (instruction: string, stimuli: EditStimulus[], questions: EditQuestion[]) => void;
  onCancel: () => void;
}) {
  const { confirm, dialog } = useConfirm();
  const [instruction, setInstruction] = useState(initialInstruction);
  const [stimuli, setStimuli] = useState<EditStimulus[]>(initialStimuli);
  const [questions, setQuestions] = useState<EditQuestion[]>(initialQuestions);
  const [showRaw, setShowRaw] = useState(initialStimuli.length === 0 && initialQuestions.length === 0);
  const [focused, setFocused] = useState<string | null>(null);
  /** The open furigana popup; `n` gives every opening a fresh one. */
  const [furigana, setFurigana] = useState<{ n: number; pick: FuriganaPick | null } | null>(null);
  const openFurigana = () => {
    const pick = pickFurigana();
    setFurigana((f) => ({ n: (f?.n ?? 0) + 1, pick }));
  };
  const closeFurigana = useCallback(() => setFurigana(null), []);

  const patchStimulus = (key: string, p: Partial<EditStimulus>) =>
    setStimuli((l) => l.map((s) => (s.key === key ? { ...s, ...p } : s)));
  const patchQuestion = (i: number, p: Partial<EditQuestion>) =>
    setQuestions((l) => l.map((q, n) => (n === i ? { ...q, ...p } : q)));

  function addStimulus(kind = "passage") {
    const n = Math.max(0, ...stimuli.map((s) => Number(s.key.slice(1)) || 0)) + 1;
    setStimuli((l) => [...l, { key: `s${n}`, kind, body: "" }]);
  }
  async function removeStimulus(key: string) {
    if (!(await confirm({ title: "Xoá bài này?", message: "Các câu hỏi đang gắn với bài sẽ thành câu độc lập.", confirmLabel: "Xoá" }))) return;
    setStimuli((l) => l.filter((s) => s.key !== key));
    setQuestions((l) => l.map((q) => (q.stimulusKey === key ? { ...q, stimulusKey: "" } : q)));
  }
  function addQuestion(stimulusKey: string) {
    setQuestions((l) => [...l, { prompt: "", options: Array.from({ length: optionCount }, () => ""), stimulusKey, answer: 0 }]);
  }
  async function removeQuestion(i: number) {
    if (!(await confirm({ title: `Xoá câu ${i + 1}?`, message: "Không thể hoàn tác.", confirmLabel: "Xoá" }))) return;
    setQuestions((l) => l.filter((_, n) => n !== i));
  }
  function moveQuestion(i: number, d: -1 | 1) {
    setQuestions((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const next = [...l];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  // The toolbar keeps focus in the textarea (onMouseDown preventDefault) so the
  // browser's own undo stack and caret are used, exactly like a word processor.
  // What is switched on at the caret, so the toolbar can show it.
  const [fmt, setFmt] = useState<CaretFormat | null>(null);
  const readFmt = useCallback(() => setFmt(formatAtCaret()), []);
  useEffect(() => {
    // Moving the caret is not the only way the formats change: Enter carries them to the new
    // line and a toolbar click with no selection only switches them on for what is typed next.
    const events = ["selectionchange", "keyup", "mouseup", "input", "focusin"] as const;
    events.forEach((n) => document.addEventListener(n, readFmt));
    return () => events.forEach((n) => document.removeEventListener(n, readFmt));
  }, [readFmt]);
  const on = (active: boolean | undefined) => (active ? " !border-[var(--primary)] !bg-[var(--primary)]/15 !text-[var(--primary)]" : "");
  /** The AI writes the analysis of every option; the admin reads and corrects it in each question's box. */
  const [explaining, setExplaining] = useState(false);
  const [explainNote, setExplainNote] = useState<{ ok: boolean; text: string } | null>(null);
  async function explainAll(only?: number) {
    setExplaining(true);
    setExplainNote(null);
    const res = await fetch(`/api/exam-import?explain=${draftId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instruction,
        stimuli,
        questions: questions.map((q, i) => ({ prompt: q.prompt, options: q.options, answer: only === undefined || only === i ? q.answer : 0, stimulusKey: q.stimulusKey })),
      }),
    }).catch(() => null);
    setExplaining(false);
    const data = (await res?.json().catch(() => null)) as { explanations?: string[]; message?: string | string[] } | null;
    if (!res?.ok || !data?.explanations) {
      const m = data?.message;
      setExplainNote({ ok: false, text: (Array.isArray(m) ? m[0] : m) || "Chưa tạo được giải thích — thử lại sau" });
      return;
    }
    const got = data.explanations;
    setQuestions((l) => l.map((q, i) => (got[i] ? { ...q, explain: got[i] } : q)));
    setExplainNote({ ok: true, text: `AI đã viết giải thích cho ${got.filter(Boolean).length} câu — đọc lại và sửa trước khi lưu.` });
  }
  const [tableRows, setTableRows] = useState("3");
  const [tableCols, setTableCols] = useState("3");
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();
  const exec = (cmd: "undo" | "redo" | "bold" | "italic" | "underline" | "fontSize", value?: string) =>
    document.execCommand(cmd, false, value);
  function insertBlank(key: string) {
    const s = stimuli.find((x) => x.key === key);
    if (!s) return;
    const n = nextBlank(s.body, 1);
    document.execCommand("insertText", false, `[${n}]`);
  }

  const groups: { stim: EditStimulus | null; items: { q: EditQuestion; i: number }[] }[] = [
    ...stimuli.map((s) => ({ stim: s as EditStimulus | null, items: [] as { q: EditQuestion; i: number }[] })),
    { stim: null, items: [] },
  ];
  questions.forEach((q, i) => {
    const g = groups.find((x) => (x.stim?.key ?? "") === q.stimulusKey) ?? groups[groups.length - 1];
    g.items.push({ q, i });
  });

  const canSave = questions.length > 0 && !saving;

  return (
    <div className="space-y-4 text-[var(--sheet-ink)]">
      {dialog}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => setShowRaw(!showRaw)}>
          {showRaw ? "Ẩn text gốc" : "Xem text gốc để đối chiếu / sao chép"}
        </button>
        <button type="button" className={btn} onClick={() => addStimulus()}>
          + Thêm bài đọc
        </button>
        <span className="text-xs text-[var(--muted-foreground)]">
          Gõ trực tiếp vào các ô; bôi đen chữ rồi bấm B / I / U (Ctrl+B / I / U) hoặc Furigana, Cỡ chữ. Ctrl+Z / Ctrl+Y để hoàn tác.
        </span>
      </div>
      <div
        role="toolbar"
        aria-label="Định dạng chữ"
        onClickCapture={() => requestAnimationFrame(readFmt)}
        className="sticky -top-4 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--sheet-rule)] bg-[var(--sheet)] p-2 shadow-sm sm:-top-6"
      >
        <button type="button" className={`${btn} font-bold${on(fmt?.b)}`} aria-pressed={fmt?.b ?? false} onMouseDown={keepFocus} onClick={() => exec("bold")} title="In đậm (Ctrl+B)">
          B Đậm
        </button>
        <button type="button" className={`${btn} italic${on(fmt?.i)}`} aria-pressed={fmt?.i ?? false} onMouseDown={keepFocus} onClick={() => exec("italic")} title="In nghiêng (Ctrl+I)">
          I Nghiêng
        </button>
        <button type="button" className={`${btn} underline${on(fmt?.u)}`} aria-pressed={fmt?.u ?? false} onMouseDown={keepFocus} onClick={() => exec("underline")} title="Gạch chân (Ctrl+U)">
          U Gạch chân
        </button>
        <button type="button" className={`${btn}${on(fmt?.furigana)}`} aria-pressed={fmt?.furigana ?? false} onMouseDown={keepFocus}
          onClick={() => {
            // Already on: a second click takes the furigana off.
            const p = fmt?.furigana ? pickFurigana() : null;
            if (p?.annotated) p.apply([{ text: p.base }]);
            else openFurigana();
          }}
          aria-haspopup="dialog" title="Thêm, sửa hoặc bỏ cách đọc trên chữ đang bôi đen">
          <ruby>
            Furigana<rt className="text-[0.6em]">ふりがな</rt>
          </ruby>
        </button>
        <div role="group" aria-label="Căn hàng" className="flex items-center gap-1">
          <span className="ml-1 text-xs text-[var(--muted-foreground)]">Căn hàng</span>
          {(
            [
              ["left", "⇤ Trái", "Căn trái"],
              ["center", "↔ Giữa", "Căn giữa"],
              ["right", "⇥ Phải", "Căn phải"],
            ] as const
          ).map(([a, label, title]) => (
            <button key={a} type="button" className={`${btn}${on(fmt?.align === a)}`} aria-pressed={fmt ? fmt.align === a : false} onMouseDown={keepFocus} onClick={() => alignSelection(fmt?.align === a ? "left" : a)} title={`${title} dòng đang chọn`}>
              {label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Giải thích" className="flex flex-wrap items-center gap-1">
          <span className="ml-1 text-xs text-[var(--muted-foreground)]">Giải thích</span>
          <button type="button" className={btn} disabled={explaining} onClick={() => void explainAll()} title="AI phân tích từng phương án của mọi câu đã chọn đáp án đúng; bạn đọc và sửa rồi lưu">
            {explaining ? "AI đang viết…" : "✨ AI viết giải thích cả khối"}
          </button>
          {explainNote && (
            <span role={explainNote.ok ? "status" : "alert"} className={`basis-full text-xs ${explainNote.ok ? "text-[var(--ok)]" : "text-[var(--bad)]"}`}>
              {explainNote.text}
            </span>
          )}
        </div>
        <div role="group" aria-label="Danh sách" className="flex items-center gap-1">
          <span className="ml-1 text-xs text-[var(--muted-foreground)]">Danh sách</span>
          {(
            [
              ["dot", "・ Chấm", "Đầu dòng bằng ・ cho các dòng đang chọn (bấm lại để bỏ)"],
              ["dash", "- Gạch", "Đầu dòng bằng - cho các dòng đang chọn (bấm lại để bỏ)"],
              ["num", "1. Số", "Đánh số 1. 2. 3. cho các dòng đang chọn (bấm lại để bỏ)"],
            ] as const
          ).map(([k, label, title]) => (
            <button key={k} type="button" className={`${btn}${on(fmt?.list === k)}`} aria-pressed={fmt?.list === k} onMouseDown={keepFocus} onClick={() => listSelection(k)} title={title}>
              {label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Bảng" className="flex flex-wrap items-center gap-1">
          <span className="ml-1 text-xs text-[var(--muted-foreground)]">Bảng</span>
          <input
            type="number"
            min={1}
            max={30}
            value={tableRows}
            onChange={(e) => setTableRows(e.target.value)}
            aria-label="Số hàng"
            title="Số hàng"
            className="h-8 w-12 rounded-md border border-[var(--sheet-rule)] bg-[var(--sheet)] px-1 text-center text-xs"
          />
          <span className="text-xs text-[var(--muted-foreground)]">×</span>
          <input
            type="number"
            min={1}
            max={10}
            value={tableCols}
            onChange={(e) => setTableCols(e.target.value)}
            aria-label="Số cột"
            title="Số cột"
            className="h-8 w-12 rounded-md border border-[var(--sheet-rule)] bg-[var(--sheet)] px-1 text-center text-xs"
          />
          <button type="button" className={btn} onMouseDown={keepFocus} onClick={() => insertTable(Number(tableRows), Number(tableCols))} title="Chèn bảng tại con trỏ">
            ▦ Chèn bảng
          </button>
          {(
            [
              ["addRow", "+ Hàng", "Thêm hàng dưới ô đang chọn"],
              ["addCol", "+ Cột", "Thêm cột bên phải ô đang chọn"],
              ["delRow", "− Hàng", "Xoá hàng của ô đang chọn"],
              ["delCol", "− Cột", "Xoá cột của ô đang chọn"],
              ["delTable", "Xoá bảng", "Xoá cả bảng đang chọn"],
            ] as [TableAction, string, string][]
          ).map(([a, label, title]) => (
            <button key={a} type="button" className={btn} onMouseDown={keepFocus} onClick={() => tableAction(a)} title={title}>
              {label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Cỡ chữ" className="flex flex-wrap items-center gap-1">
          <span className="ml-1 text-xs text-[var(--muted-foreground)]">Cỡ chữ</span>
          {TEXT_SIZES.map((s) => (
            <button key={s.font} type="button" className={`${btn}${on(fmt?.size === s.percent)}`} aria-pressed={fmt ? fmt.size === s.percent : false} onMouseDown={keepFocus} onClick={() => exec("fontSize", fmt?.size === s.percent && s.percent ? "3" : s.font)} title={`Đổi cỡ chữ đang bôi đen: ${s.label}`}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-lg border border-[var(--sheet-rule)] bg-[var(--sheet)] p-3">
        <p className="mb-1 text-xs font-semibold text-[var(--muted-foreground)]">Yêu cầu đề bài</p>
        <RichInput value={instruction} onChange={setInstruction} placeholder="問題… (yêu cầu in trên đề)" className="exam-ja text-[15px] leading-7" />
      </div>
      {furigana && <FuriganaPopover key={furigana.n} pick={furigana.pick} onClose={closeFurigana} />}
      {showRaw && (
        <pre className="max-h-72 select-text overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--sheet-rule)] bg-[var(--sheet)] p-3 text-xs text-[var(--foreground)]">
          {rawText || "(khối không có text gốc)"}
        </pre>
      )}

      {groups.map((g) => (
        <div key={g.stim?.key ?? "none"} className="space-y-3">
          {g.stim && (
            <div className="rounded-lg border border-[var(--sheet-rule)] bg-[var(--sheet)]">
              <div className="flex flex-wrap items-center gap-2 border-b border-[var(--sheet-rule)] px-3 py-2">
                <span className="text-xs font-semibold text-[var(--muted-foreground)]">Bài {g.stim.key}</span>
                <select
                  aria-label="Loại bài"
                  value={g.stim.kind}
                  onChange={(e) => patchStimulus(g.stim!.key, { kind: e.target.value })}
                  className="rounded-md border border-[var(--sheet-rule)] bg-[var(--sheet)] px-1.5 py-0.5 text-xs"
                >
                  {KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
                <span className="mx-1 h-4 w-px bg-[var(--sheet-rule)]" aria-hidden />
                <button type="button" className={btn} onMouseDown={keepFocus} onClick={() => exec("undo")} title="Hoàn tác (Ctrl+Z)">
                  ↶ Hoàn tác
                </button>
                <button type="button" className={btn} onMouseDown={keepFocus} onClick={() => exec("redo")} title="Làm lại (Ctrl+Y)">
                  ↷ Làm lại
                </button>
                <button
                  type="button"
                  className={btn}
                  onMouseDown={keepFocus}
                  disabled={focused !== `body:${g.stim.key}`}
                  onClick={() => insertBlank(g.stim!.key)}
                  title="Chèn ký hiệu chỗ trống [n] tại vị trí con trỏ"
                >
                  [n] Chèn chỗ trống
                </button>
                <button type="button" className={`${btn} ml-auto`} onClick={() => removeStimulus(g.stim!.key)}>
                  Xoá bài
                </button>
              </div>
              <div className="px-6 py-5">
                <RichInput
                  value={g.stim.title ?? ""}
                  onChange={(v) => patchStimulus(g.stim!.key, { title: v })}
                  multiline={false}
                  placeholder="Tiêu đề (không bắt buộc)"
                  className="mb-2 text-base font-semibold"
                />
                <RichInput
                  value={g.stim.body}
                  onChange={(v) => patchStimulus(g.stim!.key, { body: v })}
                  placeholder="Nội dung bài đọc…"
                  onFocus={() => setFocused(`body:${g.stim!.key}`)}
                  onBlur={() => setFocused(null)}
                  className="min-h-[8rem] exam-ja text-[15px] leading-8"
                />
                {g.stim.kind === "pair" && (
                  <div className="mt-3 border-t border-dashed border-[var(--sheet-rule)] pt-3">
                    <p className="text-xs text-[var(--muted-foreground)]">Bài B</p>
                    <RichInput
                      label="Bài B"
                      value={g.stim.bodyB ?? ""}
                      onChange={(v) => patchStimulus(g.stim!.key, { bodyB: v })}
                      className="min-h-[4rem] exam-ja text-[15px] leading-8"
                    />
                  </div>
                )}
                <div className="mt-3 border-t border-dashed border-[var(--sheet-rule)] pt-2">
                  <p className="text-xs text-[var(--muted-foreground)]">Chú thích (注)</p>
                  <RichInput
                    label="Chú thích"
                    value={g.stim.notes ?? ""}
                    onChange={(v) => patchStimulus(g.stim!.key, { notes: v })}
                    className="exam-ja text-sm leading-7"
                  />
                </div>
              </div>
            </div>
          )}

          {g.items.map(({ q, i }) => (
            <div key={i} className="rounded-lg border border-[var(--sheet-rule)] bg-[var(--sheet)] p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">Câu</span>
                <input
                  type="number"
                  min={1}
                  max={999}
                  inputMode="numeric"
                  aria-label="Số câu in trên đề"
                  title="Số thứ tự của câu như in trên đề (ví dụ 55)"
                  value={q.printedNo ?? ""}
                  placeholder={String(i + 1)}
                  onChange={(e) => patchQuestion(i, { printedNo: e.target.value === "" ? undefined : Number(e.target.value) })}
                  className="w-16 rounded-md border border-[var(--sheet-rule)] bg-transparent px-1.5 py-0.5 text-sm"
                />
                <select
                  aria-label="Thuộc bài"
                  value={q.stimulusKey}
                  onChange={(e) => patchQuestion(i, { stimulusKey: e.target.value })}
                  className="rounded-md border border-[var(--sheet-rule)] bg-[var(--sheet)] px-1.5 py-0.5 text-xs"
                >
                  <option value="">Câu độc lập</option>
                  {stimuli.map((s) => (
                    <option key={s.key} value={s.key}>
                      Thuộc bài {s.key}
                    </option>
                  ))}
                </select>
                <button type="button" className={`${btn} ml-auto`} onClick={() => moveQuestion(i, -1)} disabled={i === 0} aria-label="Lên">
                  ↑
                </button>
                <button type="button" className={btn} onClick={() => moveQuestion(i, 1)} disabled={i === questions.length - 1} aria-label="Xuống">
                  ↓
                </button>
                <button type="button" className={btn} onClick={() => removeQuestion(i)}>
                  Xoá câu
                </button>
              </div>
              <div className="mt-2 rounded-md border border-[var(--sheet-rule)] px-2 py-1.5">
                <RichInput
                  value={q.prompt}
                  onChange={(v) => patchQuestion(i, { prompt: v })}
                  placeholder="Đề / câu hỏi"
                  className="exam-ja min-h-[1.75rem] text-[15px] leading-7"
                />
              </div>
              <ul className="mt-2 space-y-1.5">
                {q.options.map((o, oi) => (
                  <li key={oi} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`ans-${i}`}
                      checked={q.answer === oi + 1}
                      onChange={() => patchQuestion(i, { answer: oi + 1 })}
                      aria-label={`Đáp án đúng là phương án ${oi + 1}`}
                      title="Chọn làm đáp án đúng"
                    />
                    <span className="w-4 text-xs text-[var(--muted-foreground)]">{oi + 1}</span>
                    <div className="min-w-0 flex-1 rounded-md border border-[var(--sheet-rule)] px-2 py-1">
                      <RichInput
                        value={o}
                        onChange={(v) => patchQuestion(i, { options: q.options.map((x, n) => (n === oi ? v : x)) })}
                        multiline={false}
                        label={`Phương án ${oi + 1}`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-3 border-t border-dashed border-[var(--sheet-rule)] pt-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`explain-${i}`} className="text-xs font-semibold text-[var(--muted-foreground)]">
                    Giải thích (phân tích từng đáp án)
                  </label>
                  <button type="button" className={btn} disabled={explaining || q.answer === 0} onClick={() => void explainAll(i)} title={q.answer === 0 ? "Chọn đáp án đúng trước" : "AI phân tích từng phương án của câu này"}>
                    {explaining ? "Đang viết…" : "✨ AI viết"}
                  </button>
                </div>
                <textarea
                  id={`explain-${i}`}
                  value={q.explain ?? ""}
                  onChange={(e) => patchQuestion(i, { explain: e.target.value })}
                  rows={q.explain ? Math.min(10, (q.explain.match(/\n/g)?.length ?? 0) + 2) : 2}
                  maxLength={2000}
                  placeholder="Chưa có giải thích. Người học sẽ thấy phần này sau khi nộp bài."
                  className="mt-1 w-full resize-y rounded-md border border-[var(--sheet-rule)] bg-transparent px-2 py-1.5 text-sm leading-6"
                />
              </div>
            </div>
          ))}
          {g.stim && (
            <button type="button" className={btn} onClick={() => addQuestion(g.stim!.key)}>
              + Thêm câu cho bài {g.stim.key}
            </button>
          )}
          {!g.stim && g.items.length === 0 && stimuli.length === 0 && questions.length === 0 && (
            <p className="text-sm text-[var(--muted-foreground)]">
              Khối chưa có nội dung. Thêm bài đọc (nếu có) và các câu hỏi, đối chiếu với text gốc ở trên.
            </p>
          )}
        </div>
      ))}
      <button type="button" className={btn} onClick={() => addQuestion("")}>
        + Thêm câu độc lập
      </button>

      {error && (
        <p role="alert" className="text-sm text-[var(--bad)]">
          {error}
        </p>
      )}
      <div className="sticky -bottom-4 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--sheet-rule)] bg-[var(--sheet)] p-2 shadow-sm sm:-bottom-6">
        <button type="button" className={btnPrimary} disabled={!canSave} onClick={() => onSave(instruction, stimuli, questions)}>
          {saving ? "Đang lưu…" : "Lưu chỉnh sửa"}
        </button>
        <button type="button" className={btn} disabled={saving} onClick={onCancel}>
          Huỷ
        </button>
      </div>
    </div>
  );
}
