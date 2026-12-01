import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types, isValidObjectId } from "mongoose";
import type { AuthUser } from "../auth/auth.types.js";
import { CONTENT_ADMIN } from "../common/roles.js";
import { ShadowingPlaylist, type ShadowingPlaylistDocument } from "./schemas/shadowing-playlist.schema.js";
import type { PlaylistDto, PlaylistUpdateDto } from "./shadowing-playlist.dto.js";
import { ShadowingService, type LearnerLessonView } from "./shadowing.service.js";

export const MAX_PLAYLISTS = 20;
export const MAX_PLAYLIST_LESSONS = 100;
const MAX_PUBLIC_SHOWN = 100;

type Row = {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  visibility: "public" | "private";
  owner: Types.ObjectId;
  lessons: Types.ObjectId[];
};

export interface PlaylistCard {
  _id: string;
  title: string;
  description: string;
  visibility: "public" | "private";
  /** Lessons the viewer can see in it. */
  count: number;
  /** YouTube id of the first video, for the cover. */
  cover?: string;
  /** May rename, reorder and delete it. */
  editable: boolean;
}
export interface PlaylistView extends PlaylistCard {
  lessons: LearnerLessonView[];
}

/** Playlists of shadowing lessons: my own (private) and the admins' (public). */
@Injectable()
export class ShadowingPlaylistService {
  constructor(
    @InjectModel(ShadowingPlaylist.name) private readonly playlists: Model<ShadowingPlaylistDocument>,
    private readonly shadowing: ShadowingService,
  ) {}

  /** My playlists and the public ones. With `lessonId`, also which of them hold that lesson. */
  async list(user: AuthUser, lessonId?: string): Promise<{ mine: (PlaylistCard & { has?: boolean })[]; public: PlaylistCard[]; canPublish: boolean }> {
    const own = (await this.playlists.find({ visibility: "private", owner: this.userId(user) }).sort({ updatedAt: -1 }).limit(MAX_PLAYLISTS).lean().exec()) as unknown as Row[];
    const shared = (await this.playlists.find({ visibility: "public" }).sort({ updatedAt: -1 }).limit(MAX_PUBLIC_SHOWN).lean().exec()) as unknown as Row[];
    const visible = await this.visible(user, [...own, ...shared].flatMap((p) => p.lessons));
    const card = (p: Row) => ({
      ...this.card(user, p, p.lessons.map((id) => visible.get(String(id))).filter((l) => !!l)),
      ...(lessonId ? { has: p.lessons.some((id) => String(id) === lessonId) } : {}),
    });
    return {
      mine: own.map(card),
      // An empty public playlist is only of use to the admin who is filling it.
      public: shared.map(card).filter((p) => p.count > 0 || p.editable),
      canPublish: this.isAdmin(user),
    };
  }

  async get(user: AuthUser, id: string): Promise<PlaylistView & { canPublish: boolean }> {
    const row = await this.readable(user, id);
    const visible = await this.visible(user, row.lessons);
    const lessons = row.lessons.map((l) => visible.get(String(l))).filter((l) => !!l);
    return { ...this.card(user, row, lessons), lessons, canPublish: this.isAdmin(user) };
  }

  async create(user: AuthUser, dto: PlaylistDto): Promise<PlaylistCard> {
    if (dto.public && !this.isAdmin(user)) throw new ForbiddenException("Chỉ quản trị viên tạo được playlist công khai");
    const visibility = dto.public ? "public" : "private";
    if (visibility === "private" && (await this.playlists.countDocuments({ visibility, owner: this.userId(user) })) >= MAX_PLAYLISTS) {
      throw new BadRequestException(`Bạn đã có ${MAX_PLAYLISTS} playlist. Xoá bớt rồi tạo thêm.`);
    }
    const title = dto.title.trim();
    if (!title) throw new BadRequestException("Chưa đặt tên playlist");
    const lessons = dto.lessonId ? [await this.addable(user, dto.lessonId, visibility)] : [];
    const doc = await this.playlists.create({ title, description: dto.description?.trim() ?? "", visibility, owner: this.userId(user), lessons });
    return this.card(user, doc.toObject() as unknown as Row, []);
  }

  async update(user: AuthUser, id: string, dto: PlaylistUpdateDto): Promise<PlaylistView & { canPublish: boolean }> {
    const row = await this.editable(user, id);
    const title = dto.title?.trim();
    if (dto.title !== undefined && !title) throw new BadRequestException("Chưa đặt tên playlist");
    const visibility = dto.public === undefined ? undefined : dto.public ? "public" : "private";
    if (visibility && visibility !== row.visibility) {
      if (!this.isAdmin(user)) throw new ForbiddenException("Chỉ quản trị viên đổi được chế độ công khai");
      if (visibility === "public") {
        const visible = await this.visible(user, row.lessons);
        if ([...visible.values()].some((l) => l.visibility === "private")) {
          throw new BadRequestException("Playlist có video riêng tư. Bỏ video đó ra rồi mới công khai được.");
        }
      }
    }
    await this.playlists
      .updateOne(
        { _id: row._id },
        {
          $set: {
            ...(title ? { title } : {}),
            ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
            // Taken back, it becomes the private playlist of the admin who did it.
            ...(visibility && visibility !== row.visibility ? { visibility, ...(visibility === "private" ? { owner: this.userId(user) } : {}) } : {}),
          },
        },
      )
      .exec();
    return this.get(user, id);
  }

