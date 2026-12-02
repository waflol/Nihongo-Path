"use client";

import Link from "next/link";
import { EXAM_IMPORT_STARTED_EVENT } from "./exam-import-tracker";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/learn/use-confirm";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnswerFileDialog, mergeGiven, type GivenAnswers } from "./exam-import-answer-file";
import { type AiNote, DraftBlock, type Suggestion, uncheckedAi } from "./exam-import-draft-block";
import { RenameField } from "./exam-import-rename";
import {
  deskButton,
  errorOf,
  fillAnswers,
  isOpen,
  isReady,
  missingCount,
  STATE_LABEL,
  STATE_TEXT,
  stateOf,
  questionsOf,
  type BlockState,
  type Draft,
} from "./exam-import-draft-model";
import { MONDAI_LABELS } from "@/components/learn/exam-sectioned";

interface ExplainRun {
  status: "running" | "done" | "error";
  total: number;
  done: number;
  written: number;
  failed: number;
}

interface Job {
  explainRun?: ExplainRun;
  fileName: string;
  level: string;
  status: string;
  kind?: "full" | "section" | "practice";
  setName?: string;
}

/** What publishing a sitting answered, shown until the next action. */
interface Published {
  warnings: string[];
  skipped: { blockIndex: number; reason: string }[];
}

/** A job nobody named belongs to the collection its file is called. */
const setNameOf = (job: Job) => job.setName || job.fileName.replace(/\.pdf$/i, "");

const PROGRESS: BlockState[] = ["published", "ready", "missing", "error", "discarded"];

