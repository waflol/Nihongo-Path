import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  type OnModuleInit,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types, isValidObjectId } from "mongoose";
import { AiExampleService } from "../ai/ai-example.service.js";
import type { AuthUser } from "../auth/auth.types.js";
import { CONTENT_ADMIN } from "../common/roles.js";
import { QuotaService } from "../entitlements/quota.service.js";
import { FeatureConfig, type FeatureConfigDocument } from "../entitlements/schemas/feature-config.schema.js";
import type { MyLessonDto } from "./shadowing.dto.js";
import { ShadowingLesson, type ShadowingLessonDocument, type ShadowingSegment } from "./schemas/shadowing-lesson.schema.js";
import { ShadowingProgress, type ShadowingProgressDocument } from "./schemas/shadowing-progress.schema.js";
import { checkSegments, MAX_SEGMENTS, parseSubtitles, type DraftSegment } from "./subtitles.js";
import { readWindow, transcribePrompt, WINDOW_SECONDS, type TranscriptWindow } from "./transcribe.js";

/** Metered: one AI transcript of one video. Limits per plan are edited in admin "Hạn mức & gói". */
export const TRANSCRIPT_FEATURE = "shadowing-transcript";
/** The longest video a learner may have transcribed. */
export const MY_MAX_SECONDS = 600;
/** Private lessons a learner may keep (pasted subtitles cost no AI, but still take space). */
export const MY_MAX_LESSONS = 20;
/** A job older than this was lost (the server restarted). */
const STALE_MS = 15 * 60_000;

export interface MyLessonView {
  _id: string;
  title: string;
  level: string;
  topic: string;
  youtubeId: string;
  segmentCount: number;
  durationMs: number;
  state: "processing" | "ready" | "failed";
  error?: string;
  /** 5-minute windows finished / in all, while the AI writes. */
  progress?: { done: number; total: number };
  createdAt?: Date;
}

export interface MyLessons {
  lessons: MyLessonView[];
  /** AI transcripts this period; `limit: null` = unlimited. */
  quota: { used: number; limit: number | null; maxSeconds: number };
}

type Row = {
  _id: Types.ObjectId;
  title: string;
  level: string;
  topic?: string;
  source: { youtubeId?: string };
  segmentCount: number;
  durationMs?: number;
  createdAt?: Date;
  ai?: { state?: string; error?: string; reservationId?: string; startedAt?: Date; done?: number; total?: number };
};

/** A learner's own video lessons (private to them), with the AI transcript job. */
@Injectable()
export class ShadowingMineService implements OnModuleInit {
  private readonly logger = new Logger(ShadowingMineService.name);

  constructor(
    @InjectModel(ShadowingLesson.name) private readonly lessons: Model<ShadowingLessonDocument>,
    @InjectModel(ShadowingProgress.name) private readonly progress: Model<ShadowingProgressDocument>,
    @InjectModel(FeatureConfig.name) private readonly features: Model<FeatureConfigDocument>,
    private readonly quota: QuotaService,
    private readonly ai: AiExampleService,
  ) {}

  /** A feature without a config row is unlimited, so create it (never overwriting an edited one). */
  async onModuleInit(): Promise<void> {
    await this.features
      .updateOne(
        { featureKey: TRANSCRIPT_FEATURE },
        {
          $setOnInsert: {
            featureKey: TRANSCRIPT_FEATURE,
            enabled: true,
            limits: ["FREE", "PRO", "VIP"].map((plan) => ({ plan, limit: 1 })),
            period: "MONTH",
            tz: "Asia/Ho_Chi_Minh",
            overLimit: "BLOCK",
          },
        },
        { upsert: true },
      )
      .exec()
      .catch((err: Error) => this.logger.warn(`quota config: ${err.message}`));
  }

