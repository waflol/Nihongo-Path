import type { DraftSegment, SubtitleIssue } from "./subtitles.js";

/**
 * The text a person copies from YouTube's "Show transcript" panel (NP-709):
 * a time per caption — on its own line or before the text — and no end times.
 * The captions are cut every few seconds, often mid-sentence, so they are
 * joined and re-cut at 。？！ into sentences. A boundary inside a caption gets
 * its time by position in the caption (approximate — the admin can nudge it).
 */

/** `0:09`, `12:05`, `1:02:03`, optionally followed by text on the same line. */
const STAMP = /^(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)(?!\d)\s*(.*)$/;
/** The panel's spoken label of a time: "9 giây", "1 minute, 5 seconds". */
const SPOKEN_UNIT = String.raw`\d+\s*(?:giờ|phút|giây|hours?|minutes?|seconds?|時間|分|秒)`;
const SPOKEN = new RegExp(String.raw`^${SPOKEN_UNIT}(?:[,、]?\s*(?:and\s+)?${SPOKEN_UNIT})*\s*`, "i");
const JA = /[぀-ヿ㐀-䶿一-鿿々〆ヶ、。？！]/;
/** Sound notes such as [音楽] or (applause) are not sentences. */
const NOTE = /[[［][^\]］]*[\]］]/g;
const SENTENCE_END = /[。？！?!]/;
/** A "sentence" longer than this is cut at the next caption boundary. */
const SOFT_MAX = 60;
const HARD_MAX = 280;
/** How long the last caption is taken to last. */
const LAST_MS = 5000;

export function looksLikeTranscript(raw: string): boolean {
  if (raw.includes("-->")) return false;
  return raw.split(/\r?\n/).filter((l) => STAMP.test(l.trim())).length >= 2;
}

type Caption = { startMs: number; text: string; line: number };

/** Join two pieces: no space between Japanese text, one space between Latin words. */
const glue = (a: string, b: string) => (!a || !b || JA.test(a.slice(-1)) || JA.test(b[0]) ? a + b : `${a} ${b}`);

/** Drop the spaces auto captions put between Japanese words. */
const tidy = (t: string) =>
  t
    .replace(NOTE, "")
    .replace(/\s+/g, " ")
    .replace(/(?<=[぀-ヿ㐀-鿿々、。？！?!]) (?=[぀-ヿ㐀-鿿々、。？！?!])/g, "")
    .trim();

function readCaptions(raw: string): { captions: Caption[]; errors: SubtitleIssue[] } {
  const captions: Caption[] = [];
  const errors: SubtitleIssue[] = [];
  let open: Caption | null = null;
  const close = () => {
    if (!open) return;
    open.text = tidy(open.text);
    if (open.text) captions.push(open);
    open = null;
  };
  raw.split(/\r?\n/).forEach((rawLine, i) => {
    const line = rawLine.trim();
    if (!line) return;
    const m = STAMP.exec(line);
    if (m) {
      close();
      const [, h = "0", min, sec, rest] = m;
      const startMs = ((Number(h) * 60 + Number(min)) * 60 + Number(sec)) * 1000;
      const last = captions[captions.length - 1];
      if (last && startMs < last.startMs) errors.push({ line: i + 1, message: "Mốc thời gian nhỏ hơn đoạn trước" });
      else open = { startMs, text: rest.replace(SPOKEN, ""), line: i + 1 };
      return;
    }
    // A chapter title before the first time is ignored.
    if (!open) return;
    const body = open.text ? line : line.replace(SPOKEN, "");
    open.text = glue(open.text, body);
  });
  close();
  return { captions, errors };
}

export function parseTranscript(raw: string): { segments: DraftSegment[]; errors: SubtitleIssue[] } {
  const { captions, errors } = readCaptions(raw);

  // Pieces: each caption cut at sentence punctuation, with an estimated time span.
  const pieces: { text: string; startMs: number; endMs: number; ends: boolean }[] = [];
  captions.forEach((c, i) => {
    const next = captions[i + 1]?.startMs;
    const endMs = next !== undefined && next > c.startMs ? next : c.startMs + LAST_MS;
    const parts = c.text.match(/[^。？！?!]*[。？！?!]+|[^。？！?!]+$/g) ?? [c.text];
    let at = 0;
    for (const part of parts) {
      const from = c.startMs + Math.round(((endMs - c.startMs) * at) / c.text.length);
      at += part.length;
      const to = c.startMs + Math.round(((endMs - c.startMs) * at) / c.text.length);
      pieces.push({ text: part.trim(), startMs: from, endMs: to, ends: SENTENCE_END.test(part.slice(-1)) });
    }
  });

  const segments: DraftSegment[] = [];
  let open: { text: string; startMs: number; endMs: number } | null = null;
  const push = () => {
    if (open?.text) {
      const prevEnd = segments[segments.length - 1]?.endMs ?? 0;
      const startMs = Math.max(open.startMs, prevEnd);
      segments.push({ text: open.text, startMs, endMs: Math.max(open.endMs, startMs + 1) });
    }
    open = null;
  };
  for (const p of pieces) {
    if (!p.text) continue;
    if (open && open.text.length + p.text.length > HARD_MAX) push();
    open = open ? { text: glue(open.text, p.text), startMs: open.startMs, endMs: p.endMs } : { text: p.text, startMs: p.startMs, endMs: p.endMs };
    if (p.ends || open.text.length >= SOFT_MAX) push();
  }
  push();
  return { segments, errors };
}
