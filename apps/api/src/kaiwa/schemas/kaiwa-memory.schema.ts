import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import type { HydratedDocument } from "mongoose";

@Schema({ collection: "kaiwa_memories", timestamps: true })
export class KaiwaMemory {
  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true })
  fact!: string;

  @Prop({ required: true, enum: ["habit", "goal", "interest"], default: "habit" })
  category!: "habit" | "goal" | "interest";
}

export type KaiwaMemoryDocument = HydratedDocument<KaiwaMemory>;
export const KaiwaMemorySchema = SchemaFactory.createForClass(KaiwaMemory);
KaiwaMemorySchema.index({ userId: 1, createdAt: -1 });
