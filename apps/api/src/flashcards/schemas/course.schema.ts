import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";

/**
 * A "giáo trình": a named, levelled list of decks. Personal (`user` set) or
 * shared (`user: null`, admin-authored, read by everyone). The course lists its
 * decks, so one shared deck can sit in many courses. Not the admin `Textbook`
 * content model.
 */
@Schema({ _id: true, timestamps: true })
export class FlashcardCourse {
  @Prop({ type: String, trim: true, required: true })
  title: string;

  @Prop({ type: String, trim: true })
  summary?: string;

  @Prop({ type: String, trim: true, default: "" })
  level?: string;

  /** A course holds one kind of deck; grammar courses are shared only. */
  @Prop({ type: String, enum: ["vocab", "grammar"], default: "vocab" })
  pillar: "vocab" | "grammar";

  /** Shared courses only: a draft is hidden from learners. Courses saved before this field count as published. */
  @Prop({ type: String, enum: ["DRAFT", "PUBLISHED"], default: "PUBLISHED" })
  status: "DRAFT" | "PUBLISHED";

  @Prop({ type: Types.ObjectId, ref: "User", default: null })
  user?: Types.ObjectId | null;

  @Prop({ type: [{ type: Types.ObjectId, ref: "FlashcardDeck" }], default: [] })
  decks: Types.ObjectId[];

  createdAt: Date;
  updatedAt: Date;
}

export type FlashcardCourseDocument = HydratedDocument<FlashcardCourse>;

export const FlashcardCourseSchema = SchemaFactory.createForClass(FlashcardCourse);
FlashcardCourseSchema.index({ user: 1 });
