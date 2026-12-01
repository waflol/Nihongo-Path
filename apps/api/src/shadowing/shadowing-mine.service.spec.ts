import { describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { model } from "mongoose";
import { ShadowingLessonSchema } from "./schemas/shadowing-lesson.schema.js";
import { ShadowingMineService } from "./shadowing-mine.service.js";

/** The real schema, so a missing required field fails here too (no database needed). */
const Lesson = model("ShadowingLessonSpec", ShadowingLessonSchema);

const exec = <T>(value: T) => {
  const q = { sort: () => q, lean: () => q, exec: async () => value };
  return q;
};
const user = { sub: new Types.ObjectId().toString(), role: "USER" as const, lang: "vi" };
const dto = { youtubeId: "dQw4w9WgXcQ", title: "Bài của tôi", durationSec: 420 };
const part = (at: number) => ({ segments: [{ startMs: at * 1000, endMs: at * 1000 + 2000, text: "はい" }], level: "N3", topic: "daily" });

function setup(transcribe: (start: number, end: number) => unknown, count = 0) {
  const lessons = {
    countDocuments: vi.fn(async () => count),
    exists: vi.fn(async () => null),
    create: vi.fn(async (d: object) => {
      const doc = new Lesson(d);
      await doc.validate();
      return doc;
    }),
    updateOne: vi.fn(() => exec({})),
  };
  const quota = { reserve: vi.fn(async () => ({ reservationId: "r1" })), settle: vi.fn(async () => ({})), release: vi.fn(async () => ({})) };
  const ai = {
    transcribeYoutube: vi.fn(async (_id: string, start: number, end: number) => {
      const value = transcribe(start, end);
      return value ? { value } : { error: "Gemini lỗi" };
    }),
  };
  const svc = new ShadowingMineService(lessons as never, {} as never, {} as never, quota as never, ai as never);
  return { svc, lessons, quota, ai };
}
const done = () => new Promise((r) => setTimeout(r, 10));

describe("learner videos", () => {
  it("transcribes window by window, then settles the quota", async () => {
    const { svc, lessons, quota, ai } = setup((start) => part(start));
    await expect(svc.create(user, dto)).resolves.toMatchObject({ state: "processing" });
    await done();
    expect(ai.transcribeYoutube.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      [0, 300],
      [300, 420],
    ]);
    expect(lessons.updateOne).toHaveBeenCalledWith(expect.anything(), {
      $set: expect.objectContaining({ segmentCount: 2, level: "N3", topic: "daily", ai: { state: "ready" } }),
    });
    expect(quota.settle).toHaveBeenCalledWith("r1");
    expect(quota.release).not.toHaveBeenCalled();
  });

  it("gives the quota back when the AI fails", async () => {
    const { svc, quota } = setup(() => null);
    await svc.create(user, dto);
    await done();
    expect(quota.release).toHaveBeenCalledWith("r1");
    expect(quota.settle).not.toHaveBeenCalled();
  });

  it("refuses a video over 10 minutes, an unknown length and a full list before booking quota", async () => {
    const { svc, quota } = setup(() => null);
    await expect(svc.create(user, { ...dto, durationSec: 601 })).rejects.toThrow(/10 phút/);
    await expect(svc.create(user, { ...dto, durationSec: undefined })).rejects.toThrow(/thời lượng/);
    await expect(setup(() => null, 20).svc.create(user, dto)).rejects.toThrow(/20 video/);
    expect(quota.reserve).not.toHaveBeenCalled();
  });

  it("takes pasted subtitles without AI or quota", async () => {
    const { svc, quota, ai } = setup(() => null);
    await expect(svc.create(user, { ...dto, transcript: "0:00 はい。\n0:05 いいえ。" })).resolves.toMatchObject({ state: "ready", segmentCount: 2 });
    expect(quota.reserve).not.toHaveBeenCalled();
    expect(ai.transcribeYoutube).not.toHaveBeenCalled();
  });
});
