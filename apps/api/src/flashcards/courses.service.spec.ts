import { describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { CoursesService } from "./courses.service.js";

const exec = <T>(v: T) => ({ exec: async () => v });
const caller = { sub: new Types.ObjectId().toString(), role: "USER" as const, lang: "vi" };

function setup(owned: boolean) {
  const course = { exists: vi.fn(() => exec(owned ? {} : null)), deleteOne: vi.fn(() => exec({})) };
  const deck = { updateMany: vi.fn(() => exec({})) };
  return { svc: new CoursesService(course as never, deck as never), course, deck };
}

describe("CoursesService.remove", () => {
  it("is a 404 on another user's course and touches nothing", async () => {
    const { svc, course, deck } = setup(false);
    await expect(svc.remove(caller, new Types.ObjectId().toString())).rejects.toThrow(/not found/);
    expect(deck.updateMany).not.toHaveBeenCalled();
    expect(course.deleteOne).not.toHaveBeenCalled();
  });

  it("ungroups the decks instead of deleting them", async () => {
    const { svc, course, deck } = setup(true);
    await svc.remove(caller, new Types.ObjectId().toString());
    expect(deck.updateMany).toHaveBeenCalledWith(expect.anything(), { $unset: { course: "" } });
    expect(course.deleteOne).toHaveBeenCalledOnce();
  });
});
