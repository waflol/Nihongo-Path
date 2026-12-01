/** `漢字[かんじ]` carries a reading, `{…}` marks a highlighted part (same markup as the UI's grammar-markup). */
export interface JaPart {
  text: string;
  rt?: string;
}

const TOKEN = /([{}])|([一-鿿々ヶ0-9０-９]+)\[([ぁ-ヿ]+)\]/g;

export function parseJaMarkup(source: string): JaPart[] {
  const out: JaPart[] = [];
  let last = 0;
  for (const m of source.matchAll(TOKEN)) {
    if (m.index > last) out.push({ text: source.slice(last, m.index) });
    if (!m[1]) out.push({ text: m[2], rt: m[3] });
    last = m.index + m[0].length;
  }
  if (last < source.length) out.push({ text: source.slice(last) });
  return out;
}
