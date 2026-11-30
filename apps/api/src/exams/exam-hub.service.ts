import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { randomInt } from "node:crypto";
import { Model, Types } from "mongoose";
import type { AuthUser } from "../auth/auth.types.js";
import { CONTENT_ADMIN } from "../common/roles.js";
import {
  ExerciseQuestion,
  type ExerciseQuestionDocument,
} from "../flashcards/schemas/exercise-question.schema.js";
import { ExamsService, type ResultPayload, type SitPayload } from "./exams.service.js";
import { JLPT_STRUCTURE, MONDAI_NAME_JA, type JlptLevelStructure } from "./jlpt-structure.js";
import { mixExamByStructure, unitsOf, type MixCandidate } from "./mixer.js";
import { SECTION_KEYS, type MondaiType } from "./mondai.js";
import { ExamAttempt, type ExamAttemptDocument } from "./schemas/attempt.schema.js";
import { Exam, type ExamDocument, type GeneratedExam } from "./schemas/exam.schema.js";
import { ExamStimulus, type ExamStimulusDocument } from "./schemas/stimulus.schema.js";
import { mixSeed, seededOrder } from "./shuffle.js";

/** Questions a quick drill aims for; a passage is never cut to meet it. */
export const QUICK_SIZE = 10;
/** Sittings whose questions count as recently met. */
const RECENT_SITTINGS = 20;

export interface PracticeProgress {
  attemptId: string;
  status: "in_progress" | "submitted" | "timed_out";
  checked: number;
  total: number;
  /** Right answers; absent while in progress. */
  score?: number;
}

/**
 * The learner's JLPT practice area (plan-exam-hub): mock exams mixed from the
 * published papers of one level (NP-412) and drilling by 問題 form (NP-413).
 * Both build a hidden per-learner exam and hand it to `ExamsService.start`, so
 * the clock, drafts and grading are the ordinary engine's.
 */
@Injectable()
export class ExamHubService {
  constructor(
    @InjectModel(Exam.name) private readonly exams: Model<ExamDocument>,
    @InjectModel(ExamAttempt.name) private readonly attempts: Model<ExamAttemptDocument>,
    @InjectModel(ExerciseQuestion.name) private readonly bank: Model<ExerciseQuestionDocument>,
    @InjectModel(ExamStimulus.name) private readonly stimuli: Model<ExamStimulusDocument>,
    private readonly engine: ExamsService,
  ) {}

  /** Per part of the level: can a mock be mixed, and which 問題 are short. */
  async mixAvailability(caller: AuthUser, level: string, allowReference = false) {
    const structure = structureOf(level);
    const reference = mayUseReference(caller, allowReference);
    const pool = await this.pool(structure.level, { reference, practice: false });
    const trial = mixExamByStructure({ level: structure.level, pool, seed: 0, allowReference: reference });
    return {
      level: structure.level,
      parts: structure.parts.map((p) => {
        const short = new Map(trial.shortages.filter((s) => s.part === p.key).map((s) => [s.mondai, s.have]));
        return {
          key: p.key,
          titleJa: p.titleJa,
          titleVi: p.titleVi,
          timeMin: p.timeMin,
          questions: p.questions,
          ready: short.size === 0,
          shortages: p.mondai
            .filter((m) => short.has(m.mondai))
            .map((m) => ({ mondai: m.mondai, nameJa: m.nameJa, need: m.count, have: short.get(m.mondai)! })),
        };
      }),
    };
  }

  /** Build a mock of the level (or of some of its parts) and start it; an open one of the same shape resumes. */
  async startMix(
    caller: AuthUser,
    input: { level: string; partKeys?: string[]; allowReference?: boolean },
  ): Promise<SitPayload | ResultPayload> {
    const structure = structureOf(input.level);
    const level = structure.level;
    const wanted = new Set(input.partKeys ?? []);
    const unknown = [...wanted].filter((k) => !structure.parts.some((p) => p.key === k));
    if (unknown.length > 0) throw new BadRequestException(`Cấp ${level} không có phần: ${unknown.join(", ")}`);
    const partKeys = structure.parts.map((p) => p.key).filter((k) => wanted.size === 0 || wanted.has(k));
    const partsKey = partKeys.join(",");

    const open = await this.openSitting(caller, { "generated.kind": "mix", "generated.level": level, "generated.partsKey": partsKey });
    if (open) return this.engine.start(caller, open);

    const reference = mayUseReference(caller, input.allowReference);
    const seed = randomInt(0, 0x7fffffff);
    const mixed = mixExamByStructure({
      level,
      partKeys,
      pool: await this.pool(level, { reference, practice: false }),
      seed,
      seen: await this.recentlyMet(caller, "exam"),
      allowReference: reference,
    });
    if (mixed.shortages.length > 0) {
      const list = mixed.shortages
        .slice(0, 4)
        .map((s) => `${MONDAI_NAME_JA[s.mondai]} ${s.have}/${s.need}`)
        .join(", ");
      const more = mixed.shortages.length > 4 ? ` và ${mixed.shortages.length - 4} dạng khác` : "";
      throw new BadRequestException(`Chưa đủ câu cấp ${level} để trộn: ${list}${more}`);
    }
    const ids = (list: string[]) => list.map((id) => new Types.ObjectId(id));
    const sections = mixed.sections.map((s) => ({ ...s, questions: ids(s.questions) }));
    return this.startGenerated(caller, {
      title: `Thi thử xáo trộn ${level}`,
      kind: partKeys.length === structure.parts.length ? "full" : "section",
      level,
      rights: mixed.rights,
      sections,
      questions: sections.flatMap((s) => s.questions),
      timeLimitMin: sections.reduce((n, s) => n + s.timeLimitMin, 0),
      // The order is the mix's own; options move, except heard / pictured ones.
      shuffle: { questions: false, options: true },
      generated: { kind: "mix", forUser: caller.sub, seed, level, partsKey },
    });
  }