  /** One window of an AI transcript (also used by the admin editor, without quota). */
  async transcribeWindow(youtubeId: string, startSec: number, endSec: number): Promise<TranscriptWindow> {
    const res = await this.ai.transcribeYoutube(youtubeId, startSec, endSec, transcribePrompt(startSec, endSec), (answer) =>
      readWindow(answer, startSec, endSec),
    );
    if (!res.value) {
      this.logger.warn(`transcript ${youtubeId} ${startSec}-${endSec}: ${res.error ?? "no answer"}`);
      throw new ServiceUnavailableException(res.error ?? "AI chưa chép lời được video này, thử lại sau");
    }
    return res.value;
  }

  async list(user: AuthUser): Promise<MyLessons> {
    const rows = (await this.lessons
      .find({ visibility: "private", owner: new Types.ObjectId(user.sub) }, { segments: 0 })
      .sort({ createdAt: -1 })
      .lean()
      .exec()) as unknown as Row[];
    for (const row of rows) await this.expire(row);
    const usage = CONTENT_ADMIN.includes(user.role)
      ? { used: 0, limit: null }
      : ((await this.quota.remaining(user.sub, TRANSCRIPT_FEATURE)) as { used: number; limit: number | null });
    return {
      lessons: rows.map((r) => this.view(r)),
      quota: { used: usage.used, limit: usage.limit, maxSeconds: MY_MAX_SECONDS },
    };
  }

  /**
   * Add a video of my own: with `transcript` the sentences come from the pasted
   * text; without it AI transcribes the video in the background (metered).
   */
  async create(user: AuthUser, dto: MyLessonDto): Promise<MyLessonView> {
    const owner = new Types.ObjectId(user.sub);
    if ((await this.lessons.countDocuments({ visibility: "private", owner })) >= MY_MAX_LESSONS) {
      throw new BadRequestException(`Bạn đã có ${MY_MAX_LESSONS} video. Xoá bớt rồi thêm tiếp.`);
    }
    if (await this.lessons.exists({ visibility: "private", owner, "source.youtubeId": dto.youtubeId })) {
      throw new BadRequestException("Bạn đã thêm video này rồi");
    }
    const base = {
      title: dto.title.trim(),
      level: dto.level ?? "N4",
      topic: dto.topic ?? "other",
      visibility: "private" as const,
      owner,
      createdBy: user.sub,
      updatedBy: user.sub,
      status: "draft" as const,
      source: { kind: "youtube" as const, youtubeId: dto.youtubeId, rights: "embed" as const, attribution: "YouTube", checkedAt: new Date() },
    };

    if (dto.transcript?.trim()) {
      const { segments, errors } = parseSubtitles(dto.transcript);
      const issues = checkSegments(segments, "youtube");
      if (!segments.length || issues.length || segments.length > MAX_SEGMENTS) {
        throw new BadRequestException(errors[0]?.message ?? issues[0]?.message ?? "Không đọc được phụ đề");
      }
      const doc = await this.lessons.create({ ...base, ...this.content(segments), ai: { state: "ready" } });
      return this.view(doc.toObject() as unknown as Row);
    }

    const seconds = Math.ceil(dto.durationSec ?? 0);
    if (!seconds) throw new BadRequestException("Chưa đọc được thời lượng video, chờ trình phát tải xong rồi thử lại");
    if (seconds > MY_MAX_SECONDS) throw new BadRequestException(`AI chỉ chép lời video dài tối đa ${MY_MAX_SECONDS / 60} phút`);
    // Throws 429 when the plan's transcripts for this period are used up.
    const booking = CONTENT_ADMIN.includes(user.role) ? undefined : await this.quota.reserve(user.sub, TRANSCRIPT_FEATURE);
    let doc;
    try {
      doc = await this.lessons.create({
        ...base,
        segments: [],
        segmentCount: 0,
        ai: { state: "processing", startedAt: new Date(), reservationId: booking?.reservationId, done: 0, total: Math.ceil(seconds / WINDOW_SECONDS) },
      });
    } catch (err) {
      if (booking?.reservationId) await this.quota.release(booking.reservationId);
      throw err;
    }
    void this.run(String(doc._id), dto, seconds, booking?.reservationId);
    return this.view(doc.toObject() as unknown as Row);
  }

