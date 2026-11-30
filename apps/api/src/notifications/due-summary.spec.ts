import { describe, it, expect } from "vitest";
import { dueSummary, dueUrl } from "./notifications.service.js";

const due = (vocab: number, grammar: number, kanji: number) => ({
  total: vocab + grammar + kanji,
  vocab,
  grammar,
  kanji,
});

describe("reminder text", () => {
  it("lists every pillar with cards due and opens the study hub", () => {
    expect(dueSummary(due(12, 3, 5))).toBe("12 từ vựng, 3 ngữ pháp, 5 Kanji");
    expect(dueUrl(due(12, 3, 5))).toBe("/learn");
  });

  it.each([
    [due(4, 0, 0), "4 từ vựng", "/learn/vocab/review"],
    [due(0, 2, 0), "2 ngữ pháp", "/learn/grammar/review"],
    [due(0, 0, 7), "7 Kanji", "/learn/kanji/review"],
  ])("opens the only pillar waiting (%#)", (counts, text, url) => {
    expect(dueSummary(counts)).toBe(text);
    expect(dueUrl(counts)).toBe(url);
  });
});
