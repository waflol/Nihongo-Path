import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import type { HydratedDocument } from "mongoose";

export interface KaiwaSrsSuggestionDoc {
  id: string;
  kind: "vocab" | "grammar";
  label: string;
  reading?: string;
  meaning: string;
  grammarId?: string;
}

export interface KaiwaTurnFeedbackDoc {
  original: string;
  natural: string;
  explanation: string;
  errorType: "Ngữ pháp" | "Từ vựng" | "Tự nhiên hơn";
  suggestions: KaiwaSrsSuggestionDoc[];
}

export interface KaiwaTurnDoc {
  id: string;
  role: "ai" | "user";
  ja: string;
  furigana?: string;
  vi: string;
  timestampSec: number;
  durationSec: number;
  feedback?: KaiwaTurnFeedbackDoc;
}

export interface KaiwaScoreBreakdownDoc {
  overall: number;
  maxScore: number;
  jlptTarget: string;
  verdict: string;
  criteria: Array<{
    key: "fluency" | "lexical" | "grammar" | "pronunciation";
    labelVi: string;
    labelEn: string;
    score: number;
  }>;
}

@Schema({ collection: "kaiwa_sessions", timestamps: true })
export class KaiwaSession {
  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true })
  scenarioId!: string;

  @Prop({ required: true })
  level!: string;

  @Prop({ required: true, enum: ["video", "chat"], default: "video" })
  mode!: "video" | "chat";

  @Prop({ required: true, enum: ["active", "completed"], default: "active" })
  status!: "active" | "completed";

  @Prop({ type: Array, default: [] })
  turns!: KaiwaTurnDoc[];

  @Prop({ type: Object, required: false })
  scores?: KaiwaScoreBreakdownDoc;

  @Prop({ default: 0 })
  durationSec!: number;

  @Prop({ default: 0 })
  estimatedCostUsd!: number;

  @Prop({ default: "fallback" })
  provider!: string;
}

export type KaiwaSessionDocument = HydratedDocument<KaiwaSession>;
export const KaiwaSessionSchema = SchemaFactory.createForClass(KaiwaSession);
KaiwaSessionSchema.index({ userId: 1, createdAt: -1 });
