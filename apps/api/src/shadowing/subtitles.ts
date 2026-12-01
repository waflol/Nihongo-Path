/**
 * Subtitle import + segment checks for shadowing lessons (NP-703, plan-shadowing §4.2).
 *
 * Pure functions, no I/O — the admin pastes / uploads an SRT or WebVTT file,
 * the API turns it into draft segments and reports every problem against the
 * line of the file it came from (T-P7-12).
 */
import { looksLikeTranscript, parseTranscript } from "./transcript.js";

export const MAX_SEGMENTS = 400;
export const MAX_TEXT = 300;
export const MAX_READING = 600;
export const MAX_TRANSLATION = 500;
/** Six hours — longer than any lesson; guards against typos like 99:00:00. */
export const MAX_MS = 6 * 3600 * 1000;

export type SourceKind = "tts" | "audio" | "youtube";

export interface DraftSegment {
  startMs?: number;
  endMs?: number;
  text: string;
  reading?: string;
  translation?: string;
}

export interface SubtitleIssue {
  /** 1-based line of the pasted file. */
  line: number;
  message: string;
}

export interface ParsedSubtitles {
  format: "srt" | "vtt" | "youtube";
  segments: DraftSegment[];
  errors: SubtitleIssue[];
}

const TIME = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/;
/** Hiragana, katakana or CJK ideographs — a line in Japanese. */
const JAPANESE = /[぀-ヿ㐀-䶿一-鿿々〆ヶ]/;

/** `00:01:02,500` / `01:02.5` → milliseconds; `null` when malformed. */
export function parseTimestamp(raw: string): number | null {
  const m = TIME.exec(raw.trim());
  if (!m) return null;
  const [, h = "0", min, sec, frac] = m;
  if (Number(min) > 59 || Number(sec) > 59) return null;
  const ms = Number(frac.padEnd(3, "0"));
  return ((Number(h) * 60 + Number(min)) * 60 + Number(sec)) * 1000 + ms;
}

