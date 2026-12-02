import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException, ServiceUnavailableException, UnprocessableEntityException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types, isValidObjectId } from "mongoose";
import type { AuthUser } from "../auth/auth.types.js";
import { ExamAudioAsset, type ExamAudioAssetDocument } from "../exams/schemas/audio-asset.schema.js";
import { createHash } from "node:crypto";
import { CONTENT_ADMIN } from "../common/roles.js";
import { User, type UserDocument } from "../users/schemas/user.schema.js";
import { planAllows, PUBLIC_LESSONS } from "./catalog.js";
import { RateLimiterService } from "../common/rate-limiter.service.js";
import { AiResultCacheService } from "../ai/ai-result-cache.service.js";
import { GrammarPoint, type GrammarPointDocument } from "../content/schemas/grammar-point.schema.js";
import { Flashcard, type FlashcardDocument } from "../flashcards/schemas/card.schema.js";
import { UserCardProgress, type UserCardProgressDocument } from "../srs/schemas/progress.schema.js";
import { analysisPrompt, matchGrammar, readAnalysis, type GrammarEntry, type GrammarMatch, type SentenceAnalysis } from "./grammar.js";
import { evaluatePrompt, readEvaluation, type ShadowingEvaluation } from "./evaluate.js";
import { AiExampleService } from "../ai/ai-example.service.js";
import { readTranslations, translatePrompt } from "./translate.js";
import { fetchMaziiWord, type MaziiWord } from "../import/mazii-word.js";
import { chunkTokens, type SubtitleChunk } from "./chunks.js";
import { ReadingService } from "../flashcards/reading.service.js";
import type { EvaluatePracticeDto, LessonDto, LessonUpdateDto } from "./shadowing.dto.js";
import {
  ShadowingLesson,
  type ShadowingLessonDocument,
  type ShadowingSegment,
  type ShadowingSource,
} from "./schemas/shadowing-lesson.schema.js";
import { type PracticedSegment, ShadowingProgress, type ShadowingProgressDocument } from "./schemas/shadowing-progress.schema.js";
import { checkSegments, MAX_TRANSLATION, parseSubtitles, type DraftSegment, type ParsedSubtitles, type SourceKind } from "./subtitles.js";

/** What a list shows — never the sentences. */
const SUMMARY = { segments: 0 } as const;
/** Fields a learner may see of a lesson. */
const LEARNER_FIELDS = {
  title: 1,
  description: 1,
  level: 1,
  tags: 1,
  topic: 1,
  minPlan: 1,
  visibility: 1,
  "source.kind": 1,
  "source.assetId": 1,
  "source.youtubeId": 1,
  "source.attribution": 1,
  durationMs: 1,
  segmentCount: 1,
  publishedAt: 1,
} as const;
const WORD_CACHE_SIZE = 500;
const ANALYSIS_LIMIT = { limit: 20, windowMs: 10 * 60_000 };
const LIBRARY_TTL_MS = 5 * 60_000;
/** Bump the version when the prompt or the shape of the answer changes. */
const analysisKey = (sentence: string) => createHash("sha1").update(`shadowing-grammar:v2:${sentence}`).digest("hex");

