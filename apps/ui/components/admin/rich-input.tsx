"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Word-like text field: bold / italic / underline / furigana / text size shown as such,
 * stored as `<b>` `<i>` `<u>`, `<ruby=reading>base</ruby>` and `<size=percent>` tags.
 */

/** `r` is the furigana element a run belongs to (one object per element, so neighbours stay apart). */
type Fmt = { b: boolean; i: boolean; u: boolean; size?: string; r?: { reading: string }; a?: "center" | "right" | "left" };

/** Text sizes offered, with the `<font size>` the browser's `fontSize` command writes for each. */
export const TEXT_SIZES = [
  { label: "Nhỏ", font: "2", percent: "80" },
  { label: "Thường", font: "3", percent: "" },
  { label: "Lớn", font: "5", percent: "125" },
  { label: "Rất lớn", font: "6", percent: "150" },
];

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rubyHtml = (baseHtml: string, reading: string) => `<ruby>${baseHtml}<rt contenteditable="false">${reading}</rt></ruby>`;
/** Only the known tags become markup; everything else is escaped. */
const inlineHtml = (value: string) =>
  escapeHtml(value)
    .replace(/&lt;ruby=((?:(?!&[lg]t;)[^\n])+)&gt;((?:(?!&lt;\/?ruby)[\s\S])*)&lt;\/ruby&gt;/g, (_, reading: string, base: string) => rubyHtml(base, reading))
    .replace(/&lt;size=(80|125|150)&gt;/g, (_, p: string) => `<font size="${TEXT_SIZES.find((s) => s.percent === p)!.font}">`)
    .replace(/&lt;\/size&gt;/g, "</font>")
    .replace(/&lt;(\/?[biu])&gt;/g, "<$1>");

const LINE_ALIGN = /^<(center|right|left)>/;
const ROW = /^<tr>/;
const CELL = /<td(?:=(center|right))?>/g;
const isBlockLine = (l: string | undefined) => l !== undefined && (LINE_ALIGN.test(l) || ROW.test(l));

const cellHtml = (align: string | undefined, html: string) =>
  `<td${align ? ` data-align="${align}" style="text-align:${align}"` : ""}>${html ? (html.endsWith("<br>") ? html + "<br>" : html) : "<br>"}</td>`;
const tableHtml = (rows: string[]) =>
  `<table data-table><tbody>${rows
    .map((r) => {
      const parts = r.slice(4).split(CELL);
      let h = "<tr>";
      for (let k = 1; k < parts.length; k += 2) h += cellHtml(parts[k], inlineHtml(parts[k + 1] ?? "").replace(/&lt;br&gt;/g, "<br>"));
      return h + "</tr>";
    })
    .join("")}</tbody></table>`;

/** Aligned lines and tables become their own blocks; the other lines stay plain. */
const toHtml = (value: string) => {
  if (!/(^|\n)<(?:center|right|left|tr)>/.test(value)) return inlineHtml(value);
  const lines = value.split("\n");
  let html = "";
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (ROW.test(line)) {
      const rows: string[] = [];
      for (; i < lines.length && ROW.test(lines[i]); i += 1) rows.push(lines[i]);
      i -= 1;
      html += tableHtml(rows);
      continue;
    }
    const m = LINE_ALIGN.exec(line);
    if (m) {
      html += `<div data-align="${m[1]}" style="text-align:${m[1]}">${inlineHtml(line.slice(m[0].length))}</div>`;
      continue;
    }
    html += inlineHtml(line) + (i + 1 < lines.length && !isBlockLine(lines[i + 1]) ? "\n" : "");
  }
  // A table at the very end still needs a line to put the caret on.
  const last = lines.length - 1;
  if (ROW.test(lines[last]) || (lines[last] === "" && last > 0 && ROW.test(lines[last - 1]))) html += "<br>";
  return html;
};

/** The words picked for furigana, remembered while the popup holds the focus. */
export interface FuriganaPick {
  /** The words without any reading. */
  base: string;
  /** The reading they carry now; "" when none, or when several separate readings were picked. */
  reading: string;
  /** Whether there is any furigana to remove. */
  annotated: boolean;
  /** Where the words are on screen now (they move when the page scrolls). */
  rect: () => DOMRect;
  /** Replace the furigana with these pieces (`rt` = reading over `text`; none removes it). */
  apply: (pieces: { text: string; rt?: string }[]) => void;
  /** Give the field its focus and selection back. */
  restore: () => boolean;
}

