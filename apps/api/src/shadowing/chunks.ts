import type { IpadicFeatures } from "kuromoji";
import { KANJI_RE, toHiragana } from "../flashcards/reading.service.js";

/**
 * One clickable piece of a subtitle line (Corodomo underlines each one and
 * looks it up on click): a word together with what grammatically hangs on it
 * — 始めました, 食べて, 勉強する — so the learner clicks a phrase, not a morpheme.
 */
export interface SubtitleChunk {
  /** The text exactly as in the sentence. */
  text: string;
  /** Hiragana reading of `text`; only when it holds kanji. */
  reading?: string;
  /** Dictionary form to look up (始める for 始めました); absent for punctuation. */
  lemma?: string;
  /** Rough kind, for styling: a content word, a particle, or punctuation / Latin. */
  kind: "word" | "particle" | "symbol";
}

const hiragana = (t: IpadicFeatures) =>
  toHiragana(t.reading && t.reading !== "*" ? t.reading : t.surface_form);

/** Does this token belong to the chunk before it (an ending, an auxiliary, a suffix)? */
function attaches(t: IpadicFeatures, prev: IpadicFeatures): boolean {
  if (prev.pos === "記号" || prev.pos === "助詞" && prev.pos_detail_1 !== "接続助詞") return false;
  if (prev.pos === "接頭詞") return true;
  if (t.pos === "助動詞") return true;
  if (t.pos_detail_1 === "接尾") return true;
  // 食べて, 読んで, 行っても — the て-form particle and what follows it stay with the verb.
  if (t.pos === "助詞" && t.pos_detail_1 === "接続助詞" && /^(て|で|ても|でも|ちゃ|じゃ)$/.test(t.surface_form)) return true;
  // 始めて-いる, 食べて-しまう, 勉強-する: a dependent verb / adjective, or する after a noun.
  if ((t.pos === "動詞" || t.pos === "形容詞") && t.pos_detail_1 === "非自立") return true;
  if (t.pos === "動詞" && t.basic_form === "する" && prev.pos === "名詞" && prev.pos_detail_1 === "サ変接続") return true;
  if (t.pos === "名詞" && t.pos_detail_1 === "非自立" && prev.pos === "動詞") return false;
  return false;
}

/** Group kuromoji tokens of one line into clickable chunks. Pure. */
export function chunkTokens(tokens: IpadicFeatures[]): SubtitleChunk[] {
  const groups: IpadicFeatures[][] = [];
  for (const t of tokens) {
    const last = groups[groups.length - 1];
    if (last && attaches(t, last[last.length - 1])) last.push(t);
    else groups.push([t]);
  }
  return groups.map((g) => {
    const text = g.map((t) => t.surface_form).join("");
    const head = g.find((t) => t.pos !== "接頭詞") ?? g[0];
    const kind: SubtitleChunk["kind"] =
      head.pos === "記号" || !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]/u.test(text)
        ? "symbol"
        : head.pos === "助詞"
          ? "particle"
          : "word";
    const chunk: SubtitleChunk = { text, kind };
    if (KANJI_RE.test(text)) chunk.reading = g.map(hiragana).join("");
    if (kind !== "symbol") {
      // 勉強する → 勉強する; 始めました → 始める; 食べて → 食べる.
      const sahen = g.length > 1 && head.pos_detail_1 === "サ変接続" && g[1].basic_form === "する";
      const base = head.basic_form && head.basic_form !== "*" ? head.basic_form : head.surface_form;
      chunk.lemma = sahen ? `${head.surface_form}する` : base;
    }
    return chunk;
  });
}
