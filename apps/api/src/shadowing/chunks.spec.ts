import { describe, expect, it } from "vitest";
import { ReadingService } from "../flashcards/reading.service.js";
import { chunkTokens } from "./chunks.js";

const reading = new ReadingService(undefined as never);
const chunk = async (s: string) => chunkTokens(await reading.tokens(s));

// The first test loads the tokenizer dictionary, which takes a while on a small machine.
describe("chunkTokens", { timeout: 30_000 }, () => {
  it("keeps the sentence text and groups endings with their word", async () => {
    const s = "私は先週から、新しい仕事を始めました";
    const chunks = await chunk(s);
    expect(chunks.map((c) => c.text).join("")).toBe(s);
    expect(chunks.at(-1)).toMatchObject({ text: "始めました", lemma: "始める", reading: "はじめました", kind: "word" });
    expect(chunks.find((c) => c.text === "を")).toMatchObject({ kind: "particle" });
    expect(chunks.find((c) => c.text === "、")).toEqual({ text: "、", kind: "symbol" });
  });

  it("keeps する with its noun and the て-form with its verb", async () => {
    const chunks = await chunk("勉強しています");
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({ lemma: "勉強する" });
  });
});
