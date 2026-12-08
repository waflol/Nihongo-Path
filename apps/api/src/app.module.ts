import { buildRedisModule } from "./redis/redis.module.js";
import "./bootstrap/env.js";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { validateEnv } from "./config/env.validation.js";
import { buildDatabaseModule } from "./database/database.module.js";
import { HealthModule } from "./health/health.module.js";
import { buildAuthModule } from "./auth/auth.module.js";
import { buildUsersModule } from "./users/users.module.js";
import { buildContentModule } from "./content/content.module.js";
import { buildFlashcardsModule } from "./flashcards/flashcards.module.js";
import { buildSrsModule } from "./srs/srs.module.js";
import { buildImportModule } from "./import/import.module.js";
import { buildExamsModule } from "./exams/exams.module.js";
import { buildLogsModule } from "./logs/logs.module.js";
import { buildFeedbackModule } from "./feedback/feedback.module.js";
import { buildEntitlementsModule } from "./entitlements/entitlements.module.js";
import { buildSystemModule } from "./system/system.module.js";
import { buildEvalModule } from "./eval/eval.module.js";
import { buildNotificationsModule } from "./notifications/notifications.module.js";
import { buildShadowingModule } from "./shadowing/shadowing.module.js";
import { buildKaiwaModule } from "./kaiwa/kaiwa.module.js";

/**
 * NOTE: the very first import (`./bootstrap/env.js`) loads `.env` /
 * `.env.local` into `process.env` before anything else in this module
 * evaluates. That matters because `buildDatabaseModule()`,
 * `buildAuthModule()`, `buildUsersModule()` and `buildContentModule()` below
 * each read `process.env.MONGODB_URL` at module-evaluation time (ESM evaluates
 * statically-imported modules before the importing module's body).
 */
@Module({
  imports: [
    // `.env` is already loaded by `./bootstrap/env.js` above, so the
    // ConfigModule only needs to VALIDATE `process.env` (fail fast on a
    // missing/malformed value) — it does not re-read env files.
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: true,
      validate: validateEnv,
    }),
    buildDatabaseModule(),
    buildRedisModule(),
    HealthModule,
    // Phase P2 (Identity & Content). Each builder degrades to an empty
    // module when `MONGODB_URL` is unset, so the app still boots without a
    // database; the sign-in / content / profile routes are simply absent.
    // `buildAuthModule()` registers the global `AuthGuard` + `RolesGuard`
    // (architecture §4.3) and the identity models, shared by the others.
    buildAuthModule(),
    buildUsersModule(),
    buildContentModule(),
    // Phase P3 (Flashcards & SRS). Each builder degrades to an empty module
    // when `MONGODB_URL` is unset, matching the P1/P2 contract: the routes
    // are simply absent without a database, with no DI error.
    buildFlashcardsModule(),
    buildSrsModule(),
    buildImportModule(),
    // Phase P4 (Exercises & Exams): the exam engine over the P3 question
    // bank (exams / exam_attempts) — same graceful-degrade contract.
    buildExamsModule(),
    // Admin request-log viewer (GET /admin/logs).
    buildLogsModule(),
    // General learner feedback + admin inbox (P5-FEEDBACK-01/02, NP-025).
    buildFeedbackModule(),
    // Entitlements + quotas (P5-QUOTA-01/03, P5-ADMIN-04): data-driven feature
    // limits, reservation ledger, the global opt-in guards + interceptor.
    buildEntitlementsModule(),
    // Admin server monitor (GET /admin/system/stats).
    buildSystemModule(),
    buildEvalModule(),
    // Web Push review reminders (docs/plans/plan-pwa.md, P2): needs VAPID keys.
    buildNotificationsModule(),
    // Shadowing lessons + listen mode (P7, NP-703, docs/plans/plan-shadowing.md).
    buildShadowingModule(),
    // AI Kaiwa (P8, NP-802/803, docs/plans/plan-kaiwa-ui.md).
    buildKaiwaModule(),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
