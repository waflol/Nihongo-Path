import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";

/** A numbered nuance group inside one level ("1. Nhập môn"); grammar points copy its `no`, `vi` and `ja`. */
@Schema({ collection: "grammar_groups", timestamps: true })
export class GrammarGroup {
  @Prop({ type: String, trim: true, required: true })
  level: string;

  @Prop({ type: Number, required: true, min: 1 })
  no: number;

  @Prop({ type: String, trim: true, required: true })
  vi: string;

  @Prop({ type: String, trim: true, default: "" })
  ja: string;
}

export type GrammarGroupDocument = HydratedDocument<GrammarGroup>;
export const GrammarGroupSchema = SchemaFactory.createForClass(GrammarGroup);
GrammarGroupSchema.index({ level: 1, no: 1 }, { unique: true });
