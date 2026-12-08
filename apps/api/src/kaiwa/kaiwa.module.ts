import { Module, type DynamicModule } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { buildAiModule } from "../ai/ai.module.js";
import { buildDatabaseModule } from "../database/database.module.js";
import { KaiwaAiService } from "./kaiwa-ai.service.js";
import { KaiwaController } from "./kaiwa.controller.js";
import { KaiwaService } from "./kaiwa.service.js";
import { KaiwaMemory, KaiwaMemorySchema } from "./schemas/kaiwa-memory.schema.js";
import { KaiwaSession, KaiwaSessionSchema } from "./schemas/kaiwa-session.schema.js";

export function buildKaiwaModule(): DynamicModule {
  if (!process.env.MONGODB_URL?.trim()) {
    return { module: KaiwaModule };
  }

  return {
    module: KaiwaModule,
    imports: [
      buildDatabaseModule(),
      buildAiModule(),
      MongooseModule.forFeature([
        { name: KaiwaSession.name, schema: KaiwaSessionSchema },
        { name: KaiwaMemory.name, schema: KaiwaMemorySchema },
      ]),
    ],
    controllers: [KaiwaController],
    providers: [KaiwaAiService, KaiwaService],
    exports: [KaiwaService],
  };
}

@Module({})
export class KaiwaModule {}