const elementOf = (n: Node) => (n instanceof Element ? n : n.parentElement);

/**
 * Read the selection of a `RichInput` for furigana; `null` when there are no words
 * (on one line) to annotate. A caret or selection touching a furigana takes all of it.
 */
export function pickFurigana(): FuriganaPick | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0).cloneRange();
  const field = elementOf(range.commonAncestorContainer)?.closest<HTMLElement>('[role="textbox"][contenteditable="true"]');
  if (!field) return null;
  const first = elementOf(range.startContainer)?.closest("ruby");
  const last = elementOf(range.endContainer)?.closest("ruby");
  if (first) range.setStartBefore(first);
  if (last) range.setEndAfter(last);
  const picked = range.cloneContents();
  const readings = [...picked.querySelectorAll("ruby")].map((r) => r.querySelector("rt")?.textContent ?? "");
  const only = readings.length === 1 ? picked.querySelector("ruby")!.cloneNode(true) : null;
  picked.querySelectorAll("rt").forEach((rt) => rt.remove());
  const base = picked.textContent ?? "";
  if (!base.trim() || base.includes("\n") || picked.querySelector("br, div, p")) return null;

  const restore = () => {
    if (!range.startContainer.isConnected || !range.endContainer.isConnected) return false;
    field.focus({ preventScroll: true });
    const now = window.getSelection();
    now?.removeAllRanges();
    now?.addRange(range);
    return true;
  };

  return {
    base,
    // One furigana over exactly the picked words is "the reading"; a part of them is not.
    reading: only && only.textContent?.replace(readings[0], "") === base ? readings[0] : "",
    annotated: readings.length > 0,
    rect: () => range.getBoundingClientRect(),
    restore,
    // Goes through `insertHTML`, so Ctrl+Z undoes it.
    apply(pieces) {
      if (!restore()) return;
      let html = pieces
        .map((p) => {
          const rt = (p.rt ?? "").replace(/[<>\n]/g, "").trim();
          return rt ? rubyHtml(escapeHtml(p.text), escapeHtml(rt)) : escapeHtml(p.text);
        })
        .join("");
      // `insertHTML` drops the formatting around what it replaces, so put it back.
      for (const tag of ["u", "i", "b"]) {
        const around = elementOf(range.commonAncestorContainer)?.closest(tag);
        if ((around && field.contains(around)) || picked.querySelector(tag)) html = `<${tag}>${html}</${tag}>`;
      }
      const sized = elementOf(range.commonAncestorContainer)?.closest("font[size]") ?? picked.querySelector("font[size]");
      const size = sized && sized !== field ? sized.getAttribute("size") : null;
      if (size && /^[2356]$/.test(size)) html = `<font size="${size}">${html}</font>`;
      document.execCommand("insertHTML", false, html);
    },
  };
}

