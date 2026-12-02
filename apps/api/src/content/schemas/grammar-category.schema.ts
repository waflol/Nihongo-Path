import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";

export const GRAMMAR_CATEGORY_KINDS = ["theme", "context"] as const;
export type GrammarCategoryKind = (typeof GRAMMAR_CATEGORY_KINDS)[number];

/** An admin-managed grammar theme or context; `slug` is what grammar points store in `themeIds` / `contextIds`. */
@Schema({ collection: "grammar_categories", timestamps: true })
export class GrammarCategory {
  @Prop({ type: String, enum: GRAMMAR_CATEGORY_KINDS, required: true })
  kind: GrammarCategoryKind;

  @Prop({ type: String, trim: true, required: true })
  slug: string;

  @Prop({ type: String, trim: true, default: "" })
  ja: string;

  @Prop({ type: String, trim: true, required: true })
  vi: string;

  @Prop({ type: Number, default: 0 })
  order: number;
}

export type GrammarCategoryDocument = HydratedDocument<GrammarCategory>;
export const GrammarCategorySchema = SchemaFactory.createForClass(GrammarCategory);
GrammarCategorySchema.index({ kind: 1, slug: 1 }, { unique: true });
