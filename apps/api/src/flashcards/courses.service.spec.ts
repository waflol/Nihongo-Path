import { describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { CoursesService } from "./courses.service.js";

const exec = <T>(v: T) => ({ exec: async () => v });
const me = new Types.ObjectId().toString();
const id = () => new Types.ObjectId().toString();

function setup(owned: boolean, visibleDecks = 1) {
  const course = {
    exists: vi.fn(() => exec(owned ? {} : null)),
    deleteOne: vi.fn(() => exec({})),
    updateOne: vi.fn(() => exec({})),
    findById: vi.fn(() => exec({ pillar: "grammar" })),
  };
  const deck = { find: vi.fn(() => exec(Array.from({ length: visibleDecks }, () => ({ _id: id() })))) };
  return { svc: new CoursesService(course as never, deck as never), course, deck };
}

describe("CoursesService", () => {
  it("is a 404 on another user's course and touches nothing", async () => {
    const { svc, course } = setup(false);
    await expect(svc.remove(me, id())).rejects.toThrow(/Course not found/);
    await expect(svc.addDecks(me, id(), [id()])).rejects.toThrow(/Course not found/);
    expect(course.deleteOne).not.toHaveBeenCalled();
    expect(course.updateOne).not.toHaveBeenCalled();
  });

  it("refuses a deck the owner may not see", async () => {
    const { svc, course } = setup(true, 0);
    await expect(svc.addDecks(me, id(), [id()])).rejects.toThrow(/Deck not found/);
    expect(course.updateOne).not.toHaveBeenCalled();
  });

  it("only takes decks of the course's own kind", async () => {
    const { svc, deck } = setup(true);
    await svc.addDecks(null, id(), [id()]);
    expect(deck.find).toHaveBeenCalledWith(expect.objectContaining({ pillar: "grammar" }), { _id: 1 });
  });

  it("only lets a shared course take shared decks", async () => {
    const { svc, deck } = setup(true);
    await svc.addDecks(null, id(), [id()]);
    expect(deck.find).toHaveBeenCalledWith(expect.objectContaining({ shared: true }), { _id: 1 });
  });

  it("hides shared draft courses from learners but not from the admin", () => {
    const course = { find: vi.fn(() => ({ sort: () => exec([]) })) };
    const svc = new CoursesService(course as never, {} as never);
    void svc.list(me);
    expect(course.find).toHaveBeenLastCalledWith({
      $or: [{ user: new Types.ObjectId(me) }, { user: null, status: { $ne: "DRAFT" } }],
    });
    void svc.list(null);
    expect(course.find).toHaveBeenLastCalledWith({ user: null });
  });
});