  /** 4 skills → the level's 問題 forms → drill-book units with my progress. */
  async practiceOverview(caller: AuthUser, level: string, allowReference = false) {
    const structure = structureOf(level);
    const reference = mayUseReference(caller, allowReference);
    const [pool, books] = await Promise.all([
      this.pool(structure.level, { reference, practice: true }),
      this.exams
        .find({ ...servable(structure.level, reference), kind: "practice" })
        .select("practiceMeta questions")
        .sort({ "practiceMeta.bookTitle": 1, "practiceMeta.order": 1 })
        .lean()
        .exec(),
    ]);
    const rows = books.length
      ? await this.attempts
          .find({ user: new Types.ObjectId(caller.sub), exam: { $in: books.map((b) => b._id) }, mode: "practice" })
          .sort({ startedAtMs: -1 })
          .select("exam status checked questionOrder score")
          .lean()
          .exec()
      : [];
    const progress = new Map<string, PracticeProgress>();
    for (const a of rows) {
      const key = String(a.exam);
      if (progress.has(key)) continue; // newest first
      progress.set(key, {
        attemptId: String(a._id),
        status: a.status,
        checked: a.checked?.length ?? 0,
        total: a.questionOrder.length,
        ...(a.status === "in_progress" ? {} : { score: a.score ?? 0 }),
      });
    }
    const forms = structure.parts.flatMap((p) => p.mondai);
    return {
      level: structure.level,
      sections: SECTION_KEYS.map((key) => ({
        key,
        mondai: forms
          .filter((m) => m.section === key)
          .map((m) => ({
            mondai: m.mondai,
            nameJa: m.nameJa,
            /** Questions a quick drill can draw on. */
            available: unitsOf(pool, structure.level, m.mondai, reference).reduce((n, u) => n + u.ids.length, 0),
            units: books
              .filter((b) => b.practiceMeta?.mondai === m.mondai)
              .map((b) => ({
                examId: String(b._id),
                bookTitle: b.practiceMeta!.bookTitle,
                unitNo: b.practiceMeta!.unitNo,
                unitTitle: b.practiceMeta!.unitTitle,
                questionCount: b.questions.length,
                progress: progress.get(String(b._id)),
              })),
          })),
      })),
    };
  }

  /** About ten questions of one 問題 form, unmet ones first; an open quick drill of the form resumes. */
  async startQuick(
    caller: AuthUser,
    input: { level: string; mondai: string; allowReference?: boolean },
  ): Promise<SitPayload | ResultPayload> {
    const structure = structureOf(input.level);
    const level = structure.level;
    const form = structure.parts.flatMap((p) => p.mondai).find((m) => m.mondai === input.mondai);
    if (!form) throw new BadRequestException(`Cấp ${level} không có dạng này`);
    const mondai: MondaiType = form.mondai;

    const open = await this.openSitting(caller, { "generated.kind": "quick", "generated.level": level, "generated.mondai": mondai });
    if (open) return this.engine.start(caller, open);

    const reference = mayUseReference(caller, input.allowReference);
    const pool = await this.pool(level, { reference, practice: true });
    const units = unitsOf(pool, level, mondai, reference);
    const seen = await this.recentlyMet(caller, "practice");
    const seed = randomInt(0, 0x7fffffff);
    const met = (ids: string[]) => ids.filter((id) => seen.has(id)).length;
    const ranked = seededOrder(mixSeed(seed, mondai), units.length)
      .map((i) => units[i])
      .sort((a, b) => met(a.ids) - met(b.ids));
    const picked: string[] = [];
    for (const u of ranked) {
      if (picked.length >= QUICK_SIZE) break;
      picked.push(...u.ids);
    }
    if (picked.length === 0) throw new BadRequestException(`Chưa có câu ${form.nameJa} cấp ${level} để luyện`);
    const chosen = new Set(picked);
    return this.startGenerated(caller, {
      title: `Luyện nhanh ${level} · ${form.nameJa}`,
      kind: "practice",
      level,
      rights: pool.some((q) => chosen.has(q.id) && q.rights === "reference") ? "reference" : "own",
      questions: picked.map((id) => new Types.ObjectId(id)),
      shuffle: { questions: false, options: true },
      generated: { kind: "quick", forUser: caller.sub, seed, level, mondai },
    });
  }

