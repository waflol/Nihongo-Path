/**
 * Checking a dictation answer (chép chính tả): punctuation, spaces, width and
 * hiragana / katakana are ignored, and the sentence may be typed as written or
 * entirely in kana.
 */

/** Characters that count, each with its position in the original text. */
function letters(text: string): { c: string; at: number }[] {
  const out: { c: string; at: number }[] = [];
  Array.from(text).forEach((raw, at) => {
    for (const ch of raw.normalize("NFKC").toLowerCase()) {
      if (!/[\p{L}\p{N}]/u.test(ch)) continue;
      const code = ch.charCodeAt(0);
      out.push({ c: code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : ch, at });
    }
  });
  return out;
}

/** Positions (in `a` and `b`) of a longest common subsequence. */
function common(a: string[], b: string[]): [Set<number>, Set<number>] {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const len = new Uint16Array(rows * cols);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      len[i * cols + j] = a[i] === b[j] ? len[(i + 1) * cols + j + 1] + 1 : Math.max(len[(i + 1) * cols + j], len[i * cols + j + 1]);
    }
  }
  const inA = new Set<number>();
  const inB = new Set<number>();
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) {
      inA.add(i++);
      inB.add(j++);
    } else if (len[(i + 1) * cols + j] >= len[i * cols + j + 1]) i++;
    else j++;
  }
  return [inA, inB];
}

export type Mark = { char: string; ok: boolean | null };

export interface DictationResult {
  correct: boolean;
  /** 0–100: how much of the sentence was heard, less what was typed on top. */
  score: number;
  /** The text compared against (the sentence, or its kana reading). */
  target: Mark[];
  /** What was typed; `ok: null` = punctuation / spaces, not judged. */
  typed: Mark[];
}

function compare(typed: string, target: string): DictationResult {
  const t = letters(target);
  const u = letters(typed);
  const [hitT, hitU] = common(
    t.map((x) => x.c),
    u.map((x) => x.c),
  );
  const mark = (text: string, list: { at: number }[], hits: Set<number>): Mark[] => {
    const judged = new Map<number, boolean>();
    list.forEach((x, i) => judged.set(x.at, (judged.get(x.at) ?? true) && hits.has(i)));
    return Array.from(text).map((char, at) => ({ char, ok: judged.get(at) ?? null }));
  };
  const total = Math.max(t.length, u.length);
  return {
    correct: t.length > 0 && t.length === u.length && hitT.size === t.length,
    score: total ? Math.round((hitT.size / total) * 100) : 0,
    target: mark(target, t, hitT),
    typed: mark(typed, u, hitU),
  };
}

/** Compare with the sentence and (when known) its reading; the closer one counts. */
export function checkDictation(typed: string, sentence: string, reading?: string): DictationResult {
  const written = compare(typed, sentence);
  if (written.correct || !reading) return written;
  const kana = compare(typed, reading);
  return kana.score > written.score ? kana : written;
}
