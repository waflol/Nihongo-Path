import "reflect-metadata";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { Types } from "mongoose";
import { describe, expect, it, vi } from "vitest";
import { ShadowingPlaylistService } from "./shadowing-playlist.service.js";

const me = { sub: new Types.ObjectId().toString(), role: "USER" as const, lang: "vi" };
const other = new Types.ObjectId();
const [a, hidden, b] = [new Types.ObjectId(), new Types.ObjectId(), new Types.ObjectId()];
const exec = <T,>(v: T) => ({ exec: () => Promise.resolve(v), lean: () => ({ exec: () => Promise.resolve(v) }) });

function setup(row: Record<string, unknown>) {
  const playlists = { findById: vi.fn(() => exec(row)), updateOne: vi.fn(() => exec({})), deleteOne: vi.fn(() => exec({})) };
  // `hidden` is a lesson the viewer cannot see (unpublished, someone else's).
  const shadowing = { byIds: vi.fn((_u: string, ids: Types.ObjectId[]) => Promise.resolve(ids.filter((i) => i !== hidden).map((_id) => ({ _id, source: {}, visibility: "public" })))) };
  return { svc: new ShadowingPlaylistService(playlists as never, shadowing as never), playlists };
}
const row = (patch: Record<string, unknown> = {}) => ({ _id: new Types.ObjectId(), title: "t", visibility: "private", owner: new Types.ObjectId(me.sub), lessons: [a, hidden, b], ...patch });
const id = new Types.ObjectId().toString();

describe("ShadowingPlaylistService", () => {
  it("does not show someone else's private playlist", async () => {
    await expect(setup(row({ owner: other })).svc.get(me, id)).rejects.toThrow(NotFoundException);
  });

  it("lets a learner read, but not change, a public playlist", async () => {
    const { svc, playlists } = setup(row({ owner: other, visibility: "public" }));
    await expect(svc.get(me, id)).resolves.toMatchObject({ count: 2, editable: false });
    await expect(svc.remove(me, id)).rejects.toThrow(ForbiddenException);
    expect(playlists.deleteOne).not.toHaveBeenCalled();
  });

  it("refuses a public playlist from a learner", async () => {
    await expect(setup(row()).svc.create(me, { title: "x", public: true })).rejects.toThrow(ForbiddenException);
  });

  it("lets only an admin show a playlist to the community", async () => {
    await expect(setup(row()).svc.update(me, id, { public: true })).rejects.toThrow(ForbiddenException);
    const { svc, playlists } = setup(row());
    await svc.update({ ...me, role: "ADMIN" as never }, id, { public: true });
    expect(playlists.updateOne).toHaveBeenCalledWith(expect.anything(), { $set: { visibility: "public" } });
  });

  it("moves a lesson past the ones the viewer cannot see", async () => {
    const { svc, playlists } = setup(row());
    await svc.move(me, id, String(b), -1);
    expect(playlists.updateOne).toHaveBeenCalledWith(expect.anything(), { $set: { lessons: [b, hidden, a] } });
  });
});
