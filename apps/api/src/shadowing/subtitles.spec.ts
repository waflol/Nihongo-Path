import { describe, expect, it } from "vitest";
import { checkSegments, parseSubtitles, parseTimestamp } from "./subtitles.js";

describe("parseTimestamp", () => {
  it("reads SRT and VTT forms", () => {
    expect(parseTimestamp("00:00:01,500")).toBe(1500);
    expect(parseTimestamp("01:02:03.004")).toBe(3_723_004);
    expect(parseTimestamp("02:03.4")).toBe(123_400);
  });
  it("rejects malformed times", () => {
    expect(parseTimestamp("1:2:3")).toBeNull();
    expect(parseTimestamp("00:61:00,000")).toBeNull();
    expect(parseTimestamp("abc")).toBeNull();
  });
});

describe("parseSubtitles — SRT (T-P7-12)", () => {
  it("parses cues, splits the Japanese line from its translation and strips markup", () => {
    const srt = [
      "1",
      "00:00:01,000 --> 00:00:03,200",
      "<i>今日はいい天気ですね。</i>",
      "Hôm nay trời đẹp nhỉ.",
      "",
      "2",
      "00:00:03,200 --> 00:00:05,000",
      "{\\an8}散歩に行きましょう。",
      "",
    ].join("\r\n");
    const r = parseSubtitles(srt);
    expect(r.format).toBe("srt");
    expect(r.errors).toEqual([]);
    expect(r.segments).toEqual([
      { startMs: 1000, endMs: 3200, text: "今日はいい天気ですね。", translation: "Hôm nay trời đẹp nhỉ." },
      { startMs: 3200, endMs: 5000, text: "散歩に行きましょう。" },
    ]);
  });

  it("reports overlap, going back in time, bad end and empty text by line", () => {
    const srt = [
      "1", //                                        line 1
      "00:00:02,000 --> 00:00:04,000", //            line 2
      "一つ目", //                                    line 3
      "", //                                          line 4
      "2", //                                         line 5
      "00:00:03,000 --> 00:00:05,000", //            line 6 — overlaps cue 1
      "二つ目", //                                    line 7
      "", //                                          line 8
      "3", //                                         line 9
      "00:00:01,000 --> 00:00:01,500", //            line 10 — before cue 1
      "三つ目", //                                    line 11
      "", //                                          line 12
      "4", //                                         line 13
      "00:00:09,000 --> 00:00:08,000", //            line 14 — end before start
      "四つ目", //                                    line 15
      "", //                                          line 16
      "5", //                                         line 17
      "00:00:10,000 --> 00:00:11,000", //            line 18
      "<i></i>", //                                   line 19 — empty once cleaned
      "", //                                          line 20
      "6", //                                         line 21
      "oops", //                                      line 22 — no timing
    ].join("\n");
    const r = parseSubtitles(srt);
    expect(r.segments.map((s) => s.text)).toEqual(["一つ目"]);
    expect(r.errors).toEqual([
      { line: 6, message: expect.stringContaining("Chồng") },
      { line: 10, message: expect.stringContaining("tăng dần") },
      { line: 14, message: expect.stringContaining("sau mốc bắt đầu") },
      { line: 19, message: "Câu rỗng" },
      { line: 21, message: expect.stringContaining("Thiếu dòng thời gian") },
    ]);
  });

  it("flags a file with no cue at all", () => {
    expect(parseSubtitles("\n\n").errors).toEqual([{ line: 1, message: "Không tìm thấy câu nào trong file" }]);
  });
});

describe("parseSubtitles — WebVTT", () => {
  it("skips the header and NOTE blocks, accepts cue ids, settings and short times", () => {
    const vtt = [
      "WEBVTT - lesson",
      "",
      "NOTE checked 30/11",
      "",
      "intro",
      "00:01.000 --> 00:02.500 align:start position:10%",
      "<v Aiko>おはようございます。",
      "Chào buổi sáng.",
      "",
      "00:00:02.500 --> 00:00:04.000",
      "元気ですか &amp; 大丈夫？",
    ].join("\n");
    const r = parseSubtitles(vtt);
    expect(r.format).toBe("vtt");
    expect(r.errors).toEqual([]);
    expect(r.segments).toEqual([
      { startMs: 1000, endMs: 2500, text: "おはようございます。", translation: "Chào buổi sáng." },
      { startMs: 2500, endMs: 4000, text: "元気ですか & 大丈夫？" },
    ]);
  });
});

describe("checkSegments", () => {
  it("needs ordered, non-overlapping times for an audio lesson", () => {
    const issues = checkSegments(
      [
        { startMs: 0, endMs: 1000, text: "あ" },
        { startMs: 900, endMs: 2000, text: "い" },
        { text: "う" },
        { startMs: 3000, endMs: 3000, text: " " },
      ],
      "audio",
    );
    expect(issues).toEqual([
      { sentence: 2, message: "Chồng lên câu trước" },
      { sentence: 3, message: "Thiếu mốc bắt đầu / kết thúc" },
      { sentence: 4, message: "Câu rỗng" },
      { sentence: 4, message: "Mốc kết thúc phải sau mốc bắt đầu" },
    ]);
  });

  it("ignores times for a tts lesson but still wants text", () => {
    expect(checkSegments([{ text: "これはペンです。" }, { text: "" }], "tts")).toEqual([{ sentence: 2, message: "Câu rỗng" }]);
  });
});
