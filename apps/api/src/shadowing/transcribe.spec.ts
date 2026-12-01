import { describe, expect, it } from "vitest";
import { planAllows } from "./catalog.js";
import { checkSegments } from "./subtitles.js";
import { readTime, readWindow, transcribePrompt } from "./transcribe.js";

const answer = (items: unknown[], extra: object = {}) => JSON.stringify({ ...extra, items });

describe("AI transcript window", () => {
  it("reads the time formats a model uses", () => {
    expect([readTime("1:05.3"), readTime("00:01:05"), readTime(65.3), readTime("soon"), readTime(-1)]).toEqual([65300, 65000, 65300, null, null]);
    expect(transcribePrompt(300, 600)).toContain("from 5:00 to 10:00");
  });

  it("orders sentences, removes overlaps and keeps them inside the window", () => {
    const out = readWindow(
      answer(
        [
          { start: "0:05", end: "0:09", text: "二つ目", vi: "Hai" },
          { start: "0:00", end: "0:06", text: "一つ目" },
          { start: "5:10", end: "5:12", text: "窓の外" },
          { start: "0:07", end: "0:08", text: "中に埋もれる" },
        ],
        { level: "N4", topic: "daily" },
      ),
      0,
      300,
    )!;
    expect(out.segments).toEqual([
      { startMs: 0, endMs: 6000, text: "一つ目" },
      { startMs: 6000, endMs: 9000, text: "二つ目", translation: "Hai" },
    ]);
    expect(out).toMatchObject({ level: "N4", topic: "daily" });
    expect(checkSegments(out.segments, "youtube")).toEqual([]);
  });

  it("shifts times counted from the window, and rejects a non-JSON answer", () => {
    const out = readWindow(answer([{ start: "0:01", end: "0:03", text: "はい" }], { level: "N9", topic: "x" }), 300, 600)!;
    expect(out).toEqual({ segments: [{ startMs: 301000, endMs: 303000, text: "はい" }] });
    expect(readWindow("sorry", 0, 300)).toBeNull();
  });
});

describe("plan access", () => {
  it("opens a lesson for its plan and above", () => {
    expect(planAllows("FREE", undefined)).toBe(true);
    expect(planAllows("FREE", "PRO")).toBe(false);
    expect(planAllows("VIP", "PRO")).toBe(true);
  });
});