/** Review screen of one exam-PDF import (NP-407): check each 問題 block, type the printed answers, publish or discard. */
export function ExamImportDrafts({ jobId }: { jobId: string }) {
  const { confirm, dialog } = useConfirm();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [failed, setFailed] = useState(false);
  const [sittingFilter, setSittingFilter] = useState("");
  /** The reviewer's answers per draft, kept here so "publish the whole paper" sees every card's picks. */
  const [answersById, setAnswersById] = useState<Record<string, number[]>>({});
  /** AI-suggested answers per draft, kept here so their marks survive switching blocks (never stored). */
  const [suggestById, setSuggestById] = useState<Record<string, Suggestion[]>>({});
  /** Blocks the AI is solving right now: the request outlives the block on screen. */
  const [suggestingIds, setSuggestingIds] = useState<Set<string>>(new Set());
  const [aiNoteById, setAiNoteById] = useState<Record<string, AiNote>>({});
  /** The popup that says a suggestion run finished (or failed). */
  const [popup, setPopup] = useState<{ ok: boolean; title: string; lines: string[]; draft: Draft | null } | null>(null);
  const answersRef = useRef(answersById);
  answersRef.current = answersById;
  useEffect(() => {
    if (!popup) return;
    const t = window.setTimeout(() => setPopup(null), 12000);
    return () => window.clearTimeout(t);
  }, [popup]);
  const [answerFileOpen, setAnswerFileOpen] = useState(false);
  const [bulk, setBulk] = useState<{ busy: boolean; ok: boolean; text: string; published?: Published } | null>(null);
  const [selected, setSelected] = useState<{ id: string; index: number }>({ id: "", index: 0 });
  /** Small screens show the block list as a drawer. */
  const [listOpen, setListOpen] = useState(false);
  /**
   * The source PDF page is shown by default, except on a phone, where an open page hides the desk's
   * header (globals.css) and with it the way out. The reviewer's choice holds across blocks.
   * Read once: the blocks only render after a client-side fetch, so the server's value never shows.
   */
  const [showPage, setShowPage] = useState(() => typeof window === "undefined" || !window.matchMedia("(max-width: 639px)").matches);
  const editing = useRef(false);
  const rail = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    const [dr, lr] = await Promise.all([
      fetch(`/api/exam-import?drafts=${encodeURIComponent(jobId)}`, { cache: "no-store" }).catch(() => null),
      fetch(`/api/exam-import?log=${encodeURIComponent(jobId)}`, { cache: "no-store" }).catch(() => null),
    ]);
    if (!dr?.ok) {
      setFailed(true);
      return;
    }
    setFailed(false);
    const list = (await dr.json()) as Draft[];
    setDrafts(list);
    // Seed answers from the server without overwriting what the reviewer already picked.
    setAnswersById((prev) => {
      const next = { ...prev };
      for (const d of list) {
        if (next[d._id]) continue;
        const a: number[] = [];
        for (const q of d.parsed?.questions ?? []) a[q.no - 1] = d.answers[q.no - 1] ?? 0;
        next[d._id] = a;
      }
      return next;
    });
    const body = lr?.ok ? ((await lr.json().catch(() => null)) as { job?: Job } | null) : null;
    if (body?.job) setJob(body.job);
  }, [jobId]);

  /** The paper-wide explanation run lives on the server: this page only watches it. */
  const explainRun = job?.explainRun;
  const runWas = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (explainRun?.status !== "running") return;
    const t = setInterval(() => void load(), 3000);
    return () => clearInterval(t);
  }, [explainRun?.status, load]);
  useEffect(() => {
    // A run that ends while this page is open: say so and show what it wrote.
    if (runWas.current === "running" && explainRun && explainRun.status !== "running") {
      setPopup({ ok: explainRun.status === "done" && explainRun.failed === 0, title: "AI đã viết giải thích xong", lines: [`${explainRun.written} câu có giải thích mới${explainRun.failed ? `, ${explainRun.failed} khối lỗi (xem log)` : ""}.`], draft: null });
    }
    runWas.current = explainRun?.status;
  }, [explainRun]);
  async function startExplain(overwrite: boolean) {
    if (explainRun?.status === "running") return;
    const res = await fetch(`/api/exam-import?explainRun=${jobId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ overwrite }) }).catch(() => null);
    if (!res?.ok) {
      setPopup({ ok: false, title: "Chưa bắt đầu được", lines: [res ? await errorOf(res) : "Không kết nối được máy chủ"], draft: null });
      return;
    }
    await load();
    window.dispatchEvent(new Event(EXAM_IMPORT_STARTED_EVENT));
  }

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  // The desk fills the window below the site header; the page behind it must not scroll.
  useEffect(() => {
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = before;
    };
  }, []);

  const all = drafts ?? [];
  const shown = all.filter((d) => (!sittingFilter || d.sitting === sittingFilter) && (filter === "all" || isOpen(d)));
  // When the selected block leaves the list (published, filtered out), move on to the next one.
  const current = shown.find((d) => d._id === selected.id) ?? shown.find((d) => d.blockIndex >= selected.index) ?? shown.at(-1);
  const currentId = current?._id;

  // Pin the block on screen, so typing its last answer or a reload never swaps it out.
  if (current && current._id !== selected.id) setSelected({ id: current._id, index: current.blockIndex });

  useEffect(() => {
    rail.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [currentId]);

  // One group per sitting, in the order the paper presents them.
  const groups = new Map<string, Draft[]>();
  for (const d of shown) groups.set(d.sitting, [...(groups.get(d.sitting) ?? []), d]);
  const sittings = [...new Set(all.map((d) => d.sitting))];
  const sittingStats = (name: string) => {
    const list = all.filter((d) => d.sitting === name);
    return { total: list.length, done: list.filter((d) => !isOpen(d)).length };
  };
  const readyOf = (name: string) =>
    all.filter((d) => d.sitting === name && d.status === "needs_review" && isReady(d, answersById[d._id]));
  const counts = all.reduce<Partial<Record<BlockState, number>>>((m, d) => {
    const k = stateOf(d, answersById[d._id]);
    m[k] = (m[k] ?? 0) + 1;
    return m;
  }, {});

  // Names are what an exam is told apart by: fixed once anything is published.
  const canRename = !!job && job.status !== "running" && !all.some((d) => d.status === "published");

  /** Unsaved edits are lost when the block changes, so ask first. */
  async function leaveEditor(): Promise<boolean> {
    if (editing.current && !(await confirm({ title: "Bỏ chỉnh sửa chưa lưu?", message: "Phần chỉnh sửa chưa lưu của khối này sẽ mất.", confirmLabel: "Bỏ" }))) return false;
    editing.current = false;
    return true;
  }
  async function select(d: Draft) {
    setListOpen(false);
    if (d._id === currentId || !(await leaveEditor())) return;
    setSelected({ id: d._id, index: d.blockIndex });
  }
  function step(dir: -1 | 1) {
    const next = shown[shown.findIndex((d) => d._id === currentId) + dir];
    if (next) select(next);
  }

  async function publishSitting(name: string) {
    const ready = readyOf(name);
    if (ready.length === 0 || !(await leaveEditor())) return;
    const withAi = ready.filter((d) => uncheckedAi(d, answersById[d._id], suggestById[d._id]) > 0).length;
    const aiNote = withAi > 0 ? `\n${withAi} khối còn đáp án AI gợi ý chưa đối chiếu.` : "";
    const open = all.filter((d) => d.sitting === name && isOpen(d)).length;
    const left = open > ready.length ? `\n${open - ready.length} khối chưa đủ điều kiện sẽ chưa vào đề.` : "";
    const practice = job?.kind === "practice";
    const what = practice ? `Xuất bản ${ready.length} khối và dựng bài luyện?` : `Xuất bản ${ready.length} khối của đề "${name}" và dựng đề thi?`;
    if (!(await confirm({ title: what, message: `${left}${aiNote}`.trim() || "Các khối đủ điều kiện sẽ được xuất bản.", confirmLabel: "Xuất bản", tone: "primary" }))) return;
    setBulk({ busy: true, ok: true, text: `Đang xuất bản ${ready.length} khối…` });
    const res = await fetch(`/api/exam-import?publishExam=${jobId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Only the ready blocks' picks travel: the others stay unpublished.
      body: JSON.stringify({ sitting: name, answers: Object.fromEntries(ready.map((d) => [d._id, fillAnswers(d, answersById[d._id])])) }),
    }).catch(() => null);
    if (!res?.ok) {
      setBulk({ busy: false, ok: false, text: res ? await errorOf(res) : "Mất kết nối — bấm Tải lại rồi xuất bản lại" });
      await load();
      return;
    }
    const r = (await res.json()) as Published & { published: number; questions: number; exams: number };
    setBulk({
      busy: false,
      ok: true,
      text: practice
        ? `Đã xuất bản ${r.published} khối thành ${r.exams} bài luyện (${r.questions} câu). Công khai ở trang Đề thi để người học thấy.`
        : `Đã xuất bản ${r.published} khối; đề "${name}" hiện có ${r.questions} câu.`,
      published: { warnings: r.warnings, skipped: r.skipped },
    });
    await load();
  }

  /** The AI solves a block: it fills only empty answers (a printed key is never overwritten). */
  async function suggest(d: Draft) {
    const id = d._id;
    const title = `Khối ${d.blockIndex + 1}`;
    const questions = questionsOf(d);
    setSuggestingIds((s) => new Set(s).add(id));
    setAiNoteById((m) => {
      const { [id]: _gone, ...rest } = m;
      return rest;
    });
    const res = await fetch(`/api/exam-import?suggest=${id}`, { method: "POST" }).catch(() => null);
    setSuggestingIds((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
    if (!res?.ok) {
      setPopup({ ok: false, title: `${title}: AI chưa gợi ý được`, lines: [res ? await errorOf(res) : "Không kết nối được máy chủ"], draft: d });
      return;
    }
    const got = ((await res.json().catch(() => null)) as { suggestions?: { answer?: number; why?: string }[] } | null)?.suggestions ?? [];
    const answers = answersRef.current[id] ?? [];
    const next = [...answers];
    const marks: Suggestion[] = Array.from({ length: Math.max(0, ...questions.map((q) => q.no)) }, () => ({ answer: 0, why: "", filled: false }));
    let filled = 0;
    const differ: string[] = [];
    const none: string[] = [];
    for (const q of questions) {
      const s = got[q.no - 1];
      const a = Number(s?.answer);
      const label = String(q.printedNo ?? q.no);
      if (!Number.isInteger(a) || a < 1 || a > q.options.length) {
        none.push(label);
        continue;
      }
      const had = answers[q.no - 1] ?? 0;
      const fill = !(had > 0);
      if (fill) {
        next[q.no - 1] = a;
        filled += 1;
      } else if (had !== a) {
        differ.push(`${label} (đang ${had}, AI ${a})`);
      }
      marks[q.no - 1] = { answer: a, why: typeof s?.why === "string" ? s.why : "", filled: fill };
    }
    setAnswersById((m) => ({ ...m, [id]: next }));
    setSuggestById((m) => ({ ...m, [id]: marks }));
    const lines: string[] = [];
    if (filled > 0) lines.push(`AI gợi ý ${filled} câu còn trống — đối chiếu lại trước khi xuất bản.`);
    if (differ.length > 0) lines.push(`AI chọn khác đáp án đã có ở câu ${differ.join(", ")}.`);
    if (none.length > 0) lines.push(`AI không đưa ra đáp án cho câu ${none.join(", ")}.`);
    if (lines.length === 0) lines.push("AI chọn giống mọi đáp án đã có.");
    const warn = differ.length > 0 || none.length > 0;
    setAiNoteById((m) => ({ ...m, [id]: { warn, lines } }));
    setPopup({ ok: !warn, title: `${title}: AI đã gợi ý xong`, lines, draft: d });
  }

  /** The answer file was stored on the drafts: put its answers on the desk the same way. */
  function applyAnswerFile(given: GivenAnswers[], overwrite: boolean, saved: number) {
    setAnswersById((m) => {
      const next = { ...m };
      for (const g of given) next[g.draftId] = mergeGiven(m[g.draftId] ?? [], g.answers, overwrite);
      return next;
    });
    // An answer that now comes from the file is no longer an unchecked AI guess.
    setSuggestById((m) => {
      const next = { ...m };
      for (const g of given) {
        const sg = m[g.draftId];
        if (sg) next[g.draftId] = sg.map((s, i) => (g.answers[i] > 0 ? { ...s, filled: false } : s));
      }
      return next;
    });
    setAnswerFileOpen(false);
    setBulk({ busy: false, ok: true, text: `Đã nhập file đáp án: lưu đáp án vào ${saved} khối.` });
  }

  /** Re-read the kept PDF and add furigana / underlines to blocks nobody has formatted yet. */
  async function addMarks() {
    if (!(await leaveEditor())) return;
    setBulk({ busy: true, ok: true, text: "Đang đọc lại PDF để bổ sung furigana, gạch chân… (có thể mất vài phút)" });
    const res = await fetch(`/api/exam-import?marks=${jobId}`, { method: "POST" }).catch(() => null);
    if (!res?.ok) {
      setBulk({ busy: false, ok: false, text: res ? await errorOf(res) : "Mất kết nối khi đang bổ sung — bấm Tải lại để xem kết quả" });
      return;
    }
    const r = (await res.json()) as { drafts: number; changed: number; skipped: number; scanning?: number };
    await load();
    if (r.scanning) {
      setBulk({
        busy: false,
        ok: true,
        text: `AI đang đọc lại ${r.scanning} trang scan ở nền để bổ sung gạch chân (có thể mất nhiều phút). Xem tiến độ trong nhật ký lần nhập; bấm Tải lại để thấy các khối đã xong.`,
      });
      return;
    }
    setBulk({
      busy: false,
      ok: true,
      text: `Đã bổ sung furigana, gạch chân cho ${r.changed}/${r.drafts} khối chưa xử lý${r.skipped ? `, bỏ qua ${r.skipped} khối không rõ trang` : ""}.`,
    });
  }

  const empty = failed
    ? "Không tải được bản nháp (cần quyền admin nội dung). Đăng nhập lại rồi bấm Tải lại."
    : drafts === null
      ? "Đang tải…"
      : all.length === 0
        ? "Lần nhập này chưa tạo bản nháp nào. Nếu job còn chạy, đợi xong rồi bấm Tải lại; nếu job đã xong, xem log để biết lý do."
        : "Không còn khối nào cần duyệt.";

  return (
    <div className="exam-desk fixed inset-x-0 bottom-0 top-0 z-[45] flex flex-col text-[var(--sheet-ink)] lg:top-16 lg:z-30">
      {dialog}
      <header className="border-b border-[var(--sheet-rule)] bg-[var(--sheet)] px-3 pb-2 pt-2 sm:px-4 sm:pt-2.5">
        <div className="flex items-center gap-2 max-sm:overflow-x-auto max-sm:[&>*]:shrink-0 max-sm:[&>*]:whitespace-nowrap max-sm:[&>*]:!px-2.5 sm:flex-wrap sm:gap-x-4">
          <Link
            href="/admin/exams/import"
            onClick={(e) => {
              if (!editing.current) return;
              e.preventDefault();
              void leaveEditor().then((ok) => ok && router.push("/admin/exams/import"));
            }}
            className={deskButton}
          >
            Thoát
          </Link>
          <div className="hidden min-w-0 sm:block sm:flex-1 sm:basis-48">
            <h1 className="truncate text-lg font-semibold leading-6 tracking-tight">Duyệt bản nháp đề</h1>
            <p className="truncate text-xs text-[var(--muted-foreground)]" title={job?.fileName}>
              {job ? `${job.level}, ${job.fileName}` : "Đối chiếu text gốc, điền đáp án theo bảng 答案 rồi xuất bản"}
            </p>
          </div>
          {drafts && (
            <ul className="hidden flex-wrap gap-x-4 text-xs text-[var(--muted-foreground)] md:flex">
              {PROGRESS.map((k) => (
                <li key={k} className="flex items-center gap-1.5">
                  <span aria-hidden className={`h-2 w-2 rounded-full bg-current ${STATE_TEXT[k]}`} />
                  {STATE_LABEL[k]} <b className="tabular-nums text-[var(--sheet-ink)]">{counts[k] ?? 0}</b>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className={`${deskButton} lg:hidden`} aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}>
            Danh sách<span className="max-sm:hidden"> khối</span>
          </button>
          <button
            type="button"
            className={deskButton}
            disabled={bulk?.busy || !all.some(isOpen)}
            title="Đọc lại file PDF, thêm furigana và gạch chân vào các khối chưa xử lý (khối đã tự định dạng được giữ nguyên)"
            onClick={() => void addMarks()}
          >
            <span className="max-sm:hidden">Bổ sung furigana</span>
            <span className="sm:hidden">Furigana</span>
          </button>
          <button
            type="button"
            className={deskButton}
            disabled={explainRun?.status === "running" || all.length === 0}
            title="AI phân tích từng đáp án và viết giải thích cho mọi câu đã có đáp án (câu đã có giải thích được giữ). Chạy nền: bạn có thể sang trang khác"
            onClick={() => void startExplain(false)}
          >
            <span className="max-sm:hidden">✨ AI giải thích cả đề</span>
            <span className="sm:hidden">✨ Giải thích</span>
          </button>
          <button
            type="button"
            className={deskButton}
            disabled={bulk?.busy || !all.some(isOpen)}
            title="Điền đáp án cả lần nhập từ một file theo cấu trúc đề (file mẫu CSV hoặc 問題1: 3 1 4 2)"
            onClick={() => {
              void leaveEditor().then((ok) => ok && setAnswerFileOpen(true));
            }}
          >
            <span className="max-sm:hidden">Nhập file đáp án</span>
            <span className="sm:hidden">Đáp án</span>
          </button>
          <button type="button" className={deskButton} onClick={() => void load()}>
            Tải lại
          </button>
        </div>
        <div
          role="img"
          aria-label={`${all.filter((d) => !isOpen(d)).length}/${all.length} khối đã xử lý`}
          className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-[var(--sheet-rule)]"
        >
          {PROGRESS.map((k) => (
            <span key={k} className={`bg-current ${STATE_TEXT[k]}`} style={{ width: `${((counts[k] ?? 0) / Math.max(1, all.length)) * 100}%` }} />
          ))}
        </div>
        {explainRun && (
          <div role="status" className="mt-1.5 text-sm text-[var(--muted-foreground)]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-[var(--sheet-ink)]">
                {explainRun.status === "running" ? "AI đang viết giải thích" : explainRun.status === "done" ? "AI đã viết giải thích" : "Giải thích dừng giữa chừng"}
              </span>
              <span>
                {explainRun.done}/{explainRun.total} khối · {explainRun.written} câu{explainRun.failed ? ` · ${explainRun.failed} lỗi` : ""}
              </span>
              <Link href={`/admin/exams/import/${jobId}/log`} className="font-medium text-[var(--primary)] underline-offset-2 hover:underline">
                Xem log →
              </Link>
              {explainRun.status !== "running" && (
                <button type="button" className="underline underline-offset-2" onClick={() => void startExplain(true)} title="Viết lại cả những câu đã có giải thích">
                  Viết lại tất cả
                </button>
              )}
            </div>
            {explainRun.status === "running" && (
              <div className="mt-1 h-1.5 max-w-sm overflow-hidden rounded-full bg-[var(--sheet-rule)]">
                <div className="h-full bg-[var(--primary)] transition-all" style={{ width: `${explainRun.total ? (explainRun.done / explainRun.total) * 100 : 0}%` }} />
              </div>
            )}
          </div>
        )}
        {bulk && (
          <div role="status" className={`mt-1.5 text-sm ${bulk.ok ? "text-[var(--muted-foreground)]" : "text-[var(--bad)]"}`}>
            <p>
              {bulk.text}
              {bulk.published && (
                <>
                  {" "}
                  <Link href="/admin/exams" className="font-medium text-[var(--primary)] underline-offset-2 hover:underline">
                    Mở trang đề thi
                  </Link>
                </>
              )}
            </p>
            {bulk.published && bulk.published.warnings.length + bulk.published.skipped.length > 0 && (
              <details className="mt-1">
                <summary className="cursor-pointer text-xs font-medium">
                  {bulk.published.warnings.length} cảnh báo, {bulk.published.skipped.length} khối bỏ qua
                </summary>
                <ul className="mt-1 max-h-32 list-disc overflow-y-auto pl-5 text-xs">
                  {bulk.published.skipped.map((k) => (
                    <li key={`k${k.blockIndex}`}>
                      Khối {k.blockIndex + 1}: {k.reason}
                    </li>
                  ))}
                  {bulk.published.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </header>

      <div className="relative flex min-h-0 flex-1">
        <nav
          ref={rail}
          aria-label="Các khối của bản nháp"
          className={`${listOpen ? "absolute inset-y-0 left-0 z-20 flex shadow-2xl" : "hidden"} w-72 max-w-[85vw] shrink-0 flex-col border-r border-[var(--sheet-rule)] bg-[var(--sheet)] lg:static lg:flex lg:shadow-none`}
        >
          <div className="space-y-2 border-b border-[var(--sheet-rule)] p-3">
            {job && (
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="min-w-0 flex-1 truncate text-xs text-[var(--muted-foreground)]" title={setNameOf(job)}>
                  {job.kind === "practice" ? "Sách" : "Bộ đề"}: <b className="text-[var(--sheet-ink)]">{setNameOf(job)}</b>
                </p>
                <RenameField
                  jobId={jobId}
                  label="Đổi tên"
                  value={setNameOf(job)}
                  bodyOf={(setName) => ({ setName })}
                  disabled={!canRename}
                  onSaved={load}
                />
              </div>
            )}
            {job?.kind === "practice" && (
              <p className="text-xs text-[var(--muted-foreground)]">
                Xuất bản tạo một bài luyện cho mỗi dạng 問題 × 第N回; công khai từng bài ở trang Đề thi.
              </p>
            )}
            {sittings.length > 1 && (
              <select
                aria-label="Lọc theo đề"
                value={sittingFilter}
                onChange={(e) => {
                  const v = e.target.value;
                  void leaveEditor().then((ok) => ok && setSittingFilter(v));
                }}
                className="w-full rounded-lg border border-[var(--sheet-rule)] bg-[var(--sheet)] px-2 py-1.5 text-sm"
              >
                <option value="">Tất cả ({sittings.length} đề)</option>
                {sittings.map((n) => (
                  <option key={n} value={n}>
                    {n} ({sittingStats(n).done}/{sittingStats(n).total} khối xong)
                  </option>
                ))}
              </select>
            )}
            <div role="group" aria-label="Hiển thị" className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--desk)] p-1 text-xs font-medium">
              {(
                [
                  ["open", "Chưa xử lý"],
                  ["all", "Tất cả"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => {
                    void leaveEditor().then((ok) => ok && setFilter(value));
                  }}
                  className={`rounded-md py-1 ${filter === value ? "bg-[var(--sheet)] shadow-sm" : "text-[var(--muted-foreground)]"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
            {[...groups.entries()].map(([name, items]) => {
              const stats = sittingStats(name);
              const ready = readyOf(name).length;
              return (
                <section key={name}>
                  <div className="sticky top-0 z-10 border-b border-[var(--sheet-rule)] bg-[var(--sheet)] px-3 py-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="truncate text-sm font-semibold">{job?.kind === "practice" ? "Các khối của sách" : `Đề ${name}`}</h2>
                      <span className="shrink-0 text-xs tabular-nums text-[var(--muted-foreground)]">
                        {stats.done}/{stats.total} xong
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap justify-end">
                      {job?.kind !== "practice" && (
                        <RenameField
                          jobId={jobId}
                          label={name === "unknown" ? "Đặt tên kỳ thi để xuất bản" : "Đổi tên kỳ thi"}
                          value={name}
                          bodyOf={(to) => ({ sittings: [{ from: name, to }] })}
                          disabled={!canRename}
                          onSaved={async () => {
                            setSittingFilter("");
                            await load();
                          }}
                        />
                      )}
                    </div>
                    {ready > 0 && (name !== "unknown" || job?.kind === "practice") && (
                      <button
                        type="button"
                        className="mt-1.5 w-full rounded-lg border border-[var(--ok)]/50 bg-[var(--ok)]/10 py-1 text-xs font-semibold text-[var(--ok)] hover:bg-[var(--ok)]/20 disabled:opacity-50"
                        disabled={bulk?.busy}
                        onClick={() => void publishSitting(name)}
                      >
                        {job?.kind === "practice" ? "Xuất bản bài luyện" : "Xuất bản đề"} ({ready} khối sẵn sàng)
                      </button>
                    )}
                  </div>
                  <ul>
                    {items.map((d) => {
                      const state = stateOf(d, answersById[d._id]);
                      const active = d._id === currentId;
                      const total = questionsOf(d).length;
                      return (
                        <li key={d._id}>
                          <button
                            type="button"
                            aria-current={active ? "true" : undefined}
                            onClick={() => select(d)}
                            className={`flex w-full scroll-mt-20 items-center gap-2.5 border-l-[3px] py-2 pl-2.5 pr-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--primary)] ${
                              active ? "border-[var(--primary)] bg-[var(--primary)]/10" : "border-transparent hover:bg-[var(--desk)]"
                            }`}
                          >
                            <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full bg-current ${STATE_TEXT[state]}`} />
                            <span className="w-7 shrink-0 text-xs tabular-nums text-[var(--muted-foreground)]">{d.blockIndex + 1}</span>
                            <span className={`min-w-0 flex-1 truncate text-sm ${d.status === "discarded" ? "line-through opacity-60" : ""}`}>
                              {d.mondai ? (MONDAI_LABELS[d.mondai] ?? d.mondai) : "Chưa nhận ra dạng"}
                              <span className="sr-only">, {STATE_LABEL[state]}</span>
                            </span>
                            <span
                              className="shrink-0 text-xs tabular-nums text-[var(--muted-foreground)]"
                              title={isOpen(d) ? "Số câu đã có đáp án / tổng số câu" : "Số câu"}
                            >
                              {isOpen(d) ? `${total - missingCount(d, answersById[d._id])}/${total}` : total}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </nav>

        <main className="flex min-w-0 flex-1 flex-col">
          {current ? (
            <DraftBlock
              key={current._id}
              draft={current}
              jobId={jobId}
              showPage={showPage}
              setShowPage={setShowPage}
              answers={answersById[current._id] ?? []}
              setAnswers={(a) => setAnswersById((m) => ({ ...m, [current._id]: a }))}
              suggestions={suggestById[current._id] ?? []}
              setSuggestions={(sg) => setSuggestById((m) => ({ ...m, [current._id]: sg }))}
              suggesting={suggestingIds.has(current._id)}
              onSuggest={() => void suggest(current)}
              aiNote={aiNoteById[current._id] ?? null}
              setAiNote={(n) =>
                setAiNoteById((m) => {
                  const { [current._id]: _gone, ...rest } = m;
                  return n ? { ...rest, [current._id]: n } : rest;
                })
              }
              onChanged={load}
              onDone={(text) => setBulk({ busy: false, ok: true, text })}
              onEditingChange={(v) => {
                editing.current = v;
              }}
              onStep={step}
            />
          ) : (
            <p role="status" className="m-auto max-w-md px-6 text-center text-sm text-[var(--muted-foreground)]">
              {empty}
            </p>
          )}
        </main>
      </div>
      {popup && (
        <div
          role={popup.ok ? "status" : "alert"}
          className={`fixed bottom-4 right-4 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-xl border bg-[var(--sheet)] p-4 shadow-lg ${popup.ok ? "border-[var(--ok)]" : "border-[var(--warn)]"}`}
        >
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-[var(--sheet-ink)]">{popup.title}</p>
              {popup.lines.map((l) => (
                <p key={l} className="mt-1 text-[var(--muted-foreground)]">
                  {l}
                </p>
              ))}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2 text-xs">
              {popup.draft && popup.draft._id !== currentId && (
                <button
                  type="button"
                  className="font-semibold text-[var(--primary)] underline underline-offset-2"
                  onClick={() => {
                    if (popup.draft) void select(popup.draft);
                    setPopup(null);
                  }}
                >
                  Xem khối {popup.draft.blockIndex + 1} →
                </button>
              )}
              <button type="button" className="underline underline-offset-2" onClick={() => setPopup(null)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
      {answerFileOpen && (
        <AnswerFileDialog
          jobId={jobId}
          drafts={all}
          answersById={answersById}
          onApply={applyAnswerFile}
          onClose={() => setAnswerFileOpen(false)}
        />
      )}
    </div>
  );
}
