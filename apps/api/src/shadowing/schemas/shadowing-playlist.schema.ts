import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";
import { VISIBILITIES } from "../catalog.js";

/**
 * An ordered list of lessons (`shadowing_playlists`). `private` = a learner's
 * own, seen by its `owner` only; `public` = made by a content admin, for all.
 * It only holds ids: who may open a lesson is still decided by the lesson.
 */
@Schema({ collection: "shadowing_playlists", timestamps: true })
export class ShadowingPlaylist {
  @Prop({ type: String, required: true, maxlength: 100 })
  title: string;

  @Prop({ type: String, default: "", maxlength: 500 })
  description: string;

  @Prop({ type: String, enum: VISIBILITIES, default: "private" })
  visibility: (typeof VISIBILITIES)[number];

  /** Who created it. */
  @Prop({ type: Types.ObjectId, ref: "User", required: true })
  owner: Types.ObjectId;

  @Prop({ type: [{ type: Types.ObjectId, ref: "ShadowingLesson" }], default: [] })
  lessons: Types.ObjectId[];

  declare createdAt?: Date;
  declare updatedAt?: Date;
}
export type ShadowingPlaylistDocument = HydratedDocument<ShadowingPlaylist>;
export const ShadowingPlaylistSchema = SchemaFactory.createForClass(ShadowingPlaylist);
ShadowingPlaylistSchema.index({ owner: 1, visibility: 1 });
ShadowingPlaylistSchema.index({ visibility: 1, updatedAt: -1 });