  async remove(userId: string, id: string): Promise<{ deleted: true }> {
    const row = isValidObjectId(id)
      ? ((await this.lessons.findOne({ _id: id, visibility: "private", owner: new Types.ObjectId(userId) }, { segments: 0 }).lean().exec()) as unknown as Row | null)
      : null;
    if (!row) throw new NotFoundException("Không tìm thấy video");
    await this.expire(row);
    // Deleting a running job would hand the quota back while the AI still works.
    if (row.ai?.state === "processing") throw new BadRequestException("AI đang chép lời video này, đợi xong rồi xoá");
    await this.lessons.deleteOne({ _id: row._id }).exec();
    await this.progress.deleteMany({ lesson: row._id }).exec();
    return { deleted: true };
  }

  /** The background job: every window of the video, then settle (or give back) the quota. */
  private async run(id: string, dto: MyLessonDto, seconds: number, reservationId?: string): Promise<void> {
    try {
      const segments: DraftSegment[] = [];
      let first: TranscriptWindow | undefined;
      for (let at = 0; at < seconds; at += WINDOW_SECONDS) {
        const part = await this.transcribeWindow(dto.youtubeId, at, Math.min(seconds, at + WINDOW_SECONDS));
        first ??= part;
        segments.push(...part.segments);
        await this.lessons.updateOne({ _id: id }, { $set: { "ai.done": at / WINDOW_SECONDS + 1 } }).exec();
      }
      if (!segments.length) throw new Error("Không nghe thấy tiếng Nhật trong video này");
      await this.lessons
        .updateOne(
          { _id: id },
          {
            $set: {
              ...this.content(segments.slice(0, MAX_SEGMENTS)),
              // What the learner chose wins over what the AI suggests.
              ...(!dto.level && first?.level ? { level: first.level } : {}),
              ...(!dto.topic && first?.topic ? { topic: first.topic } : {}),
              ai: { state: "ready" },
            },
          },
        )
        .exec();
      if (reservationId) await this.quota.settle(reservationId);
    } catch (err) {
      const message = (err as Error).message.slice(0, 300);
      this.logger.warn(`transcript job ${id}: ${message}`);
      await this.lessons.updateOne({ _id: id }, { $set: { ai: { state: "failed", error: message } } }).exec().catch(() => undefined);
      if (reservationId) await this.quota.release(reservationId).catch(() => undefined);
    }
  }

  private async expire(row: Row): Promise<void> {
    if (row.ai?.state !== "processing" || Date.now() - new Date(row.ai.startedAt ?? 0).getTime() < STALE_MS) return;
    if (row.ai.reservationId) await this.quota.release(row.ai.reservationId);
    row.ai = { state: "failed", error: "Việc chép lời bị gián đoạn, hãy xoá video và thêm lại" };
    await this.lessons.updateOne({ _id: row._id }, { $set: { ai: row.ai } }).exec();
  }

  private content(drafts: DraftSegment[]) {
    const segments: ShadowingSegment[] = drafts.map((s, idx) => ({
      idx,
      text: s.text,
      startMs: s.startMs,
      endMs: s.endMs,
      ...(s.translation ? { translation: s.translation } : {}),
    }));
    return { segments, segmentCount: segments.length, durationMs: Math.max(0, ...segments.map((s) => s.endMs ?? 0)) };
  }

  private view(r: Row): MyLessonView {
    return {
      _id: String(r._id),
      title: r.title,
      level: r.level,
      topic: r.topic ?? "other",
      youtubeId: r.source.youtubeId ?? "",
      segmentCount: r.segmentCount,
      durationMs: r.durationMs ?? 0,
      state: (r.ai?.state as MyLessonView["state"]) ?? "ready",
      ...(r.ai?.error ? { error: r.ai.error } : {}),
      ...(r.ai?.state === "processing" && r.ai.total ? { progress: { done: r.ai.done ?? 0, total: r.ai.total } } : {}),
      createdAt: r.createdAt,
    };
  }
}