/** The editable DOM back to tagged text, whatever markup the browser produced. */
function serialize(root: HTMLElement): string {
  const runs: { text: string; f: Fmt }[] = [];
  let last = "";
  const push = (text: string, f: Fmt) => {
    if (!text) return;
    runs.push({ text, f });
    last = text[text.length - 1];
  };
  const plain: Fmt = { b: false, i: false, u: false };
  let inCell = false;
  const walk = (node: Node, f: Fmt) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = (node.textContent ?? "").replace(/ /g, " ");
      push(inCell ? t.replace(/\n/g, "<br>") : t, f);
      return;
    }
    if (!(node instanceof HTMLElement) || node.tagName === "RT" || node.tagName === "RP") return;
    if (node.tagName === "RUBY" && !f.r) {
      const reading = [...node.querySelectorAll("rt")].map((rt) => rt.textContent ?? "").join("").replace(/[<>\n]/g, "");
      const from = runs.length;
      node.childNodes.forEach((c) => walk(c, { ...f, r: { reading } }));
      // A reading covers its whole base: formats applied to part of it apply to all of it.
      const inner = runs.slice(from);
      const all: Fmt = {
        b: inner.some((x) => x.f.b),
        i: inner.some((x) => x.f.i),
        u: inner.some((x) => x.f.u),
        size: inner[0]?.f.size,
        r: reading && inner.length > 0 ? inner[0].f.r : undefined,
      };
      inner.forEach((x) => (x.f = all));
      return;
    }
    if (node.tagName === "TABLE") {
      if (last && last !== "\n") push("\n", f);
      node.querySelectorAll("tr").forEach((tr) => {
        push("<tr>", plain);
        [...tr.children].forEach((td) => {
          if (!(td instanceof HTMLElement) || (td.tagName !== "TD" && td.tagName !== "TH")) return;
          const al = td.dataset.align ?? td.style.textAlign;
          push(al === "center" || al === "right" ? `<td=${al}>` : "<td>", plain);
          inCell = true;
          td.childNodes.forEach((c) => walk(c, f));
          inCell = false;
          // The browser keeps one <br> at the end of a cell to hold the caret: not a line break.
          if (runs[runs.length - 1]?.text === "<br>") runs.pop();
        });
        push("\n", plain);
      });
      return;
    }
    if (node.tagName === "BR" && inCell) {
      push("<br>", plain);
      return;
    }
    if (node.tagName === "BR") {
      push("\n", f);
      if (f.a) push(`<${f.a}>`, { b: false, i: false, u: false });
      return;
    }
    const s = node.style;
    const next = { ...f };
    if (node.tagName === "B" || node.tagName === "STRONG") next.b = true;
    if (node.tagName === "I" || node.tagName === "EM") next.i = true;
    if (node.tagName === "U") next.u = true;
    if (node.tagName === "FONT" && node.hasAttribute("size")) {
      next.size = TEXT_SIZES.find((x) => x.font === node.getAttribute("size"))?.percent || undefined;
    }
    if (s.fontWeight) next.b = s.fontWeight === "bold" || Number(s.fontWeight) >= 600;
    if (s.fontStyle) next.i = s.fontStyle === "italic";
    if (s.textDecorationLine.includes("underline")) next.u = true;
    if ((node.tagName === "DIV" || node.tagName === "P") && !inCell && last && last !== "\n") push("\n", f);
    const align = node.dataset.align;
    if (align === "center" || align === "right" || align === "left") {
      next.a = align;
      push(`<${align}>`, { b: false, i: false, u: false });
      node.childNodes.forEach((c) => walk(c, next));
      push("\n", f);
      return;
    }
    node.childNodes.forEach((c) => walk(c, next));
  };
  root.childNodes.forEach((c) => walk(c, { b: false, i: false, u: false }));

  let out = "";
  // Open tags, outermost first; furigana is innermost so an underline runs across it unbroken.
  let open: (string | { reading: string })[] = [];
  const openTag = (t: string | { reading: string }) => (typeof t === "string" ? `<${t}>` : `<ruby=${t.reading}>`);
  const closeTag = (t: string | { reading: string }) => (typeof t === "string" ? `</${t.split("=")[0]}>` : "</ruby>");
  const switchTo = (want: typeof open) => {
    let keep = 0;
    while (keep < open.length && open[keep] === want[keep]) keep += 1;
    out += open.slice(keep).reverse().map(closeTag).join("") + want.slice(keep).map(openTag).join("");
    open = want;
  };
  for (const r of runs) {
    const size = r.f.size ? [`size=${r.f.size}`] : [];
    const want = [...size, ...(["b", "i", "u"] as const).filter((t) => r.f[t]), ...(r.f.r ? [r.f.r] : [])];
    // Formatting never runs across a line, so every line stands on its own.
    r.text.split("\n").forEach((part, n) => {
      if (n > 0) {
        switchTo([]);
        out += "\n";
      }
      if (part) {
        switchTo(want);
        out += part;
      }
    });
  }
  switchTo([]);
  return out.replace(/\n$/, ""); // the browser's caret placeholder
}

/** Index of the line a point of a `RichInput` is on. */
function lineAt(field: HTMLElement, container: Node, offset: number): number {
  const r = document.createRange();
  r.setStart(field, 0);
  r.setEnd(container, offset);
  const tmp = document.createElement("div");
  tmp.appendChild(r.cloneContents());
  let n: Element = tmp;
  while (n.lastElementChild && n.lastChild === n.lastElementChild && !["BR", "RUBY"].includes(n.lastElementChild.tagName)) n = n.lastElementChild;
  n.appendChild(document.createTextNode("\u0000"));
  const s = serialize(tmp);
  return s.slice(0, s.indexOf("\u0000")).split("\n").length - 1;
}

