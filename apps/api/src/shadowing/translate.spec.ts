import { describe, expect, it } from "vitest";
import { readTranslations, translatePrompt } from "./translate.js";

describe("AI translation of lesson sentences", () => {
  it("numbers the lines on one line each", () => {
    expect(translatePrompt(["はい", "いい\nえ"])).toContain("1. はい\n2. いい え");
  });

  it("puts answers back in order and marks missing lines", () => {
    expect(readTranslations('```json\n{"items":[{"n":2,"vi":" Không "},{"n":1,"vi":"Vâng"},{"n":9,"vi":"x"}]}\n```', 2, 500)).toEqual({ value: ["Vâng", "Không"], ok: true });
    expect(readTranslations('{"items":[{"n":1,"vi":"Vâng"}]}', 2, 500)).toEqual({ value: ["Vâng", ""], ok: false });
    expect(readTranslations("sorry", 1, 500)).toEqual({ value: [""], ok: false });
  });
});
