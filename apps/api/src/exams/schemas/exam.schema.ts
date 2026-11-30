import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema, Types } from "mongoose";
import { QUESTION_RIGHTS, type QuestionRights } from "../../flashcards/schemas/exercise-question.schema.js";

export const EXAM_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type ExamStatus = (typeof EXAM_STATUSES)[number];

/** `full` = every timed part of the level; `section` = only some; `practice` = a drill-book unit. */
export const EXAM_KINDS = ["full", "section", "practice"] as const;
export type ExamKind = (typeof EXAM_KINDS)[number];

/** Where an imported exam came from. `key` (level | set | sitting) names it: one exam per key. */
export interface ExamOrigin {
  key: string;
  setName: string;
  sitting: string;
  jobIds: string[];
}

/** A drill-book unit: which book, which 問題 form, which `第N回` (plan-exam-hub §3). */
export interface PracticeMeta {
  bookTitle: string;
  section: string;
  mondai: string;
  unitNo: number;
  unitTitle?: string;
  order: number;
}

const PRACTICE_META_SCHEMA = new MongooseSchema(
  {
    bookTitle: { type: String, required: true },
    section: { type: String, required: true },
    mondai: { type: String, required: true },
    unitNo: { type: Number, required: true },
    unitTitle: { type: String },
    order: { type: Number, required: true },
  },
  { _id: false },
);

/**
 * An exam built for one learner (mock mix / quick drill). Hidden from every
 * list; only `forUser` may sit it.
 */
export interface GeneratedExam {
  kind: "mix" | "quick";
  forUser: string;
  seed: number;
  level: string;
  /** `mix`: the parts built, joined with `,`. */
  partsKey?: string;
  /** `quick`: the 問題 form drilled. */
  mondai?: string;
}

const GENERATED_SCHEMA = new MongooseSchema(
  {
    kind: { type: String, enum: ["mix", "quick"], required: true },
    forUser: { type: String, required: true },
    seed: { type: Number, required: true },
    level: { type: String, required: true },
    partsKey: { type: String },
    mondai: { type: String },
  },
  { _id: false },
);

const ORIGIN_SCHEMA = new MongooseSchema(
  {
    key: { type: String, required: true },
    setName: { type: String, required: true },
    sitting: { type: String, required: true },
    jobIds: { type: [String], default: [] },
  },
  { _id: false },
);

/**
 * An exam: a named set of bank questions with a time limit and shuffle rules
 * (P4-EXAM-02). Admin-authored — questions come from the `exercise_questions`
 * bank (P4-EXAM-01), either learner-generated or standalone.
 *
 * `examType` is free-form (e.g. `JLPT N5 — Từ vựng`): the official-exam
 * rights question (Q-12, P4 half) stays open, so branding for real
 * JLPT / NAT titles is a decision, not a code path.
 *
 * The correct answer of every bank question NEVER lives on the exam —
 * grading happens on submit against the bank, and the sit payload strips
 * `answer`/`explain` (P4-SEC-01, T-P4-03).
 */
@Schema({ _id: true, timestamps: true, collection: "exams" })
export class Exam {
  @Prop({ type: String, trim: true, required: true })
  title: string;

  @Prop({ type: String, trim: true })
  description?: string;

  /** Free-form exam family label (e.g. "JLPT N5 — Từ vựng"). */
  @Prop({ type: String, trim: true, default: "" })
  examType?: string;

  /** Year the exam covers (e.g. 2025), when the family tracks years. */
  @Prop({ type: Number })
  year?: number;

  /** JLPT-style level tag (`N5`…`N1`); empty when the exam is not level-bound. */
  @Prop({ type: String, trim: true, default: "" })
  level?: string;

  /** Minutes to finish the exam; absent = untimed (P4-EXAM-02 "cấu hình được thời gian"). */
  @Prop({ type: Number, min: 1, max: 240 })
  timeLimitMin?: number;

  /** Question bank ids, in authoring order — the served order is the attempt's seed. */
  @Prop({ type: [Types.ObjectId], default: [] })
  questions: Types.ObjectId[];

  // ── JLPT sectional layout (NP-406). Optional — a flat exam leaves both absent. ──

  /**
   * Exam parts. Each part has its own time limit and question list; the
   * section deadlines accumulate from the start (v1: fixed accumulation, the
   * final deadline is the last section's). When present, `questions` is the
   * concatenation of all sections' questions (kept so old code keeps reading
   * a single flat list).
   */
  @Prop({
    type: [
      {
        key: { type: String, required: true },
        title: { type: String },
        timeLimitMin: { type: Number, min: 1, max: 240 },
        timeLocked: { type: Boolean },
        questions: { type: [Types.ObjectId], default: [] },
      },
    ],
  })
  sections?: { key: string; title?: string; timeLimitMin?: number; timeLocked?: boolean; questions: Types.ObjectId[] }[];

  // ── Imported exams (plan-exam-by-source). Absent on a hand-composed exam. ──

  @Prop({ type: String, enum: EXAM_KINDS })
  kind?: ExamKind;

  @Prop({ type: ORIGIN_SCHEMA })
  origin?: ExamOrigin;

  /** What the last rebuild found missing (for the admin). */
  @Prop({ type: [String] })
  warnings?: string[];

  /** The most restrictive rights among the exam's questions; `reference` is never served to learners. */
  @Prop({ type: String, enum: QUESTION_RIGHTS })
  rights?: QuestionRights;

  @Prop({ type: PRACTICE_META_SCHEMA })
  practiceMeta?: PracticeMeta;

  /** Present on an exam built for one learner (NP-412 / NP-413). */
  @Prop({ type: GENERATED_SCHEMA })
  generated?: GeneratedExam;

  /** Shuffling (P4-EXAM-05): questions and/or the option order per question. */
  @Prop({
    type: {
      questions: { type: Boolean, default: true },
      options: { type: Boolean, default: true },
    },
    default: () => ({ questions: true, options: true }),
  })
  shuffle: { questions: boolean; options: boolean };

  @Prop({ type: String, enum: EXAM_STATUSES, default: "DRAFT" })
  status: ExamStatus;

  /** Admin who created the exam. */
  @Prop({ type: String, required: true })
  createdBy: string;

  // Managed by `@Schema({ timestamps: true })` — type-only.
  createdAt: Date;
  updatedAt: Date;
}

export type ExamDocument = HydratedDocument<Exam>;

export const ExamSchema = SchemaFactory.createForClass(Exam);
// "What can I take now" + admin listing: published first, by level / family.
ExamSchema.index({ status: 1, level: 1, examType: 1 });
ExamSchema.index({ "origin.key": 1 }, { unique: true, sparse: true });
ExamSchema.index({ "generated.forUser": 1 }, { sparse: true });