/** Align the line(s) the selection touches; `false` when no field holds the selection. */
export function alignSelection(align: "left" | "center" | "right"): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;
  const range = sel.getRangeAt(0);
  const field = elementOf(range.commonAncestorContainer)?.closest<HTMLElement>('[role="textbox"][contenteditable="true"]');
  if (!field) return false;
  // Cells the selection touches (a caret in one, a few of them, or the whole table) are aligned themselves.
  const cells = [...field.querySelectorAll<HTMLElement>("td, th")].filter((c) => range.intersectsNode(c));
  cells.forEach((c) => {
    if (align === "left") {
      delete c.dataset.align;
      c.style.textAlign = "";
    } else {
      c.dataset.align = align;
      c.style.textAlign = align;
    }
  });
  const from = lineAt(field, range.startContainer, range.startOffset);
  const to = lineAt(field, range.endContainer, range.endOffset);
  const lines = serialize(field).split("\n");
  let touched = 0;
  for (let i = from; i <= to && i < lines.length; i += 1) {
    if (ROW.test(lines[i])) continue; // table rows are aligned cell by cell
    lines[i] = `<${align}>${lines[i].replace(LINE_ALIGN, "")}`;
    touched += 1;
  }
  if (touched === 0 && cells.length > 0) {
    field.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }
  field.innerHTML = toHtml(lines.join("\n"));
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.focus({ preventScroll: true });
  return true;
}

export interface CaretFormat {
  b: boolean;
  i: boolean;
  u: boolean;
  /** Text size in percent ("" = normal). */
  size: string;
  align: "left" | "center" | "right";
  furigana: boolean;
  list: "dot" | "dash" | "num" | null;
}

function listAtCaret(field: HTMLElement, sel: Selection): "dot" | "dash" | "num" | null {
  if (!sel.anchorNode || start0(sel)?.closest("td, th")) return null;
  const line = serialize(field).split("\n")[lineAt(field, sel.anchorNode, sel.anchorOffset)] ?? "";
  const m = LIST_PREFIX.exec(line);
  if (!m) return null;
  const c = line.slice(m[1].length);
  return c.startsWith("-") ? "dash" : /^\d/.test(c) ? "num" : "dot";
}
const start0 = (sel: Selection) => (sel.anchorNode ? elementOf(sel.anchorNode) : null);

/** The formats at the caret of the field being edited; `null` when no field holds the selection. */
export function formatAtCaret(): CaretFormat | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const start = elementOf(sel.getRangeAt(0).startContainer);
  const field = start?.closest<HTMLElement>('[role="textbox"][contenteditable="true"]');
  if (!field || !start) return null;
  const block = start.closest<HTMLElement>("[data-align]");
  const a = block && field.contains(block) ? block.dataset.align : undefined;
  const font = document.queryCommandValue("fontSize");
  return {
    b: document.queryCommandState("bold"),
    i: document.queryCommandState("italic"),
    u: document.queryCommandState("underline"),
    size: TEXT_SIZES.find((s) => s.font === font)?.percent ?? "",
    align: a === "center" || a === "right" ? a : "left",
    furigana: !!start.closest("ruby"),
    list: listAtCaret(field, sel),
  };
}

/** Where the caret was when a field last lost focus (the toolbar's number boxes take it away). */
let lastCaret: { field: HTMLElement; range: Range } | null = null;

const FIELD = '[role="textbox"][contenteditable="true"]';