export interface SentenceGrammar {
  matches: (GrammarMatch & { studied: boolean })[];
  analysis: SentenceAnalysis | null;
}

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
/** A learner's own private videos. */
const ownLessons = (userId: string) => ({ visibility: "private", owner: isValidObjectId(userId) ? new Types.ObjectId(userId) : null });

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
  source: { kind: SourceKind; assetId?: string; youtubeId?: string; attribution: string };
  durationMs?: number;
  segmentCount: number;
  publishedAt?: Date;
  segments?: ShadowingSegment[];
  progress: LessonProgressView | null;
  topic?: string;
  minPlan?: string;
  visibility?: string;
  /** In the library but above my plan. */
  locked?: boolean;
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
export function publishProblems(lesson: { source: Pick<ShadowingSource, "kind" | "rights" | "assetId" | "youtubeId">; segments: DraftSegment[] }): string[] {
  const problems: string[] = [];
  if (lesson.segments.length === 0) problems.push("Bài chưa có câu nào");
  if (lesson.source.rights === "reference") problems.push("Bài chỉ để tham khảo (reference) không được xuất bản");
  if (lesson.source.kind === "youtube") {
    if (!lesson.source.youtubeId) problems.push("Chưa nhập link YouTube");
    if (lesson.source.rights !== "embed") problems.push("Video YouTube chỉ được nhúng (rights: embed)");
  }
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
    private readonly ai: AiExampleService,
    private readonly aiCache: AiResultCacheService,
    @InjectModel(GrammarPoint.name) private readonly grammarPoints: Model<GrammarPointDocument>,
    @InjectModel(Flashcard.name) private readonly cards: Model<FlashcardDocument>,
    @InjectModel(UserCardProgress.name) private readonly reviews: Model<UserCardProgressDocument>,
    private readonly limiter: RateLimiterService,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
  ) {}

  private library: { at: number; entries: GrammarEntry[] } | null = null;
  private readonly analysing = new Map<string, Promise<SentenceAnalysis>>();

  private readonly words = new Map<string, MaziiWord | null>();

  // ---------------------------------------------------------------- admin

  adminList(query: { status?: string; level?: string; q?: string }) {
    // Learners' private videos are not part of the admin's library.
    const filter: Record<string, unknown> = { visibility: { $ne: "private" } };
    if (query.status) filter.status = query.status;
    if (query.level) filter.level = query.level;
    if (query.q?.trim()) filter.title = { $regex: escapeRegex(query.q.trim()), $options: "i" };
    return this.lessons.find(filter, SUMMARY).sort({ updatedAt: -1 }).limit(200).lean().exec();
  }

  async adminGet(id: string) {
    const lesson = isValidObjectId(id) ? await this.lessons.findById(id).lean().exec() : null;
    if (!lesson || lesson.visibility === "private") throw new NotFoundException("Không tìm thấy bài shadowing");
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

  /** Title and channel of a video from YouTube's public oEmbed endpoint (nothing else is fetched). */
  async youtubeInfo(youtubeId: string): Promise<{ title: string; author: string }> {
    if (!/^[\w-]{11}$/.test(youtubeId)) throw new BadRequestException("Mã video YouTube không hợp lệ");
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
    if (!res) throw new ServiceUnavailableException("Không kết nối được YouTube, thử lại sau");
    // 401 / 403: embedding is off; 400 / 404: no such video.
    if (!res.ok) throw new UnprocessableEntityException("Video không tồn tại, riêng tư hoặc không cho nhúng");
    const data = (await res.json().catch(() => ({}))) as { title?: unknown; author_name?: unknown };
    return { title: String(data.title ?? "").slice(0, 200), author: String(data.author_name ?? "").slice(0, 100) };
  }

  /** Vietnamese for up to {@link TRANSLATE_BATCH} consecutive sentences (`""` = not translated). Saves nothing. */
  async translate(texts: string[]): Promise<{ translations: string[] }> {
    const res = await this.ai.completeAny(translatePrompt(texts), { temperature: 0.2, purpose: "translate", words: texts.slice(0, 1) }, (answer) =>
      readTranslations(answer, texts.length, MAX_TRANSLATION),
    );
    if (!res.answered || !res.value || !res.value.some(Boolean)) {
      throw new ServiceUnavailableException("Chưa có dịch vụ AI nào dịch được, thử lại sau");
    }
    return { translations: res.value };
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
    if (kind === "youtube" && !dto.source.youtubeId) throw new BadRequestException("Chưa nhập link YouTube");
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
      ...(kind === "youtube" ? { youtubeId: dto.source.youtubeId } : {}),
    };
    return {
      title: dto.title.trim(),
      topic: dto.topic ?? "other",
      minPlan: dto.minPlan ?? "FREE",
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

  private assertPublishable(lesson: { source: Pick<ShadowingSource, "kind" | "rights" | "assetId" | "youtubeId">; segments: DraftSegment[] }) {
    const problems = publishProblems(lesson);
    if (problems.length) throw new UnprocessableEntityException(problems.slice(0, 20));
  }

  // -------------------------------------------------------------- learner

  /** Published lessons (filter by level / tag) with this learner's place in each. */
  async list(userId: string, query: { level?: string; tag?: string; topic?: string }): Promise<LearnerLessonView[]> {
    const filter: Record<string, unknown> = { ...PUBLIC_LESSONS };
    if (query.topic) filter.topic = query.topic;
    if (query.level) filter.level = query.level;
    if (query.tag?.trim()) filter.tags = query.tag.trim().toLowerCase();
    const lessons = (await this.lessons.find(filter, LEARNER_FIELDS).sort({ publishedAt: -1 }).limit(200).lean().exec()) as unknown as LearnerLesson[];
    const mine = await this.progressOf(userId, lessons.map((l) => l._id));
    const viewer = await this.viewer(userId);
    return lessons.map((l) => ({ ...l, locked: !viewer.opens(l.minPlan), progress: mine.get(String(l._id)) ?? null }));
  }

  /** My videos, latest first, with totals of what I practised (the "Đang học" page). */
  async history(userId: string): Promise<{ items: LearnerLessonView[]; totals: { videos: number; sentences: number; finished: number } }> {
    const rows = isValidObjectId(userId)
      ? await this.progress.find({ user: new Types.ObjectId(userId) }, PROGRESS_FIELDS).sort({ updatedAt: -1 }).limit(500).lean().exec()
      : [];
    const byId = new Map((rows.length ? await this.byIds(userId, rows.map((r) => r.lesson)) : []).map((l) => [String(l._id), l]));
    const items = rows.map((r) => byId.get(String(r.lesson))).filter((l) => !!l);
    return {
      items: items.slice(0, 30),
      totals: {
        videos: items.length,
        sentences: items.reduce((sum, l) => sum + (l.progress?.completedCount ?? 0), 0),
        // Practised every sentence, or listened up to the last one.
        finished: items.filter((l) => l.segmentCount > 0 && Math.max(l.progress?.completedCount ?? 0, (l.progress?.lastSegmentIdx ?? 0) + 1) >= l.segmentCount).length,
      },
    };
  }

  /** These lessons, as far as this learner can see them (published, or their own), with their place in each. */
  async byIds(userId: string, ids: Types.ObjectId[]): Promise<LearnerLessonView[]> {
    const lessons = (await this.lessons
      .find({ $or: [PUBLIC_LESSONS, ownLessons(userId)], _id: { $in: ids } }, LEARNER_FIELDS)
      .lean()
      .exec()) as unknown as LearnerLesson[];
    const mine = await this.progressOf(userId, lessons.map((l) => l._id));
    const viewer = await this.viewer(userId);
    return lessons.map((l) => ({ ...l, locked: l.visibility !== "private" && !viewer.opens(l.minPlan), progress: mine.get(String(l._id)) ?? null }));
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
      .find({ $or: [PUBLIC_LESSONS, ownLessons(userId)], _id: { $in: rows.map((r) => r.lesson) } }, LEARNER_FIELDS)
      .lean()
      .exec()) as unknown as LearnerLesson[];
    const viewer = await this.viewer(userId);
    const byId = new Map(lessons.filter((l) => l.visibility === "private" || viewer.opens(l.minPlan)).map((l) => [String(l._id), l]));
    return rows
      .filter((r) => byId.has(String(r.lesson)))
      .slice(0, 5)
      .map((r) => ({
        ...byId.get(String(r.lesson))!,
        progress: progressView(r as ProgressRow),
      }));
  }

  /** Every sentence of a visible lesson cut into clickable chunks. */
  async chunks(userId: string, id: string): Promise<{ chunks: SubtitleChunk[][] }> {
    const lesson = (await this.lessonFor(userId, id, { "segments.text": 1 })) as unknown as { segments: { text: string }[] };
    const chunks: SubtitleChunk[][] = [];
    // One at a time: the tokenizer is shared.
    for (const s of lesson.segments) chunks.push(chunkTokens(await this.reading.tokens(s.text)));
    return { chunks };
  }

  /**
   * Grammar of one sentence of a visible lesson: the library points in it (with
   * whether I have reviewed them) and the saved AI breakdown, if any. No AI call.
   */
  async grammar(userId: string, id: string, idx: number, withDrafts = false): Promise<SentenceGrammar> {
    const { sentence } = await this.sentenceAt(userId, id, idx);
    const library = (await this.grammarLibrary()).filter((g) => withDrafts || !g.draft);
    const matches = matchGrammar(await this.reading.tokens(sentence), library, withDrafts ? 10 : 6);
    const cards = matches.length
      ? ((await this.cards.find({ grammar: { $in: matches.map((m) => new Types.ObjectId(m.id)) } }, { grammar: 1 }).lean().exec()) as { _id: Types.ObjectId; grammar: Types.ObjectId }[])
      : [];
    const mine = cards.length
      ? ((await this.reviews.find({ user: new Types.ObjectId(userId), card: { $in: cards.map((c) => c._id) } }, { card: 1 }).lean().exec()) as { card: Types.ObjectId }[])
      : [];
    const reviewed = new Set(mine.map((r) => String(r.card)));
    const studied = new Set(cards.filter((c) => reviewed.has(String(c._id))).map((c) => String(c.grammar)));
    const cached = await this.aiCache.get(analysisKey(sentence));
    return {
      matches: matches.map((m) => ({ ...m, studied: studied.has(m.id) })),
      analysis: cached ? readAnalysis(cached.vi, sentence) : null,
    };
  }

  /**
   * AI breakdown of one lesson sentence. Only sentences of visible lessons can be
   * asked, and each is answered once for everyone (saved), which bounds the cost.
   */
  async analyse(userId: string, id: string, idx: number): Promise<{ analysis: SentenceAnalysis }> {
    const { sentence, context } = await this.sentenceAt(userId, id, idx);
    const key = analysisKey(sentence);
    let running = this.analysing.get(key);
    if (!running) {
      // Only a sentence nobody has asked about costs an AI call.
      if (!(await this.aiCache.get(key)) && !this.limiter.check(`shadowing-grammar:${userId}`, ANALYSIS_LIMIT).allowed) {
        throw new HttpException("Bạn phân tích nhiều câu quá nhanh, thử lại sau ít phút", HttpStatus.TOO_MANY_REQUESTS);
      }
      running = this.askAnalysis(key, sentence, context).finally(() => this.analysing.delete(key));
      this.analysing.set(key, running);
    }
    return { analysis: await running };
  }

  private async askAnalysis(key: string, sentence: string, context: string[]): Promise<SentenceAnalysis> {
    const saved = await this.aiCache.get(key);
    const known = saved ? readAnalysis(saved.vi, sentence) : null;
    if (known) return known;
    const res = await this.ai.completeAny(analysisPrompt(sentence, context), { temperature: 0.2, purpose: "grammar", words: [sentence.slice(0, 40)] }, (answer) => {
      const value = readAnalysis(answer, sentence);
      return { value, ok: !!value && value.blocks.length > 0 };
    });
    if (!res.value) throw new ServiceUnavailableException("Chưa có dịch vụ AI nào phân tích được, thử lại sau");
    // `ja` + `vi` are the cache's fields; `vi` holds the breakdown as JSON.
    await this.aiCache.set(key, { ja: sentence, vi: JSON.stringify(res.value), matches: true }, "", { term: sentence.slice(0, 40), kind: "grammar" as never });
    return res.value;
  }

  async evaluatePractice(userId: string, id: string, dto: EvaluatePracticeDto): Promise<ShadowingEvaluation> {
    const lesson = await this.get(userId, id);
    const segs = lesson.segments ?? [];
    if (dto.fromIdx > dto.toIdx || dto.toIdx >= segs.length || dto.toIdx - dto.fromIdx >= 5) {
      throw new BadRequestException("Phạm vi câu không hợp lệ");
    }
    const turn = segs.slice(dto.fromIdx, dto.toIdx + 1);
    const expectedText = turn.map((s) => s.text).join(" ");
    const reading = turn.map((s) => s.reading ?? "").filter(Boolean).join(" ") || undefined;
    const translation = turn.map((s) => s.translation ?? "").filter(Boolean).join(" ") || undefined;
    const cleanMime = dto.mimeType.split(";")[0]?.trim() || "audio/webm";
    const res = await this.ai.evaluateAudio(dto.audioBase64, cleanMime, evaluatePrompt(expectedText, reading, translation), readEvaluation);
    if (!res.value) throw new ServiceUnavailableException(res.error ?? "Chưa chấm điểm được, thử lại sau");
    return res.value;
  }

  /** The learner's plan; content admins open everything. */
  private async viewer(userId: string): Promise<{ opens: (minPlan?: string) => boolean }> {
    const user = isValidObjectId(userId)
      ? ((await this.users.findById(userId, { plan: 1, role: 1 }).lean().exec()) as unknown as { plan?: string; role?: string } | null)
      : null;
    const admin = (CONTENT_ADMIN as readonly string[]).includes(user?.role ?? "");
    return { opens: (minPlan) => admin || planAllows(user?.plan ?? "FREE", minPlan) };
  }

  /**
   * A lesson this learner may open: a published one their plan reaches, or
   * their own video. 404 when there is none, 403 when the plan is too low.
   */
  private async lessonFor(userId: string, id: string, fields: Record<string, 1>) {
    const lesson = isValidObjectId(id)
      ? await this.lessons.findOne({ $or: [PUBLIC_LESSONS, ownLessons(userId)], _id: id }, { ...fields, minPlan: 1, visibility: 1 }).lean().exec()
      : null;
    if (!lesson) throw new NotFoundException("Không tìm thấy bài shadowing");
    if (lesson.visibility !== "private" && lesson.minPlan && lesson.minPlan !== "FREE" && !(await this.viewer(userId)).opens(lesson.minPlan)) {
      throw new ForbiddenException(`Video này dành cho gói ${lesson.minPlan} trở lên`);
    }
    return lesson;
  }

  private async sentenceAt(userId: string, id: string, idx: number): Promise<{ sentence: string; context: string[] }> {
    const lesson = (await this.lessonFor(userId, id, { "segments.text": 1 })) as unknown as { segments: { text: string }[] };
    const sentence = lesson.segments[idx]?.text;
    if (!sentence) throw new NotFoundException("Không tìm thấy câu này");
    const context = [lesson.segments[idx - 1]?.text, lesson.segments[idx + 1]?.text].filter((t): t is string => !!t);
    return { sentence, context };
  }

  /** The grammar points (drafts marked), re-read at most every few minutes. */
  private async grammarLibrary(): Promise<GrammarEntry[]> {
    if (this.library && Date.now() - this.library.at < LIBRARY_TTL_MS) return this.library.entries;
    const docs = (await this.grammarPoints.find({ status: { $in: ["PUBLISHED", "DRAFT"] } }, { label: 1, meaning: 1, level: 1, status: 1 }).lean().exec()) as unknown as {
      _id: Types.ObjectId;
      label: string;
      meaning: string;
      level?: string;
      status?: string;
    }[];
    const entries = docs.map((d) => ({ id: String(d._id), label: d.label, meaning: d.meaning, level: d.level ?? "", ...(d.status === "DRAFT" ? { draft: true } : {}) }));
    this.library = { at: Date.now(), entries };
    return entries;
  }

  /** Dictionary entry for a clicked word (Mazii, javi); `entry: null` = not found. Answers are kept in memory. */
  async word(q: string): Promise<{ entry: MaziiWord | null }> {
    const key = q.trim();
    const cached = this.words.get(key);
    if (cached !== undefined) return { entry: cached };
    let entry: MaziiWord | null;
    try {
      entry = await fetchMaziiWord(key);
    } catch {
      throw new ServiceUnavailableException("Chưa tra được từ điển, thử lại sau");
    }
    if (this.words.size >= WORD_CACHE_SIZE) this.words.delete(this.words.keys().next().value as string);
    this.words.set(key, entry);
    return { entry };
  }

  async get(userId: string, id: string): Promise<LearnerLessonView> {
    const lesson = (await this.lessonFor(userId, id, { ...LEARNER_FIELDS, segments: 1 } as Record<string, 1>)) as unknown as LearnerLesson;
    const mine = await this.progressOf(userId, [lesson._id], true);
    return { ...lesson, progress: mine.get(String(lesson._id)) ?? null };
  }

  async saveProgress(userId: string, id: string, body: { lastPositionMs: number; lastSegmentIdx: number }) {
    const lesson = await this.lessonFor(userId, id, { segmentCount: 1, durationMs: 1 });
    if (!isValidObjectId(userId)) throw new NotFoundException("Không tìm thấy bài shadowing");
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
    const lesson = await this.lessonFor(userId, id, { segmentCount: 1 });
    if (!isValidObjectId(userId)) throw new NotFoundException("Không tìm thấy bài shadowing");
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