  private async startGenerated(
    caller: AuthUser,
    exam: Partial<Exam> & { generated: GeneratedExam },
  ): Promise<SitPayload | ResultPayload> {
    const doc = await this.exams.create({ ...exam, status: "DRAFT", createdBy: caller.sub });
    return this.engine.start(caller, String(doc._id));
  }

  /** The id of my generated exam of this shape that still has a sitting open. */
  private async openSitting(caller: AuthUser, shape: Record<string, string>): Promise<string | null> {
    const mine = await this.exams.find({ "generated.forUser": caller.sub, ...shape }).select("_id").lean().exec();
    if (mine.length === 0) return null;
    const open = await this.attempts
      .findOne({ user: new Types.ObjectId(caller.sub), exam: { $in: mine.map((e) => e._id) }, status: "in_progress" })
      .select("exam deadlineMs")
      .lean()
      .exec();
    // A lapsed one is graded when it is opened; it must not swallow a new start.
    if (!open || (open.deadlineMs && open.deadlineMs <= Date.now())) return null;
    return String(open.exam);
  }

  private async recentlyMet(caller: AuthUser, mode: "exam" | "practice"): Promise<Set<string>> {
    const rows = await this.attempts
      .find({ user: new Types.ObjectId(caller.sub), mode: mode === "practice" ? "practice" : { $ne: "practice" } })
      .sort({ startedAtMs: -1 })
      .limit(RECENT_SITTINGS)
      .select("questionOrder checked")
      .lean()
      .exec();
    // In practice only a checked question has really been met.
    return new Set(rows.flatMap((r) => (mode === "practice" ? (r.checked ?? []) : r.questionOrder)));
  }

  /** The questions of the level's published exams, as the mixer reads them. */
  private async pool(level: string, opts: { reference: boolean; practice: boolean }): Promise<MixCandidate[]> {
    const exams = await this.exams
      .find({ ...servable(level, opts.reference), ...(opts.practice ? {} : { kind: { $ne: "practice" } }) })
      .select("level questions")
      .lean()
      .exec();
    const examLevel = new Map<string, string>();
    for (const e of exams) for (const id of e.questions) examLevel.set(String(id), e.level ?? "");
    if (examLevel.size === 0) return [];
    const rows = await this.bank
      .find({ _id: { $in: [...examLevel.keys()].map((id) => new Types.ObjectId(id)) }, level })
      .select("mondai level rights prompt options answer stimulus groupOrder audio")
      .lean()
      .exec();
    const passageIds = [...new Set(rows.flatMap((r) => (r.stimulus ? [String(r.stimulus)] : [])))];
    const passages = passageIds.length
      ? await this.stimuli
          .find({ _id: { $in: passageIds.map((id) => new Types.ObjectId(id)) } })
          .select("level rights body audio")
          .lean()
          .exec()
      : [];
    const byId = new Map(passages.map((s) => [String(s._id), s]));
    return rows.map((r) => {
      const stimulusId = r.stimulus ? String(r.stimulus) : undefined;
      const passage = stimulusId ? byId.get(stimulusId) : undefined;
      return {
        id: String(r._id),
        mondai: r.mondai,
        level: r.level,
        examLevel: examLevel.get(String(r._id)),
        rights: r.rights,
        prompt: r.prompt,
        options: r.options,
        answer: r.answer,
        stimulusId,
        stimulus: passage ? { level: passage.level, rights: passage.rights, body: passage.body } : undefined,
        groupOrder: r.groupOrder,
        hasAudio: !!(r.audio?.assetId || passage?.audio?.assetId),
      };
    });
  }
}

/** Published exams of a level that were not built for one learner. */
const servable = (level: string, reference: boolean): Record<string, unknown> => ({
  status: "PUBLISHED",
  level,
  "generated.forUser": { $exists: false },
  ...(reference ? {} : { rights: { $ne: "reference" } }),
});

/** `reference` material is previewed by content admins only (Q-12). */
const mayUseReference = (caller: AuthUser, asked: boolean | undefined): boolean =>
  asked === true && (CONTENT_ADMIN as readonly string[]).includes(caller.role);

function structureOf(level: string): JlptLevelStructure {
  const found = JLPT_STRUCTURE.find((s) => s.level === level?.trim().toUpperCase());
  if (!found) throw new BadRequestException("Cấp độ không hợp lệ (N5–N1)");
  return found;
}