/** Put a `rows` × `cols` table at the caret; `false` when there is no field or the caret is in a table. */
export function insertTable(rows: number, cols: number): boolean {
  const live = window.getSelection();
  let field = live && live.rangeCount > 0 ? elementOf(live.getRangeAt(0).commonAncestorContainer)?.closest<HTMLElement>(FIELD) : null;
  if (!field && lastCaret?.field.isConnected) {
    field = lastCaret.field;
    field.focus({ preventScroll: true });
    live?.removeAllRanges();
    live?.addRange(lastCaret.range);
  }
  const at = live && live.rangeCount > 0 ? live.getRangeAt(0) : null;
  if (!field || !at || elementOf(at.startContainer)?.closest("table")) return false;
  const r = Math.min(Math.max(Math.trunc(rows) || 1, 1), 30);
  const c = Math.min(Math.max(Math.trunc(cols) || 1, 1), 10);
  const body = `<tr>${cellHtml(undefined, "").repeat(c)}</tr>`.repeat(r);
  document.execCommand("insertHTML", false, `<table data-table data-new><tbody>${body}</tbody></table><br>`);
  // Always leave an empty line under the table to keep typing on (the browser may drop the <br>).
  const made = field.querySelector("table[data-new]");
  if (made) {
    made.removeAttribute("data-new");
    if (made.nextSibling?.nodeName !== "BR") made.after(document.createElement("br"));
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  return true;
}

export type TableAction = "addRow" | "addCol" | "delRow" | "delCol" | "delTable";

/** Change the table the caret is in; `false` when it is not in one. */
export function tableAction(action: TableAction): boolean {
  const sel = window.getSelection();
  const td = sel && sel.rangeCount > 0 ? elementOf(sel.getRangeAt(0).startContainer)?.closest<HTMLTableCellElement>("td, th") : null;
  const table = td?.closest("table");
  const field = table?.closest<HTMLElement>(FIELD);
  if (!td || !table || !field) return false;
  const tr = td.parentElement as HTMLTableRowElement;
  const idx = td.cellIndex;
  const rowsOf = () => [...table.rows];
  const blank = () => {
    const n = document.createElement("td");
    n.innerHTML = "<br>";
    return n;
  };
  if (action === "addRow") {
    const row = document.createElement("tr");
    [...tr.cells].forEach((cell) => {
      const n = blank();
      if (cell.dataset.align) {
        n.dataset.align = cell.dataset.align;
        n.style.textAlign = cell.dataset.align;
      }
      row.appendChild(n);
    });
    tr.after(row);
  } else if (action === "addCol") {
    rowsOf().forEach((row) => row.cells[idx]?.after(blank()));
  } else if (action === "delRow") {
    tr.remove();
    if (table.rows.length === 0) table.remove();
  } else if (action === "delCol") {
    rowsOf().forEach((row) => row.cells[idx]?.remove());
    if (!table.rows[0]?.cells.length) table.remove();
  } else {
    table.remove();
  }
  field.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}

/** Tab walks the cells of a table; past the last one it adds a row, like a word processor. */
function tabInTable(e: React.KeyboardEvent): boolean {
  const sel = window.getSelection();
  const td = sel && sel.rangeCount > 0 ? elementOf(sel.getRangeAt(0).startContainer)?.closest<HTMLTableCellElement>("td, th") : null;
  const table = td?.closest("table");
  if (!td || !table) return false;
  e.preventDefault();
  const cells = [...table.querySelectorAll<HTMLTableCellElement>("td, th")];
  let at = cells.indexOf(td) + (e.shiftKey ? -1 : 1);
  if (at >= cells.length) {
    tableAction("addRow");
    at = [...table.querySelectorAll("td, th")].indexOf(td) + 1;
  }
  const target = [...table.querySelectorAll<HTMLTableCellElement>("td, th")][Math.max(0, at)];
  if (target) {
    const r = document.createRange();
    r.selectNodeContents(target);
    r.collapse(true);
    sel?.removeAllRanges();
    sel?.addRange(r);
  }
  return true;
}

const LIST_PREFIX = /^((?:<(?:center|right|left)>)?(?:<[^<>\n]+>)*)(?:[・･]|-\s|\d+[.．)]\s?)/;

/**
 * Enter on a list line (・ - 1.): the next line gets the same mark (the next number); on a line
 * that has only the mark, the list ends. `null` when the caret is not on a list line.
 */
function listContinuation(field: HTMLElement): { prefix: string; end: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed || !sel.anchorNode || !field.contains(sel.anchorNode)) return null;
  const line = serialize(field).split("\n")[lineAt(field, sel.anchorNode, sel.anchorOffset)] ?? "";
  const m = LIST_PREFIX.exec(line);
  if (!m) return null;
  const mark = line.slice(m[1].length, m[0].length);
  const body = line.slice(m[0].length).replace(/<[^<>\n]*>/g, "").trim();
  const n = /^\d+/.exec(mark);
  const prefix = n ? `${Number(n[0]) + 1}. ` : mark.startsWith("-") ? "- " : "・";
  return { prefix, end: body ? 0 : mark.length };
}

/** Take the mark of an empty list line off, keeping the caret there. */
function leaveList(chars: number) {
  const sel = window.getSelection();
  for (let i = 0; i < chars; i += 1) sel?.modify("extend", "backward", "character");
  document.execCommand("delete");
}

/**
 * Number or bullet the selected lines: `dot` ・, `dash` -, `num` 1. 2. 3. — typed into the text,
 * so it prints as it reads. The same button again takes it off.
 */
