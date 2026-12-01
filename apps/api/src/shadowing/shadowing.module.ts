import { Module, type DynamicModule } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { buildAiModule } from "../ai/ai.module.js";
import { GrammarPoint, GrammarPointSchema } from "../content/schemas/grammar-point.schema.js";
import { Flashcard, FlashcardSchema } from "../flashcards/schemas/card.schema.js";
import { UserCardProgress, UserCardProgressSchema } from "../srs/schemas/progress.schema.js";
import { RateLimiterService } from "../common/rate-limiter.service.js";
import { QuotaService } from "../entitlements/quota.service.js";
import { FeatureConfig, FeatureConfigSchema } from "../entitlements/schemas/feature-config.schema.js";
import { QuotaReservation, QuotaReservationSchema, UsageRecord, UsageRecordSchema } from "../entitlements/schemas/quota-record.schema.js";
import { User, UserSchema } from "../users/schemas/user.schema.js";
import { ShadowingMineService } from "./shadowing-mine.service.js";
import { buildDatabaseModule } from "../database/database.module.js";
import { ExamAudioAsset, ExamAudioAssetSchema } from "../exams/schemas/audio-asset.schema.js";
import { ReadingModule } from "../flashcards/reading.module.js";
import { ShadowingLesson, ShadowingLessonSchema } from "./schemas/shadowing-lesson.schema.js";
import { ShadowingProgress, ShadowingProgressSchema } from "./schemas/shadowing-progress.schema.js";
import { ShadowingController } from "./shadowing.controller.js";
import { ShadowingService } from "./shadowing.service.js";
import { ShadowingPlaylist, ShadowingPlaylistSchema } from "./schemas/shadowing-playlist.schema.js";
import { ShadowingPlaylistController } from "./shadowing-playlist.controller.js";
import { ShadowingPlaylistService } from "./shadowing-playlist.service.js";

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
      buildAiModule(),
      MongooseModule.forFeature([
        { name: ShadowingLesson.name, schema: ShadowingLessonSchema },
        { name: ShadowingProgress.name, schema: ShadowingProgressSchema },
        { name: ExamAudioAsset.name, schema: ExamAudioAssetSchema },
        { name: GrammarPoint.name, schema: GrammarPointSchema },
        { name: Flashcard.name, schema: FlashcardSchema },
        { name: UserCardProgress.name, schema: UserCardProgressSchema },
        { name: User.name, schema: UserSchema },
        { name: ShadowingPlaylist.name, schema: ShadowingPlaylistSchema },
        // The quota service is provided here too: importing the entitlements module again would register its global guards twice.
        { name: FeatureConfig.name, schema: FeatureConfigSchema },
        { name: QuotaReservation.name, schema: QuotaReservationSchema },
        { name: UsageRecord.name, schema: UsageRecordSchema },
      ]),
    ],
    controllers: [ShadowingController, ShadowingPlaylistController],
    providers: [ShadowingService, ShadowingMineService, ShadowingPlaylistService, RateLimiterService, QuotaService],
  };
}

/** Empty placeholder returned when no `MONGODB_URL` is configured. */
@Module({})
export class ShadowingModule {}
