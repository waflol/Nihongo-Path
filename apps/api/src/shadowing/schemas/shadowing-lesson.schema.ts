import { PLANS } from "../../entitlements/schemas/feature-config.schema.js";
import { SHADOWING_TOPICS, VISIBILITIES } from "../catalog.js";
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";

export const SHADOWING_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;
export const SOURCE_KINDS = ["tts", "audio", "youtube"] as const;
/** `reference` = kept for the team only, never published (like Q-12 for exams). */
export const SOURCE_RIGHTS = ["own", "licensed", "embed", "reference"] as const;
export const LESSON_STATUSES = ["draft", "published"] as const;

/** One sentence of a lesson. `tts` lessons carry no times (each sentence is read on its own). */
@Schema({ _id: false })
export class ShadowingSegment {
  @Prop({ type: Number, required: true })
  idx: number;

  @Prop({ type: Number })
  startMs?: number;

  @Prop({ type: Number })
  endMs?: number;

  @Prop({ type: String, required: true })
  text: string;

  /** Hiragana of the whole sentence (suggested by kuromoji, editable). */
  @Prop({ type: String })
  reading?: string;

  @Prop({ type: String })
  translation?: string;
}
export const ShadowingSegmentSchema = SchemaFactory.createForClass(ShadowingSegment);

/** Where the sound comes from, and on what terms (spec §8, plan-shadowing §3). */
@Schema({ _id: false })
export class ShadowingSource {
  @Prop({ type: String, enum: SOURCE_KINDS, required: true })
  kind: (typeof SOURCE_KINDS)[number];

  /** `audio`: an `exam_audio_assets` id (same sha256 disk store, P6 swaps storage later). */
  @Prop({ type: String })
  assetId?: string;

  /** `youtube` (NP-708, Q-S1): the embed id only — nothing is downloaded. */
  @Prop({ type: String })
  youtubeId?: string;

  @Prop({ type: String, enum: SOURCE_RIGHTS, required: true })
  rights: (typeof SOURCE_RIGHTS)[number];

  @Prop({ type: String, default: "" })
  attribution: string;

  /** When an admin last confirmed the rights / attribution. */
  @Prop({ type: Date })
  checkedAt?: Date;
}
export const ShadowingSourceSchema = SchemaFactory.createForClass(ShadowingSource);

/**
 * A shadowing lesson (`shadowing_lessons`, NP-703): a sound source plus its
 * sentences with timestamps. Segments are embedded (≤ 400 per lesson) — a
 * lesson is always read and written whole. Learners only ever see
 * `published` lessons whose rights are not `reference`.
 */
@Schema({ collection: "shadowing_lessons", timestamps: true })
export class ShadowingLesson {
  @Prop({ type: String, required: true, maxlength: 200 })
  title: string;

  @Prop({ type: String, default: "" })
  description: string;

  @Prop({ type: String, enum: SHADOWING_LEVELS, required: true })
  level: (typeof SHADOWING_LEVELS)[number];

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ type: String, enum: SHADOWING_TOPICS, default: "other" })
  topic: (typeof SHADOWING_TOPICS)[number];

  /** Lowest plan that may open a public lesson. */
  @Prop({ type: String, enum: PLANS, default: "FREE" })
  minPlan: (typeof PLANS)[number];

  /** `private` = a learner's own video, seen by its `owner` only. */
  @Prop({ type: String, enum: VISIBILITIES, default: "public" })
  visibility: (typeof VISIBILITIES)[number];

  @Prop({ type: Types.ObjectId, ref: "User" })
  owner?: Types.ObjectId;

  /** The AI transcript job of a learner's video. */
  @Prop({ type: Object })
  ai?: { state: "processing" | "ready" | "failed"; error?: string; reservationId?: string; startedAt?: Date; done?: number; total?: number };

  @Prop({ type: ShadowingSourceSchema, required: true })
  source: ShadowingSource;

  /** End of the last timed sentence; 0 for `tts` (read sentence by sentence). */
  @Prop({ type: Number })
  durationMs?: number;

  @Prop({ type: [ShadowingSegmentSchema], default: [] })
  segments: ShadowingSegment[];

  /** Kept beside `segments` so lists never load the sentences. */
  @Prop({ type: Number, default: 0 })
  segmentCount: number;

  @Prop({ type: String, enum: LESSON_STATUSES, default: "draft" })
  status: (typeof LESSON_STATUSES)[number];

  @Prop({ type: Date })
  publishedAt?: Date;

  @Prop({ type: String, required: true })
  createdBy: string;

  @Prop({ type: String })
  updatedBy?: string;

  @Prop({ type: Number, default: 1 })
  schemaVersion: number;

  declare createdAt?: Date;
  declare updatedAt?: Date;
}
export type ShadowingLessonDocument = HydratedDocument<ShadowingLesson>;
export const ShadowingLessonSchema = SchemaFactory.createForClass(ShadowingLesson);
// Learner catalogue: published lessons of a level, newest first.
ShadowingLessonSchema.index({ status: 1, level: 1, publishedAt: -1 });
ShadowingLessonSchema.index({ visibility: 1, owner: 1 });