export function listSelection(kind: "dot" | "dash" | "num"): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;
  const range = sel.getRangeAt(0);
  const field = elementOf(range.commonAncestorContainer)?.closest<HTMLElement>('[role="textbox"][contenteditable="true"]');
  if (!field) return false;
  const from = lineAt(field, range.startContainer, range.startOffset);
  const to = lineAt(field, range.endContainer, range.endOffset);
  const lines = serialize(field).split("\n");
  const picked: number[] = [];
  for (let i = from; i <= to && i < lines.length; i += 1) if (!ROW.test(lines[i])) picked.push(i);
  if (picked.length === 0) return false;
  const mark = (n: number) => (kind === "dot" ? "・" : kind === "dash" ? "- " : `${n}. `);
  const same = (l: string) => {
    const m = LIST_PREFIX.exec(l);
    if (!m) return false;
    const body = l.slice(m[1].length);
    return kind === "dot" ? body.startsWith("・") || body.startsWith("･") : kind === "dash" ? body.startsWith("-") : /^\d/.test(body);
  };
  const off = picked.every((i) => same(lines[i]));
  picked.forEach((i, n) => {
    const m = LIST_PREFIX.exec(lines[i]);
    const head = m ? m[1] : (LINE_ALIGN.exec(lines[i])?.[0] ?? "");
    const rest = lines[i].slice(m ? m[0].length : head.length);
    lines[i] = head + (off ? "" : mark(n + 1)) + rest;
  });
  field.innerHTML = toHtml(lines.join("\n"));
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.focus({ preventScroll: true });
  return true;
}

export function RichInput({
  value,
  onChange,
  multiline = true,
  className,
  placeholder,
  label,
  onFocus,
  onBlur,
}: {
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  className?: string;
  placeholder?: string;
  label?: string;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const emitted = useRef<string | null>(null);
  // Only rewrite the DOM for a change made elsewhere, so the caret and undo history survive typing.
  useLayoutEffect(() => {
    if (!ref.current || emitted.current === value) return;
    ref.current.innerHTML = toHtml(value);
    emitted.current = value;
  }, [value]);
  return (
    <div
      ref={ref}
      role="textbox"
      aria-multiline={multiline}
      aria-label={label ?? placeholder}
      contentEditable
      suppressContentEditableWarning
      data-placeholder={placeholder}
      onFocus={() => {
        document.execCommand("styleWithCSS", false, "false");
        onFocus?.();
      }}
      onBlur={() => {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && ref.current?.contains(sel.anchorNode)) lastCaret = { field: ref.current, range: sel.getRangeAt(0).cloneRange() };
        onBlur?.();
      }}
      onInput={(e) => {
        const next = serialize(e.currentTarget);
        emitted.current = next;
        onChange(next);
      }}
      onKeyDown={(e) => {
        if (e.key === "Tab" && !e.nativeEvent.isComposing && tabInTable(e)) return;
        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        if (!multiline) return;
        const inCell = !!elementOf(window.getSelection()?.anchorNode ?? e.currentTarget)?.closest("td, th");
        const next = inCell || !ref.current ? null : listContinuation(ref.current);
        if (next && next.end > 0) {
          leaveList(next.end);
          return;
        }
        document.execCommand("insertLineBreak");
        if (next) document.execCommand("insertText", false, next.prefix);
      }}
      onPaste={(e) => {
        // Paste as plain text: styles copied from a web page / PDF viewer must not sneak in.
        e.preventDefault();
        const text = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
        document.execCommand("insertText", false, multiline ? text : text.replace(/\n+/g, " "));
      }}
      onDrop={(e) => e.preventDefault()}
      className={`block w-full whitespace-pre-wrap break-words outline-none [&_rt]:select-none [&_rt]:text-[0.55em] [&_u]:underline-offset-4 [&_table]:my-2 [&_table]:border-collapse [&_td]:min-w-[3rem] [&_td]:border [&_td]:border-[var(--sheet-rule)] [&_td]:px-2 [&_td]:py-1 [&_td]:align-top [&_font[size='2']]:text-[0.8em] [&_font[size='3']]:text-[1em] [&_font[size='5']]:text-[1.25em] [&_font[size='6']]:text-[1.5em] empty:before:font-normal empty:before:text-[var(--muted-foreground)] empty:before:content-[attr(data-placeholder)] ${className ?? ""}`}
    />
  );
}
