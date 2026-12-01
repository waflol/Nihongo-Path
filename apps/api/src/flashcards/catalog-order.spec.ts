import { describe, expect, it } from "vitest";
import { catalogDecksLast } from "./flashcards.service.js";

describe("catalogDecksLast", () => {
  it("keeps other decks first and lists lesson / industry decks oldest first", () => {
    const decks = [
      { _id: "4", systemKey: "industry:co-khi" },
      { _id: "3", systemKey: "book:minna:2" },
      { _id: "2" },
      { _id: "1", systemKey: "book:minna:1" },
      { _id: "0", systemKey: "kanji:N5" },
    ];
    expect(catalogDecksLast(decks).map((d) => d._id)).toEqual(["2", "0", "1", "3", "4"]);
  });
});
