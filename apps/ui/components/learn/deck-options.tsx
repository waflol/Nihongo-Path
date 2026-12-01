import type { ReactNode } from "react";
import { groupByCategory, isCatalogDeck } from "@/lib/deck-catalog";

/** `<option>`s of a deck `<select>`: ordinary decks first, then textbook / industry decks in one group each. */
export function DeckOptions<T extends { _id: string; title: string; systemKey?: string; category?: string }>({
  decks,
  label = (d) => d.title,
}: {
  decks: T[];
  label?: (deck: T) => ReactNode;
}) {
  const option = (d: T) => (
    <option key={d._id} value={d._id}>
      {label(d)}
    </option>
  );
  return (
    <>
      {decks.filter((d) => !isCatalogDeck(d)).map(option)}
      {groupByCategory(decks.filter(isCatalogDeck)).map(([category, list]) => (
        <optgroup key={category} label={category}>
          {list.map(option)}
        </optgroup>
      ))}
    </>
  );
}
