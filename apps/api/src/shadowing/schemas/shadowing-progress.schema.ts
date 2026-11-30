import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";

/** One sentence the learner has practised (NP-704). `bestScore` comes with scoring (NP-706). */
@Schema({ _id: false })
export class PracticedSegment {
  @Prop({ type: Number, required: true })
  idx: number;

  /** Turns that included this sentence. */
  @Prop({ type: Number, default: 1 })
  attempts: number;

  @Prop({ type: Date, required: true })
  practicedAt: Date;
}
export const PracticedSegmentSchema = SchemaFactory.createForClass(PracticedSegment);

/**
 * Where a learner is in one lesson (`shadowing_progress`): one row per
 * `(user, lesson)`, last write wins. Listen mode (NP-703) keeps the position
 * for "Tiếp tục học" / "continue from 02:00?"; practice mode (NP-704) adds
 * the sentences practised (`segments`, `completedCount` = how many distinct).
 * Removed with the account (account-deletion.service.ts) and with the lesson.
 */
@Schema({ collection: "shadowing_progress", timestamps: true })
export class ShadowingProgress {
  @Prop({ type: Types.ObjectId, ref: "User", required: true })
  user: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: "ShadowingLesson", required: true })
  lesson: Types.ObjectId;

  @Prop({ type: Number, default: 0 })
  lastPositionMs: number;

  @Prop({ type: Number, default: 0 })
  lastSegmentIdx: number;

  @Prop({ type: [PracticedSegmentSchema], default: [] })
  segments: PracticedSegment[];

  @Prop({ type: Number, default: 0 })
  completedCount: number;

  declare updatedAt?: Date;
}
export type ShadowingProgressDocument = HydratedDocument<ShadowingProgress>;
export const ShadowingProgressSchema = SchemaFactory.createForClass(ShadowingProgress);
ShadowingProgressSchema.index({ user: 1, lesson: 1 }, { unique: true });
// "Tiếp tục học": this learner's most recent lessons.
ShadowingProgressSchema.index({ user: 1, updatedAt: -1 });