/** Drop markup a subtitle line may carry: `<i>`, `<v Speaker>`, `<00:01.000>`, `{\an8}`, entities. */
function cleanLine(line: string): string {
  return line
    .replace(/<[^>]*>/g, "")
    .replace(/\{\\[^}]*\}/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

/**
 * Split a cue's lines into the Japanese sentence and its translation:
 * lines with kana / kanji are the sentence, the rest the translation. A cue
 * with no Japanese at all keeps everything as the sentence (the checks then
 * leave it to the admin).
 */
function splitCue(lines: string[]): { text: string; translation?: string } {
  const ja = lines.filter((l) => JAPANESE.test(l));
  if (ja.length === 0) return { text: lines.join(" ").trim() };
  const other = lines.filter((l) => !JAPANESE.test(l));
  const translation = other.join(" ").trim();
  return { text: ja.join("").trim(), ...(translation ? { translation } : {}) };
}

/**
 * Parse an SRT or WebVTT file into segments. Problems never throw: each one
 * is reported with its line number so the admin can fix the file and retry.
 * Checks: well-formed timing, end after start, starts never go back, cues do
 * not overlap, no empty sentence, at most {@link MAX_SEGMENTS} cues.
 */
export function parseSubtitles(raw: string): ParsedSubtitles {
  if (looksLikeTranscript(raw)) {
    const { segments, errors } = parseTranscript(raw);
    if (segments.length === 0 && errors.length === 0) errors.push({ line: 1, message: "Không tìm thấy câu nào trong bản chép lời" });
    if (segments.length > MAX_SEGMENTS) errors.push({ line: 1, message: `Tối đa ${MAX_SEGMENTS} câu mỗi bài (bản chép lời có ${segments.length})` });
    return { format: "youtube", segments, errors };
  }
  const lines = raw.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n");
  const firstNonEmpty = lines.find((l) => l.trim() !== "") ?? "";
  const format: "srt" | "vtt" = /^WEBVTT\b/.test(firstNonEmpty.trim()) ? "vtt" : "srt";

  // Blocks of consecutive non-empty lines, with the line number of each.
  const blocks: { line: number; text: string }[][] = [];
  let current: { line: number; text: string }[] = [];
  lines.forEach((text, i) => {
    if (text.trim() === "") {
      if (current.length) blocks.push(current);
      current = [];
    } else {
      current.push({ line: i + 1, text });
    }
  });
  if (current.length) blocks.push(current);

  const segments: DraftSegment[] = [];
  const errors: SubtitleIssue[] = [];
  let prev: { startMs: number; endMs: number } | null = null;

  for (const block of blocks) {
    const head = block[0].text.trim();
    if (format === "vtt" && (/^WEBVTT\b/.test(head) || /^(NOTE|STYLE|REGION)\b/.test(head))) continue;

    const timingAt = block.findIndex((l) => l.text.includes("-->"));
    // SRT: an index line, then timing. VTT: an optional cue id, then timing.
    if (timingAt < 0 || timingAt > 1) {
      errors.push({ line: block[0].line, message: "Thiếu dòng thời gian dạng 00:00:01,000 --> 00:00:03,000" });
      continue;
    }
    const timing = block[timingAt];
    const [left, right = ""] = timing.text.split("-->");
    const startMs = parseTimestamp(left);
    const endMs = parseTimestamp(right.trim().split(/\s+/)[0] ?? "");
    const body = block.slice(timingAt + 1).map((l) => cleanLine(l.text)).filter(Boolean);
    const { text, translation } = splitCue(body);

    let ok = true;
    if (startMs === null || endMs === null) {
      errors.push({ line: timing.line, message: "Mốc thời gian sai định dạng" });
      ok = false;
    } else if (startMs > MAX_MS || endMs > MAX_MS) {
      errors.push({ line: timing.line, message: "Mốc thời gian quá 6 giờ" });
      ok = false;
    } else if (endMs <= startMs) {
      errors.push({ line: timing.line, message: "Mốc kết thúc phải sau mốc bắt đầu" });
      ok = false;
    } else if (prev && startMs < prev.startMs) {
      errors.push({ line: timing.line, message: "Mốc bắt đầu nhỏ hơn câu trước (thời gian phải tăng dần)" });
      ok = false;
    } else if (prev && startMs < prev.endMs) {
      errors.push({ line: timing.line, message: "Chồng lên câu trước (bắt đầu trước khi câu trước kết thúc)" });
      ok = false;
    }
    if (!text) {
      errors.push({ line: (block[timingAt + 1] ?? timing).line, message: "Câu rỗng" });
      ok = false;
    } else if (text.length > MAX_TEXT) {
      errors.push({ line: block[timingAt + 1].line, message: `Câu dài quá ${MAX_TEXT} ký tự` });
      ok = false;
    }
    if (!ok || startMs === null || endMs === null) continue;

    prev = { startMs, endMs };
    segments.push({
      startMs,
      endMs,
      text,
      ...(translation ? { translation: translation.slice(0, MAX_TRANSLATION) } : {}),
    });
  }

  if (segments.length === 0 && errors.length === 0) {
    errors.push({ line: 1, message: "Không tìm thấy câu nào trong file" });
  }
  if (segments.length > MAX_SEGMENTS) {
    errors.push({ line: 1, message: `Tối đa ${MAX_SEGMENTS} câu mỗi bài (file có ${segments.length})` });
  }
  return { format, segments, errors };
}

/** One problem in a lesson's segment list, by 1-based sentence number. */
export interface SegmentIssue {
  sentence: number;
  message: string;
}

/**
 * Check a lesson's segments before saving. Timed sources (`audio`,
 * `youtube`) need every sentence to have a start and an end, in order and
 * without overlap; `tts` sentences are read one at a time and carry no times.
 */
export function checkSegments(segments: DraftSegment[], kind: SourceKind): SegmentIssue[] {
  const issues: SegmentIssue[] = [];
  if (segments.length > MAX_SEGMENTS) {
    issues.push({ sentence: 0, message: `Tối đa ${MAX_SEGMENTS} câu mỗi bài` });
    return issues;
  }
  const timed = kind !== "tts";
  let prev: { startMs: number; endMs: number } | null = null;
  segments.forEach((s, i) => {
    const n = i + 1;
    const text = s.text?.trim() ?? "";
    if (!text) issues.push({ sentence: n, message: "Câu rỗng" });
    else if (text.length > MAX_TEXT) issues.push({ sentence: n, message: `Câu dài quá ${MAX_TEXT} ký tự` });
    if ((s.reading ?? "").length > MAX_READING) issues.push({ sentence: n, message: "Cách đọc quá dài" });
    if ((s.translation ?? "").length > MAX_TRANSLATION) issues.push({ sentence: n, message: "Bản dịch quá dài" });
    if (!timed) return;
    const { startMs, endMs } = s;
    const valid = (v: number | undefined): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_MS;
    if (!valid(startMs) || !valid(endMs)) {
      issues.push({ sentence: n, message: "Thiếu mốc bắt đầu / kết thúc" });
      return;
    }
    if (endMs <= startMs) issues.push({ sentence: n, message: "Mốc kết thúc phải sau mốc bắt đầu" });
    else if (prev && startMs < prev.startMs) issues.push({ sentence: n, message: "Mốc bắt đầu nhỏ hơn câu trước" });
    else if (prev && startMs < prev.endMs) issues.push({ sentence: n, message: "Chồng lên câu trước" });
    prev = { startMs, endMs };
  });
  return issues;
}
