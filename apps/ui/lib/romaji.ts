/**
 * Kana → Hepburn romaji for the shadowing "romaji" line (NP-703). Input is a
 * sentence's reading (hiragana / katakana); anything else passes through.
 */

const BASE: Record<string, string> = {
  あ: "a", い: "i", う: "u", え: "e", お: "o",
  か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no",
  は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro",
  わ: "wa", ゐ: "i", ゑ: "e", を: "o", ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po",
  ゔ: "vu",
  ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o", ゎ: "wa",
  "。": ". ", "、": ", ", "？": "? ", "！": "! ", "「": "\"", "」": "\" ", "・": " ", "　": " ", "〜": "~",
};
const SMALL_Y: Record<string, string> = { ゃ: "a", ゅ: "u", ょ: "o" };
const SMALL_VOWEL: Record<string, string> = { ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o" };

const toHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

export function toRomaji(kana: string): string {
  const chars = [...toHiragana(kana)];
  let out = "";
  let geminate = false;
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1];
    if (c === "っ") {
      geminate = true;
      continue;
    }
    if (c === "ー") {
      const vowel = out.match(/[aeiou]$/)?.[0];
      if (vowel) out += vowel; // コーヒー → koohii
      continue;
    }
    let syl = BASE[c];
    if (syl === undefined) {
      out += c;
      geminate = false;
      continue;
    }
    if (next && SMALL_Y[next] && syl.endsWith("i") && syl.length > 1) {
      // きゃ kya · しゃ sha · ちゃ cha · じゃ ja
      syl = /^(sh|ch|j)i$/.test(syl) ? syl.slice(0, -1) + SMALL_Y[next] : syl.slice(0, -1) + "y" + SMALL_Y[next];
      i++;
    } else if (next && SMALL_VOWEL[next] && syl.length > 1) {
      // ファ fa · ティ ti · チェ che · ツァ tsa (ウィ: below)
      syl = syl.slice(0, -1) + SMALL_VOWEL[next];
      i++;
    } else if (c === "う" && next && SMALL_VOWEL[next]) {
      syl = "w" + SMALL_VOWEL[next]; // ウィ wi · ウェ we
      i++;
    }
    if (c === "ん" && next && /^[あいうえおやゆよ]$/.test(toHiragana(next))) syl = "n'";
    if (geminate) {
      syl = (syl.startsWith("ch") ? "t" : syl[0]) + syl;
      geminate = false;
    }
    out += syl;
  }
  return out.replace(/\s+/g, " ").trim();
}