  async remove(user: AuthUser, id: string): Promise<{ deleted: true }> {
    const row = await this.editable(user, id);
    await this.playlists.deleteOne({ _id: row._id }).exec();
    return { deleted: true };
  }

  async addLesson(user: AuthUser, id: string, lessonId: string): Promise<{ added: true }> {
    const row = await this.editable(user, id);
    const lesson = await this.addable(user, lessonId, row.visibility);
    if (row.lessons.some((l) => String(l) === lessonId)) return { added: true };
    if (row.lessons.length >= MAX_PLAYLIST_LESSONS) throw new BadRequestException(`Mỗi playlist tối đa ${MAX_PLAYLIST_LESSONS} video`);
    await this.playlists.updateOne({ _id: row._id }, { $addToSet: { lessons: lesson } }).exec();
    return { added: true };
  }

  async removeLesson(user: AuthUser, id: string, lessonId: string): Promise<PlaylistView & { canPublish: boolean }> {
    const row = await this.editable(user, id);
    if (!isValidObjectId(lessonId)) throw new NotFoundException("Không tìm thấy video");
    await this.playlists.updateOne({ _id: row._id }, { $pull: { lessons: new Types.ObjectId(lessonId) } }).exec();
    return this.get(user, id);
  }

  /** Move a lesson one place up or down, past lessons the viewer cannot see. */
  async move(user: AuthUser, id: string, lessonId: string, dir: -1 | 1): Promise<PlaylistView & { canPublish: boolean }> {
    const row = await this.editable(user, id);
    const order = [...row.lessons];
    const from = order.findIndex((l) => String(l) === lessonId);
    if (from < 0) throw new NotFoundException("Video không có trong playlist");
    const visible = await this.visible(user, order);
    let to = from + dir;
    while (order[to] && !visible.has(String(order[to]))) to += dir;
    if (order[to]) {
      [order[from], order[to]] = [order[to], order[from]];
      await this.playlists.updateOne({ _id: row._id }, { $set: { lessons: order } }).exec();
    }
    return this.get(user, id);
  }

  // ----------------------------------------------------------------------

  private isAdmin(user: AuthUser): boolean {
    return (CONTENT_ADMIN as readonly string[]).includes(user.role);
  }

  private userId(user: AuthUser): Types.ObjectId {
    return new Types.ObjectId(user.sub);
  }

  /** Public ones, and mine; anything else does not exist for me. */
  private async readable(user: AuthUser, id: string): Promise<Row> {
    const row = isValidObjectId(id) ? ((await this.playlists.findById(id).lean().exec()) as unknown as Row | null) : null;
    if (!row || (row.visibility === "private" && String(row.owner) !== user.sub)) throw new NotFoundException("Không tìm thấy playlist");
    return row;
  }

  private async editable(user: AuthUser, id: string): Promise<Row> {
    const row = await this.readable(user, id);
    if (row.visibility === "public" && !this.isAdmin(user)) throw new ForbiddenException("Playlist này do quản trị viên quản lý");
    return row;
  }

  /** The lesson's id, when it may go into a playlist of this visibility. */
  private async addable(user: AuthUser, lessonId: string, visibility: "public" | "private"): Promise<Types.ObjectId> {
    const lesson = (await this.visible(user, isValidObjectId(lessonId) ? [new Types.ObjectId(lessonId)] : [])).get(lessonId);
    if (!lesson) throw new NotFoundException("Không tìm thấy video");
    if (visibility === "public" && lesson.visibility === "private") {
      throw new BadRequestException("Video riêng tư không thêm được vào playlist công khai");
    }
    return new Types.ObjectId(lessonId);
  }

  private async visible(user: AuthUser, ids: Types.ObjectId[]): Promise<Map<string, LearnerLessonView>> {
    const lessons = ids.length ? await this.shadowing.byIds(user.sub, ids) : [];
    return new Map(lessons.map((l) => [String(l._id), l]));
  }

  private card(user: AuthUser, p: Row, lessons: LearnerLessonView[]): PlaylistCard {
    const cover = lessons.find((l) => l.source.youtubeId)?.source.youtubeId;
    return {
      _id: String(p._id),
      title: p.title,
      description: p.description ?? "",
      visibility: p.visibility,
      count: lessons.length,
      ...(cover ? { cover } : {}),
      editable: p.visibility === "private" ? String(p.owner) === user.sub : this.isAdmin(user),
    };
  }
}
