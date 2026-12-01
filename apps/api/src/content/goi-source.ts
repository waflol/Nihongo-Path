/**
 * Maps the Super Goi (superhonki.com/goi) textbook and industry word lists to
 * shared flashcard decks: one deck per textbook lesson / Unit and one per
 * industry. Pure — the source files are parsed as JSON, never executed.
 */
import { parseJaMarkup } from "./ja-markup.js";

export const GOI_PROVIDER = "superhonki-goi";

export type GoiPartOfSpeech = "verb" | "noun" | "noun-suru" | "adjective" | "adjective-na" | "adverb" | "phrase";

export interface GoiCard {
  sourceId: string;
  front: string;
  back: string;
  reading: string;
  hanViet: string;
  partOfSpeech: Exclude<GoiPartOfSpeech, "noun-suru"> | "";
  partsOfSpeech: GoiPartOfSpeech[];
  examples: { sentence: string; translation: string }[];
  order: number;
}

export interface GoiDeck {
  /** Stable identity of the deck across re-imports (`book:…` / `industry:…`). */
  systemKey: string;
  title: string;
  summary: string;
  category: string;
  level?: string;
  cards: GoiCard[];
}

type Row = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const rows = (v: unknown): Row[] =>
  Array.isArray(v) ? v.filter((x): x is Row => !!x && typeof x === "object") : [];

/**
 * Read the `MD.register({...});` / `MD.registerBooks({...});` calls of a data
 * file. Anything else in the file (other than comments) is rejected.
 */
