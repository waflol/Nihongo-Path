import { Module, type DynamicModule } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { buildDatabaseModule } from "../database/database.module.js";
import { ExamAudioAsset, ExamAudioAssetSchema } from "../exams/schemas/audio-asset.schema.js";
import { ReadingModule } from "../flashcards/reading.module.js";
import { ShadowingLesson, ShadowingLessonSchema } from "./schemas/shadowing-lesson.schema.js";
import { ShadowingProgress, ShadowingProgressSchema } from "./schemas/shadowing-progress.schema.js";
import { ShadowingController } from "./shadowing.controller.js";
import { ShadowingService } from "./shadowing.service.js";

/**
 * Shadowing (P7, NP-703, docs/plans/plan-shadowing.md). Audio lessons reuse
 * the exam listening-clip store (`exam_audio_assets`, upload + Range
 * streaming already exist), so this module only reads that collection.
 * Graceful-degrade like its siblings: no `MONGODB_URL` → empty module.
 */
export function buildShadowingModule(): DynamicModule {
  if (!process.env.MONGODB_URL?.trim()) {
    return { module: ShadowingModule };
  }

  return {
    module: ShadowingModule,
    imports: [
      buildDatabaseModule(),
      ReadingModule,
      MongooseModule.forFeature([
        { name: ShadowingLesson.name, schema: ShadowingLessonSchema },
        { name: ShadowingProgress.name, schema: ShadowingProgressSchema },
        { name: ExamAudioAsset.name, schema: ExamAudioAssetSchema },
      ]),
    ],
    controllers: [ShadowingController],
    providers: [ShadowingService],
  };
}

/** Empty placeholder returned when no `MONGODB_URL` is configured. */
@Module({})
export class ShadowingModule {}
