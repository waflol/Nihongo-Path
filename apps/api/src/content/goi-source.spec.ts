import { describe, expect, it } from "vitest";
import { mapGoiBooks, mapGoiIndustries, parseGoiCalls } from "./goi-source.js";

const item = (id: string, over: Record<string, string> = {}) => ({
  id, w: "加工[かこう]", r: "かこう", p: "n,v3", hv: "GIA CÔNG", vi: "gia công",
  c: "金属[きんぞく] を {加工[かこう]} する", cv: "gia công kim loại", e: "", ev: "", ...over,
});
const register = (level: string, topic: object) => `MD.register(${JSON.stringify({ level, topics: [topic] })});`;

describe("parseGoiCalls", () => {
  it("reads several calls, with braces and parentheses inside strings", () => {
    const source = `/* c */\nMD.registerBooks({"books":[]});\nMD.register({"level":"gt","x":"}) \\" {"});\n`;
    expect(parseGoiCalls(source).map((c) => c.call)).toEqual(["registerBooks", "register"]);
  });

  it.each(["alert(1);", `MD.register({"a":1}); alert(1)`, `MD.register({"a":f()});`])("rejects %s", (source) => {
    expect(() => parseGoiCalls(source)).toThrow();
  });
});

describe("mapGoiBooks", () => {
  const books = (ids: string[]) =>
    `MD.registerBooks(${JSON.stringify({ books: [{ id: "mimi-n3", name: "Mimikara Oboeru N3", short: "Mimikara N3", units: [{ n: "M1", lv: "n3", vi: "Tổng hợp", ids }] }] })});`;

  it("builds one deck per unit, in the book's word order, with plain-text cards", () => {
    const level = register("n3", { id: "t", items: [item("a"), item("b", { w: "おはよう ございます", r: "おはようございます", p: "exp", c: "", cv: "" })] });
    const [deck] = mapGoiBooks([books(["b", "a"]), level]);
    expect(deck).toMatchObject({ systemKey: "book:mimi-n3:M1", title: "Mimikara N3 · M1: Tổng hợp", category: "Mimikara N3", level: "N3" });
    expect(deck.cards[0]).toMatchObject({ front: "おはようございます", reading: "", partOfSpeech: "phrase", examples: [], order: 1 });
    expect(deck.cards[1]).toMatchObject({
      front: "加工", reading: "かこう", partOfSpeech: "noun", partsOfSpeech: ["noun", "noun-suru"], order: 2,
      examples: [{ sentence: "金属を加工する", translation: "gia công kim loại" }],
    });
  });

  it("fails when a lesson points at a word that was not downloaded", () => {
    expect(() => mapGoiBooks([books(["missing"])])).toThrow("unknown word missing");
  });
});

describe("mapGoiIndustries", () => {
  it("builds one deck per industry", () => {
    const [deck] = mapGoiIndustries(register("nganh", { id: "co-khi", vi: "Cơ khí", desc: "Máy tiện.", items: [item("x", { p: "v3" })] }));
    expect(deck).toMatchObject({ systemKey: "industry:co-khi", title: "Ngành: Cơ khí", category: "Chuyên ngành" });
    expect(deck.cards[0].partOfSpeech).toBe("verb");
  });
});
