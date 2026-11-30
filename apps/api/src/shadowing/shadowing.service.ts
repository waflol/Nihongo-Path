import { BadRequestException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types, isValidObjectId } from "mongoose";
import type { AuthUser } from "../auth/auth.types.js";
import { ExamAudioAsset, type ExamAudioAssetDocument } from "../exams/schemas/audio-asset.schema.js";
import { ReadingService } from "../flashcards/reading.service.js";
import type { LessonDto, LessonUpdateDto } from "./shadowing.dto.js";
import {
  ShadowingLesson,
  type ShadowingLessonDocument,
  type ShadowingSegment,
  type ShadowingSource,
} from "./schemas/shadowing-lesson.schema.js";
import { type PracticedSegment, ShadowingProgress, type ShadowingProgressDocument } from "./schemas/shadowing-progress.schema.js";
import { checkSegments, parseSubtitles, type DraftSegment, type ParsedSubtitles, type SourceKind } from "./subtitles.js";

/** What a list shows — never the sentences. */
const SUMMARY = { segments: 0 } as const;
/** Fields a learner may see of a lesson. */
const LEARNER_FIELDS = {
  title: 1,
  description: 1,
  level: 1,
  tags: 1,
  "source.kind": 1,
  "source.assetId": 1,
  "source.attribution": 1,
  durationMs: 1,
  segmentCount: 1,
  publishedAt: 1,
} as const;
/** Learners see published lessons that may be shown publicly. */
const VISIBLE = { status: "published", "source.rights": { $ne: "reference" } } as const;

export interface LessonProgressView {
  lastPositionMs: number;
  lastSegmentIdx: number;
  /** Distinct sentences practised (NP-704). */
  completedCount: number;
  /** Which sentences, on the lesson route only. */
  segments?: PracticedSegment[];
  updatedAt?: Date;
}

/** Most sentences one practice turn may cover (plan-shadowing §4.4: 1–5). */
export const MAX_TURN = 5;

/**
 * Add one practice turn over sentences `from…to` to what was practised before:
 * each sentence gets one more attempt and the time of this turn. Pure, sorted by idx.
 */
export function mergePracticed(before: PracticedSegment[], from: number, to: number, at: Date): PracticedSegment[] {
  const byIdx = new Map(before.map((s) => [s.idx, { idx: s.idx, attempts: s.attempts, practicedAt: s.practicedAt }]));
  for (let idx = from; idx <= to; idx++) {
    const prev = byIdx.get(idx);
    byIdx.set(idx, { idx, attempts: (prev?.attempts ?? 0) + 1, practicedAt: at });
  }
  return [...byIdx.values()].sort((a, b) => a.idx - b.idx);
}

const PROGRESS_FIELDS = { lesson: 1, lastPositionMs: 1, lastSegmentIdx: 1, completedCount: 1, updatedAt: 1 } as const;
type ProgressRow = { lesson: Types.ObjectId; lastPositionMs: number; lastSegmentIdx: number; completedCount?: number; updatedAt?: Date; segments?: PracticedSegment[] };
const progressView = (r: ProgressRow): LessonProgressView => ({
  lastPositionMs: r.lastPositionMs,
  lastSegmentIdx: r.lastSegmentIdx,
  completedCount: r.completedCount ?? 0,
  ...(r.segments ? { segments: r.segments.map((s) => ({ idx: s.idx, attempts: s.attempts, practicedAt: s.practicedAt })) } : {}),
  updatedAt: r.updatedAt,
});

