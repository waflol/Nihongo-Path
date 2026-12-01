import { describe, expect, it } from "vitest";
import { ReadingService } from "../flashcards/reading.service.js";
import { labelForms, matchGrammar, readAnalysis } from "./grammar.js";

const reading = new ReadingService(undefined as never);
const entry = (label: string) => ({ id: label, label, meaning: "m", level: "N5" });

describe("grammar library match", () => {
  it("reads labels with readings, notes and alternatives", () => {
    expect(labelForms("～に行[い]きます／来[き]ます（目的[もくてき]）")).toEqual([["に行きます"], ["来ます"]]);
    expect(labelForms("～の中[なか]で～がいちばん～")).toEqual([["の中で", "がいちばん"]]);
    expect(labelForms("～も")).toEqual([]);
    expect(labelForms("ナ形容詞[けいようし]の文[ぶん]")).toEqual([["ナ形容詞の文"]]);
  });

  it("finds a point through the dictionary forms, longest first, only on word boundaries", { timeout: 30_000 }, async () => {
    const tokens = await reading.tokens("ぜひ作ってみてください");
    const found = matchGrammar(tokens, [entry("～てください"), entry("～てみる"), entry("～から～まで"), entry("くだ")]);
    expect(found.map((m) => m.label).sort()).toEqual(["～てください", "～てみる"].sort());
  });
});

describe("draft points", () => {
  it("keeps the draft mark and lists published points first among equal matches", { timeout: 30_000 }, async () => {
    const tokens = await reading.tokens("ぜひ作ってみてください");
    const found = matchGrammar(tokens, [{ ...entry("～てみる"), id: "a", draft: true }, entry("～てみる")]);
    expect(found.map((m) => m.draft ?? false)).toEqual([false, true]);
  });
});

describe("AI sentence breakdown", () => {
  const sentence = "私は してる。";

  it("keeps blocks only when they add up to the sentence and drops invented spoken forms", () => {
    const answer = JSON.stringify({
      blocks: [{ text: "私は", role: "topic", meaning: "tôi" }, { text: "してる。", role: "verb?", meaning: "đang làm" }],
      points: [{ pattern: "～ている", meaning: "đang", explain: "x", level: "N9" }],
      spoken: [{ said: "してる", full: "している", note: "rút gọn" }, { said: "じゃん", full: "ではないか", note: "" }],
    });
    expect(readAnalysis(answer, sentence)).toEqual({
      blocks: [{ text: "私は", role: "topic", meaning: "tôi" }, { text: "してる。", role: "other", meaning: "đang làm" }],
      points: [{ pattern: "～ている", meaning: "đang", explain: "x" }],
      spoken: [{ said: "してる", full: "している", note: "rút gọn" }],
    });
    expect(readAnalysis(JSON.stringify({ blocks: [{ text: "私", role: "topic" }], points: [] }), sentence)).toBeNull();
    expect(readAnalysis("no", sentence)).toBeNull();
  });
});