export function parseGoiCalls(source: string): { call: string; data: Row }[] {
  const text = source.replace(/^﻿/, "");
  const skip = /(?:\s|;|\/\*[\s\S]*?\*\/|\/\/[^\n]*)*/y;
  const head = /MD\.(register|registerBooks)\(/y;
  const out: { call: string; data: Row }[] = [];
  let at = 0;
  for (;;) {
    skip.lastIndex = at;
    skip.exec(text);
    at = skip.lastIndex;
    if (at >= text.length) break;
    head.lastIndex = at;
    const match = head.exec(text);
    if (!match) throw new Error(`Unsupported goi source near offset ${at}`);
    const start = head.lastIndex;
    let depth = 0;
    let quoted = false;
    let end = start;
    for (; end < text.length; end++) {
      const c = text[end];
      if (quoted) {
        if (c === "\\") end++;
        else if (c === '"') quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) break;
    }
    if (text[start] !== "{" || depth !== 0 || text[end + 1] !== ")") {
      throw new Error("Malformed goi source call");
    }
    out.push({ call: match[1], data: JSON.parse(text.slice(start, end + 1)) as Row });
    at = end + 2;
  }
  return out;
}

/** The written form and the kana reading of `漢字[かんじ]` markup (`{…}` and word spaces dropped). */
function plain(markup: string): { surface: string; kana: string } {
  const parts = parseJaMarkup(markup.replace(/ /g, ""));
  return {
    surface: parts.map((p) => p.text).join(""),
    kana: parts.map((p) => p.rt ?? p.text).join(""),
  };
}

const POS: Record<string, GoiCard["partOfSpeech"]> = {
  v1: "verb",
  v2: "verb",
  n: "noun",
  "adj-i": "adjective",
  "adj-na": "adjective-na",
  adv: "adverb",
  exp: "phrase",
};

function partsOfSpeech(raw: string): Pick<GoiCard, "partOfSpeech" | "partsOfSpeech"> {
  const codes = raw.split(",").map((c) => c.trim());
  const all: GoiPartOfSpeech[] = [];
  for (const code of codes) {
    // する-verbs: with `n` it is a noun that takes する, alone it is a verb.
    const mapped: GoiPartOfSpeech | "" | undefined =
      code === "v3" ? (codes.includes("n") ? "noun-suru" : "verb") : POS[code];
    if (mapped && !all.includes(mapped)) all.push(mapped);
  }
  const primary = all.find((p): p is Exclude<GoiPartOfSpeech, "noun-suru"> => p !== "noun-suru") ?? "";
  return { partOfSpeech: primary, partsOfSpeech: all };
}

function card(item: Row, order: number): GoiCard | null {
  const sourceId = str(item.id);
  const { surface } = plain(str(item.w));
  const back = str(item.vi);
  if (!sourceId || !surface || !back) return null;
  const reading = str(item.r).replace(/ /g, "");
  // The collocation first (the source teaches words in phrases), then the sentence.
  const examples = (
    [
      [item.c, item.cv],
      [item.e, item.ev],
    ] as const
  ).flatMap(([ja, vi]) => {
    const sentence = plain(str(ja)).surface;
    return sentence ? [{ sentence, translation: str(vi) }] : [];
  });
  return {
    sourceId,
    front: surface,
    back,
    // Kana-only words carry no separate reading.
    reading: /[一-鿿々0-9０-９]/.test(surface) && reading !== surface ? reading : "",
    hanViet: str(item.hv),
    ...partsOfSpeech(str(item.p)),
    examples,
    order,
  };
}

function itemsById(sources: string[]): Map<string, Row> {
  const byId = new Map<string, Row>();
  for (const source of sources) {
    for (const { call, data } of parseGoiCalls(source)) {
      if (call !== "register") continue;
      for (const topic of rows(data.topics)) {
        for (const item of rows(topic.items)) byId.set(str(item.id), item);
      }
    }
  }
  return byId;
}

/**
 * Textbook decks, in book then lesson order. `sources` are `giaotrinh.js` plus
 * every level file its lessons point into; a missing word is an error, so a
 * partial download never produces silently shortened lessons.
 */
export function mapGoiBooks(sources: string[]): GoiDeck[] {
  const byId = itemsById(sources);
  const books = sources
    .flatMap(parseGoiCalls)
    .filter((c) => c.call === "registerBooks")
    .flatMap((c) => rows(c.data.books));
  return books.flatMap((book) => {
    const bookId = str(book.id);
    const name = str(book.name);
    const short = str(book.short) || name;
    return rows(book.units).map((unit): GoiDeck => {
      const n = str(unit.n);
      const vi = str(unit.vi);
      // Minna calls its lessons "Bài N" in `vi`; Mimikara units carry a topic there.
      const label = bookId === "minna" ? vi : `${/^\d+$/.test(n) ? `Unit ${n}` : n}: ${vi}`;
      const cards = (Array.isArray(unit.ids) ? unit.ids : []).map((id, i) => {
        const item = byId.get(str(id));
        if (!item) throw new Error(`${bookId} unit ${n}: unknown word ${str(id)}`);
        return card(item, i + 1);
      });
      return {
        systemKey: `book:${bookId}:${n}`,
        title: `${short} · ${label}`,
        summary: `Từ vựng theo thứ tự giáo trình ${name}. Nguồn: Super Goi (Minh Dokkai).`,
        category: short,
        level: str(unit.lv).toUpperCase() || undefined,
        cards: cards.filter((c): c is GoiCard => c !== null),
      };
    });
  });
}

/** One deck per industry from `nganh.js`. */
export function mapGoiIndustries(source: string): GoiDeck[] {
  return parseGoiCalls(source)
    .filter((c) => c.call === "register" && str(c.data.level) === "nganh")
    .flatMap((c) => rows(c.data.topics))
    .map((topic): GoiDeck => {
      const desc = str(topic.desc);
      return {
        systemKey: `industry:${str(topic.id)}`,
        title: `Ngành: ${str(topic.vi)}`,
        summary: `${desc}${desc ? " " : ""}Nguồn: Super Goi (Minh Dokkai).`,
        category: "Chuyên ngành",
        cards: rows(topic.items)
          .map((item, i) => card(item, i + 1))
          .filter((x): x is GoiCard => x !== null),
      };
    });
}
