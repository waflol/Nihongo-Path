import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";

/**
 * A learner's own "giáo trình": a named group of their personal decks.
 * The link lives on the deck (`FlashcardDeck.course`), so a deck is in at most
 * one course. Not the admin `Textbook` content model.
 */
@Schema({ _id: true, timestamps: true })
export class FlashcardCourse {
  @Prop({ type: String, trim: true, required: true })
  title: string;

  @Prop({ type: String, trim: true })
  summary?: string;

  @Prop({ type: Types.ObjectId, ref: "User", required: true })
  user: Types.ObjectId;

  createdAt: Date;
  updatedAt: Date;
}

export type FlashcardCourseDocument = HydratedDocument<FlashcardCourse>;

export const FlashcardCourseSchema = SchemaFactory.createForClass(FlashcardCourse);
FlashcardCourseSchema.index({ user: 1 });