/** A lesson as a learner receives it (`segments` only on the detail route). */
export interface LearnerLessonView {
  _id: Types.ObjectId;
  title: string;
  description: string;
  level: string;
  tags: string[];
  source: { kind: SourceKind; assetId?: string; attribution: string };
  durationMs?: number;
  segmentCount: number;
  publishedAt?: Date;
  segments?: ShadowingSegment[];
  progress: LessonProgressView | null;
}
type LearnerLesson = Omit<LearnerLessonView, "progress">;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** `tags` as stored: trimmed, lower-cased, unique, non-empty. */
function cleanTags(tags: string[] | undefined): string[] {
  return [...new Set((tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 10);
}

/** Trim every sentence, number them, and drop times a `tts` lesson does not use. */
export function normalizeSegments(segments: DraftSegment[], kind: SourceKind): ShadowingSegment[] {
  return segments.map((s, idx) => {
    const reading = s.reading?.trim();
    const translation = s.translation?.trim();
    return {
      idx,
      text: s.text.trim(),
      ...(kind !== "tts" && s.startMs !== undefined ? { startMs: s.startMs } : {}),
      ...(kind !== "tts" && s.endMs !== undefined ? { endMs: s.endMs } : {}),
      ...(reading ? { reading } : {}),
      ...(translation ? { translation } : {}),
    };
  });
}

/**
 * Why a lesson may not be shown to learners yet; `[]` = it may be published.
 * Pure, so the rules are tested without a database.
 */
export function publishProblems(lesson: { source: Pick<ShadowingSource, "kind" | "rights" | "assetId">; segments: DraftSegment[] }): string[] {
  const problems: string[] = [];
  if (lesson.segments.length === 0) problems.push("Bài chưa có câu nào");
  if (lesson.source.rights === "reference") problems.push("Bài chỉ để tham khảo (reference) không được xuất bản");
  if (lesson.source.kind === "youtube") problems.push("Nguồn YouTube chưa được bật (chờ quyết định Q-22)");
  if (lesson.source.kind === "audio") {
    if (!lesson.source.assetId) problems.push("Chưa chọn file âm thanh");
    if (lesson.source.rights !== "own" && lesson.source.rights !== "licensed") {
      problems.push("File âm thanh phải là của mình (own) hoặc có giấy phép (licensed)");
    }
  }
  for (const issue of checkSegments(lesson.segments, lesson.source.kind)) {
    problems.push(issue.sentence ? `Câu ${issue.sentence}: ${issue.message}` : issue.message);
  }
  return problems;
}

/** Shadowing lessons (NP-703, plan-shadowing §4): admin authoring + the learner catalogue and progress. */
@Injectable()
export class ShadowingService {
  constructor(
    @InjectModel(ShadowingLesson.name) private readonly lessons: Model<ShadowingLessonDocument>,
    @InjectModel(ShadowingProgress.name) private readonly progress: Model<ShadowingProgressDocument>,
    @InjectModel(ExamAudioAsset.name) private readonly audio: Model<ExamAudioAssetDocument>,
    private readonly reading: ReadingService,
  ) {}

  // ---------------------------------------------------------------- admin

  adminList(query: { status?: string; level?: string; q?: string }) {
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.level) filter.level = query.level;
    if (query.q?.trim()) filter.title = { $regex: escapeRegex(query.q.trim()), $options: "i" };
    return this.lessons.find(filter, SUMMARY).sort({ updatedAt: -1 }).limit(200).lean().exec();
  }

  async adminGet(id: string) {
    const lesson = isValidObjectId(id) ? await this.lessons.findById(id).lean().exec() : null;
    if (!lesson) throw new NotFoundException("Không tìm thấy bài shadowing");
    return lesson;
  }

  async create(caller: AuthUser, dto: LessonDto) {
    const fields = await this.prepare(dto);
    const doc = await this.lessons.create({ ...fields, status: "draft", createdBy: caller.sub, updatedBy: caller.sub });
    return doc.toObject();
  }

  /** Edit a lesson. A published lesson stays published only if it still passes the publish checks. */
  async update(caller: AuthUser, id: string, dto: LessonUpdateDto) {
    const current = await this.adminGet(id);
    const merged: LessonDto = {
      title: dto.title ?? current.title,
      description: dto.description ?? current.description,
      level: dto.level ?? current.level,
      tags: dto.tags ?? current.tags,
      source: dto.source ?? current.source,
      segments: dto.segments ?? current.segments,
    };
    const fields = await this.prepare(merged);
    if (current.status === "published") this.assertPublishable(fields);
    const updated = await this.lessons
      .findByIdAndUpdate(id, { $set: { ...fields, updatedBy: caller.sub } }, { new: true })
      .lean()
      .exec();
    if (!updated) throw new NotFoundException("Không tìm thấy bài shadowing");
    return updated;
  }

  async publish(caller: AuthUser, id: string) {
    const lesson = await this.adminGet(id);
    this.assertPublishable(lesson);
    return this.lessons
      .findByIdAndUpdate(id, { $set: { status: "published", publishedAt: lesson.publishedAt ?? new Date(), updatedBy: caller.sub } }, { new: true, projection: SUMMARY })
      .lean()
      .exec();
  }

  async unpublish(caller: AuthUser, id: string) {
    await this.adminGet(id);
    return this.lessons
      .findByIdAndUpdate(id, { $set: { status: "draft", updatedBy: caller.sub } }, { new: true, projection: SUMMARY })
      .lean()
      .exec();
  }

  /** Delete a lesson and every learner's progress in it. */
  async remove(id: string): Promise<{ deleted: true; progress: number }> {
    await this.adminGet(id);
    await this.lessons.deleteOne({ _id: id }).exec();
    const r = await this.progress.deleteMany({ lesson: new Types.ObjectId(id) }).exec();
    return { deleted: true, progress: r.deletedCount ?? 0 };
  }

  parse(text: string): ParsedSubtitles {
    return parseSubtitles(text);
  }

  /** Suggested hiragana per sentence ("" when it has no kanji); one at a time — the tokenizer is shared. */
  async readings(texts: string[]): Promise<{ readings: string[] }> {
    const readings: string[] = [];
    for (const text of texts) readings.push(text.trim() ? (await this.reading.analyze(text)).reading : "");
    return { readings };
  }

  /** Validate + normalise what an admin sent; throws 400 with every problem listed. */
  private async prepare(dto: LessonDto) {
    const kind = dto.source.kind;
    if (kind === "youtube") throw new BadRequestException("Nguồn YouTube chưa được bật (chờ quyết định Q-22)");
    const issues = checkSegments(dto.segments, kind);
    if (issues.length) {
      throw new BadRequestException(issues.slice(0, 20).map((i) => (i.sentence ? `Câu ${i.sentence}: ${i.message}` : i.message)));
    }
    if (kind === "audio" && dto.source.assetId) {
      if (!isValidObjectId(dto.source.assetId) || !(await this.audio.exists({ _id: dto.source.assetId }))) {
        throw new UnprocessableEntityException("Không tìm thấy file âm thanh đã chọn");
      }
    }
    const segments = normalizeSegments(dto.segments, kind);
    const ends = segments.map((s) => s.endMs ?? 0);
    const source: ShadowingSource = {
      kind,
      rights: dto.source.rights,
      attribution: dto.source.attribution?.trim() ?? "",
      checkedAt: new Date(),
      ...(kind === "audio" && dto.source.assetId ? { assetId: dto.source.assetId } : {}),
    };
    return {
      title: dto.title.trim(),
      description: dto.description?.trim() ?? "",
      level: dto.level,
      tags: cleanTags(dto.tags),
      source,
      segments,
      segmentCount: segments.length,
      // 0 = unknown (a `tts` lesson is read sentence by sentence).
      durationMs: kind === "tts" ? 0 : Math.max(0, ...ends),
    };
  }

  private assertPublishable(lesson: { source: Pick<ShadowingSource, "kind" | "rights" | "assetId">; segments: DraftSegment[] }) {
    const problems = publishProblems(lesson);
    if (problems.length) throw new UnprocessableEntityException(problems.slice(0, 20));
  }

  // -------------------------------------------------------------- learner

  /** Published lessons (filter by level / tag) with this learner's place in each. */
  async list(userId: string, query: { level?: string; tag?: string }): Promise<LearnerLessonView[]> {
    const filter: Record<string, unknown> = { ...VISIBLE };
    if (query.level) filter.level = query.level;
    if (query.tag?.trim()) filter.tags = query.tag.trim().toLowerCase();
    const lessons = (await this.lessons.find(filter, LEARNER_FIELDS).sort({ publishedAt: -1 }).limit(200).lean().exec()) as unknown as LearnerLesson[];
    const mine = await this.progressOf(userId, lessons.map((l) => l._id));
    return lessons.map((l) => ({ ...l, progress: mine.get(String(l._id)) ?? null }));
  }

  /** "Tiếp tục học": the learner's five most recent lessons that are still published. */
  async recent(userId: string): Promise<LearnerLessonView[]> {
    if (!isValidObjectId(userId)) return [];
    const rows = await this.progress
      .find({ user: new Types.ObjectId(userId) }, PROGRESS_FIELDS)
      .sort({ updatedAt: -1 })
      .limit(10)
      .lean()
      .exec();
    if (!rows.length) return [];
    const lessons = (await this.lessons
      .find({ ...VISIBLE, _id: { $in: rows.map((r) => r.lesson) } }, LEARNER_FIELDS)
      .lean()
      .exec()) as unknown as LearnerLesson[];
    const byId = new Map(lessons.map((l) => [String(l._id), l]));
    return rows
      .filter((r) => byId.has(String(r.lesson)))
      .slice(0, 5)
      .map((r) => ({
        ...byId.get(String(r.lesson))!,
        progress: progressView(r as ProgressRow),
      }));
  }

  /** One published lesson with its sentences and this learner's place in it. */
  async get(userId: string, id: string): Promise<LearnerLessonView> {
    const lesson = isValidObjectId(id)
      ? ((await this.lessons.findOne({ ...VISIBLE, _id: id }, { ...LEARNER_FIELDS, segments: 1 }).lean().exec()) as unknown as LearnerLesson | null)
      : null;
    if (!lesson) throw new NotFoundException("Không tìm thấy bài shadowing");
    const mine = await this.progressOf(userId, [lesson._id], true);
    return { ...lesson, progress: mine.get(String(lesson._id)) ?? null };
  }

  async saveProgress(userId: string, id: string, body: { lastPositionMs: number; lastSegmentIdx: number }) {
    const lesson = isValidObjectId(id) ? await this.lessons.findOne({ ...VISIBLE, _id: id }, { segmentCount: 1, durationMs: 1 }).lean().exec() : null;
    if (!lesson || !isValidObjectId(userId)) throw new NotFoundException("Không tìm thấy bài shadowing");
    const lastSegmentIdx = Math.min(body.lastSegmentIdx, Math.max(0, lesson.segmentCount - 1));
    const lastPositionMs = lesson.durationMs ? Math.min(body.lastPositionMs, lesson.durationMs) : body.lastPositionMs;
    await this.progress
      .updateOne(
        { user: new Types.ObjectId(userId), lesson: lesson._id },
        { $set: { lastPositionMs, lastSegmentIdx } },
        { upsert: true },
      )
      .exec();
    return { lastPositionMs, lastSegmentIdx };
  }

  /**
   * One practice turn over sentences `fromIdx…toIdx` (≤ {@link MAX_TURN}) — NP-704.
   * Read-merge-write on the learner's own row: the only writer is this learner, so last write wins.
   */
  async markPracticed(userId: string, id: string, body: { fromIdx: number; toIdx: number }) {
    const lesson = isValidObjectId(id) ? await this.lessons.findOne({ ...VISIBLE, _id: id }, { segmentCount: 1 }).lean().exec() : null;
    if (!lesson || !isValidObjectId(userId)) throw new NotFoundException("Không tìm thấy bài shadowing");
    const last = lesson.segmentCount - 1;
    if (body.fromIdx > body.toIdx || body.toIdx > last || body.toIdx - body.fromIdx >= MAX_TURN) {
      throw new BadRequestException(`Một lượt luyện gồm 1–${MAX_TURN} câu liên tiếp trong bài`);
    }
    const key = { user: new Types.ObjectId(userId), lesson: lesson._id };
    const row = await this.progress.findOne(key, { segments: 1 }).lean().exec();
    const segments = mergePracticed(row?.segments ?? [], body.fromIdx, body.toIdx, new Date());
    await this.progress
      .updateOne(key, { $set: { segments, completedCount: segments.length, lastSegmentIdx: body.toIdx } }, { upsert: true })
      .exec();
    return { completedCount: segments.length, segments };
  }

  private async progressOf(userId: string, lessonIds: Types.ObjectId[], withSegments = false): Promise<Map<string, LessonProgressView>> {
    if (!lessonIds.length || !isValidObjectId(userId)) return new Map();
    const rows = (await this.progress
      .find({ user: new Types.ObjectId(userId), lesson: { $in: lessonIds } }, withSegments ? { ...PROGRESS_FIELDS, segments: 1 } : PROGRESS_FIELDS)
      .lean()
      .exec()) as unknown as ProgressRow[];
    return new Map(rows.map((r) => [String(r.lesson), progressView(r)]));
  }
}
