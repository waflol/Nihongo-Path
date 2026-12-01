import { describe, expect, it } from "vitest";
import { checkSegments, parseSubtitles } from "./subtitles.js";

describe("YouTube transcript paste", () => {
  it("re-cuts captions into sentences with ordered, non-overlapping times", () => {
    const raw = ["0:00", "皆さん、こんにちは。元気ですか?この ポッドキャストは友達と話すような感じで", "0:09", "自然な日本語を勉強できるポッドキャスト です。[音楽]"].join("\n");
    const out = parseSubtitles(raw);
    expect(out.format).toBe("youtube");
    expect(out.errors).toEqual([]);
    expect(out.segments.map((s) => s.text)).toEqual([
      "皆さん、こんにちは。",
      "元気ですか?",
      "このポッドキャストは友達と話すような感じで自然な日本語を勉強できるポッドキャストです。",
    ]);
    expect(out.segments[0].startMs).toBe(0);
    expect(out.segments[2].endMs).toBe(14000);
    expect(checkSegments(out.segments, "youtube")).toEqual([]);
  });

  it("accepts the time on the same line and drops the panel's spoken label", () => {
    const out = parseSubtitles("0:00 0 giây こんにちは。\n1:05\n1 minute, 5 seconds\nまたね。");
    expect(out.segments).toEqual([
      { text: "こんにちは。", startMs: 0, endMs: 65000 },
      { text: "またね。", startMs: 65000, endMs: 70000 },
    ]);
  });

  it("cuts long unpunctuated auto captions and reports a time that goes back", () => {
    const line = "あ".repeat(40);
    const out = parseSubtitles(`0:00 ${line}\n0:05 ${line}\n0:10 ${line}\n0:02 戻る`);
    expect(out.segments).toHaveLength(2);
    expect(out.errors).toEqual([{ line: 4, message: expect.stringContaining("nhỏ hơn") }]);
    expect(checkSegments(out.segments, "youtube")).toEqual([]);
  });

  it("leaves SRT files to the SRT reader", () => {
    expect(parseSubtitles("1\n00:00:01,000 --> 00:00:02,000\nはい").format).toBe("srt");
  });
});
