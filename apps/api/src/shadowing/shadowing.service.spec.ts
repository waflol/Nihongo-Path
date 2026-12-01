import { describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { mergePracticed, normalizeSegments, publishProblems, ShadowingService } from "./shadowing.service.js";

const chain = <T>(value: T) => {
  const q = { sort: () => q, limit: () => q, lean: () => q, exec: async () => value };
  return q;
};

describe("normalizeSegments", () => {
  it("numbers sentences, trims, and drops times for tts", () => {
    expect(normalizeSegments([{ text: " あ ", startMs: 0, endMs: 5, reading: " ", translation: " A " }], "tts")).toEqual([
      { idx: 0, text: "あ", translation: "A" },
    ]);
    expect(normalizeSegments([{ text: "い", startMs: 10, endMs: 20 }], "audio")).toEqual([{ idx: 0, text: "い", startMs: 10, endMs: 20 }]);
  });
});

describe("mergePracticed (NP-704)", () => {
  it("adds one attempt to each sentence of the turn and keeps the rest, sorted", () => {
    const old = new Date("2026-11-01");
    const now = new Date("2026-11-30");
    expect(
      mergePracticed(
        [
          { idx: 4, attempts: 2, practicedAt: old },
          { idx: 0, attempts: 1, practicedAt: old },
        ],
        3,
        5,
        now,
      ),
    ).toEqual([
      { idx: 0, attempts: 1, practicedAt: old },
      { idx: 3, attempts: 1, practicedAt: now },
      { idx: 4, attempts: 3, practicedAt: now },
      { idx: 5, attempts: 1, practicedAt: now },
    ]);
  });
});

describe("publishProblems", () => {
  const timed = [{ text: "一", startMs: 0, endMs: 1000 }];
  it("accepts an own audio lesson with timed sentences", () => {
    expect(publishProblems({ source: { kind: "audio", rights: "own", assetId: "x" }, segments: timed })).toEqual([]);
  });
  it("refuses reference rights, YouTube without an id or embed rights, a missing file and an empty lesson", () => {
    expect(publishProblems({ source: { kind: "tts", rights: "reference" }, segments: [{ text: "あ" }] })).toEqual([
      expect.stringContaining("reference"),
    ]);
    expect(publishProblems({ source: { kind: "youtube", rights: "embed", youtubeId: "dQw4w9WgXcQ" }, segments: timed })).toEqual([]);
    expect(publishProblems({ source: { kind: "youtube", rights: "embed" }, segments: timed })).toEqual([expect.stringContaining("link YouTube")]);
    expect(publishProblems({ source: { kind: "youtube", rights: "own", youtubeId: "dQw4w9WgXcQ" }, segments: timed })).toEqual([expect.stringContaining("embed")]);
    expect(publishProblems({ source: { kind: "audio", rights: "embed" }, segments: [] })).toEqual([
      "Bài chưa có câu nào",
      "Chưa chọn file âm thanh",
      expect.stringContaining("licensed"),
    ]);
  });
  it("lists sentence problems by number", () => {
    expect(publishProblems({ source: { kind: "audio", rights: "own", assetId: "x" }, segments: [{ text: "あ" }] })).toEqual([
      "Câu 1: Thiếu mốc bắt đầu / kết thúc",
    ]);
  });
});

describe("ShadowingService — learner visibility", () => {
  function setup(found: unknown) {
    const lessons = {
      find: vi.fn(() => chain([])),
      findOne: vi.fn(() => chain(found)),
    };
    const progress = { find: vi.fn(() => chain([])), updateOne: vi.fn(() => ({ exec: async () => ({}) })) };
    const svc = new ShadowingService(lessons as never, progress as never, {} as never, {} as never, {} as never, {} as never, {} as never, {} as never, {} as never, {} as never, { findById: () => ({ lean: () => ({ exec: async () => null }) }) } as never);
    return { svc, lessons, progress };
  }
  const user = new Types.ObjectId().toString();
  const id = new Types.ObjectId().toString();

  it("lists only published, non-reference lessons", async () => {
    const { svc, lessons } = setup(null);
    await svc.list(user, { level: "N4", tag: " Daily " });
    expect(lessons.find).toHaveBeenCalledWith(
      { status: "published", "source.rights": { $ne: "reference" }, visibility: { $ne: "private" }, level: "N4", tags: "daily" },
      expect.not.objectContaining({ segments: 1 }),
    );
  });

  it("404s a lesson that is a draft / reference (the filter finds nothing)", async () => {
    const { svc, lessons } = setup(null);
    await expect(svc.get(user, id)).rejects.toThrow(/Không tìm thấy/);
    // Either a published library lesson or the caller's own video.
    expect(lessons.findOne.mock.calls[0][0]).toMatchObject({
      $or: [{ status: "published", "source.rights": { $ne: "reference" } }, { visibility: "private", owner: new Types.ObjectId(user) }],
    });
  });

  it("403s a library lesson above the caller's plan, and opens the caller's own video", async () => {
    const paid = setup({ _id: new Types.ObjectId(), minPlan: "PRO", visibility: "public", segmentCount: 1 });
    await expect(paid.svc.get(user, id)).rejects.toThrow(/gói PRO/);
    await expect(paid.svc.chunks(user, id)).rejects.toThrow(/gói PRO/);
    const own = setup({ _id: new Types.ObjectId(), minPlan: "PRO", visibility: "private", segmentCount: 1 });
    await expect(own.svc.get(user, id)).resolves.toMatchObject({ visibility: "private" });
  });

  it("refuses to save progress in a lesson learners cannot see", async () => {
    const { svc, progress } = setup(null);
    await expect(svc.saveProgress(user, id, { lastPositionMs: 0, lastSegmentIdx: 0 })).rejects.toThrow(/Không tìm thấy/);
    expect(progress.updateOne).not.toHaveBeenCalled();
  });

  it("refuses a practice turn that is reversed, past the end, or longer than 5 sentences", async () => {
    const { svc, progress } = setup({ _id: new Types.ObjectId(), segmentCount: 10 });
    for (const body of [{ fromIdx: 3, toIdx: 2 }, { fromIdx: 8, toIdx: 10 }, { fromIdx: 0, toIdx: 5 }]) {
      await expect(svc.markPracticed(user, id, body)).rejects.toThrow(/1–5 câu/);
    }
    expect(progress.updateOne).not.toHaveBeenCalled();
  });

  it("stores the merged sentences, their count and the last sentence of the turn", async () => {
    const lessonId = new Types.ObjectId();
    const { svc, progress } = setup({ _id: lessonId, segmentCount: 10 });
    (progress as unknown as { findOne: unknown }).findOne = vi.fn(() => chain({ segments: [{ idx: 1, attempts: 1, practicedAt: new Date(0) }] }));
    const r = await svc.markPracticed(user, id, { fromIdx: 1, toIdx: 2 });
    expect(r.completedCount).toBe(2);
    expect(r.segments.map((s) => [s.idx, s.attempts])).toEqual([[1, 2], [2, 1]]);
    const [, update, opts] = progress.updateOne.mock.calls[0] as unknown as [unknown, { $set: Record<string, unknown> }, unknown];
    expect(update.$set).toMatchObject({ completedCount: 2, lastSegmentIdx: 2 });
    expect(opts).toEqual({ upsert: true });
  });

  it("clamps saved progress to the lesson and upserts one row per (user, lesson)", async () => {
    const lessonId = new Types.ObjectId();
    const { svc, progress } = setup({ _id: lessonId, segmentCount: 3, durationMs: 9000 });
    expect(await svc.saveProgress(user, id, { lastPositionMs: 99_999, lastSegmentIdx: 50 })).toEqual({ lastPositionMs: 9000, lastSegmentIdx: 2 });
    const [filter, update, opts] = progress.updateOne.mock.calls[0] as unknown as [{ user: Types.ObjectId; lesson: Types.ObjectId }, unknown, unknown];
    expect(String(filter.user)).toBe(user);
    expect(filter.lesson).toBe(lessonId);
    expect(update).toEqual({ $set: { lastPositionMs: 9000, lastSegmentIdx: 2 } });
    expect(opts).toEqual({ upsert: true });
  });
});
