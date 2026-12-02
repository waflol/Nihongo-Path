/** Shared decks that follow a textbook lesson or an industry — many of them, so lists group them by category. */
export function isCatalogDeck(d: { systemKey?: string }): boolean {
  return /^(book|industry|theme|group):/.test(d.systemKey ?? "");
}

/** Decks by category, keeping the order the API sent them in. */
export function groupByCategory<T extends { category?: string }>(decks: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const d of decks) {
    const key = d.category?.trim() || "Khác";
    const list = groups.get(key);
    if (list) list.push(d);
    else groups.set(key, [d]);
  }
  return [...groups.entries()];
}
