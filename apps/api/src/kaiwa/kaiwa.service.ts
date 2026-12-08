import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import type { Model } from "mongoose";
import { KaiwaAiService } from "./kaiwa-ai.service.js";
import { KAIWA_SCENARIOS, type KaiwaScenarioConfig } from "./kaiwa-scenarios.config.js";
import { KaiwaMemory, type KaiwaMemoryDocument } from "./schemas/kaiwa-memory.schema.js";
import {
  KaiwaSession,
  type KaiwaSessionDocument,
  type KaiwaTurnDoc,
} from "./schemas/kaiwa-session.schema.js";

@Injectable()
export class KaiwaService {
  constructor(
    @InjectModel(KaiwaSession.name)
    private readonly sessionModel: Model<KaiwaSessionDocument>,
    @InjectModel(KaiwaMemory.name)
    private readonly memoryModel: Model<KaiwaMemoryDocument>,
    private readonly aiService: KaiwaAiService,
  ) {}

  listScenarios(): KaiwaScenarioConfig[] {
    return KAIWA_SCENARIOS;
  }

  async getQuotaStatus(userId: string) {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const sessions = await this.sessionModel
      .find({ userId, createdAt: { $gte: startOfMonth } })
      .select("durationSec")
      .lean();

    const totalSec = sessions.reduce((acc, s) => acc + (s.durationSec ?? 0), 0);
    const usedMinutes = Math.ceil(totalSec / 60);

    return {
      usedMinutes,
      limitMinutes: 30,
      resetDateLabel: "01/01/2027",
    };
  }

  async listSessions(userId: string) {
    const docs = await this.sessionModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return docs.map((doc) => {
      const scenario =
        KAIWA_SCENARIOS.find((s) => s.id === doc.scenarioId) ?? KAIWA_SCENARIOS[0];
      const turns = doc.turns ?? [];
      const createdAt = (doc as { createdAt?: Date }).createdAt;
      return {
        sessionId: String(doc._id),
        scenario,
        mode: doc.mode ?? "video",
        completedAt: createdAt
          ? new Date(createdAt).toLocaleDateString("vi-VN")
          : new Date().toLocaleDateString("vi-VN"),
        durationSec: doc.durationSec ?? 0,
        turnCount: turns.length,
        scores: doc.scores ?? this.aiService.scoreSession({ scenario, turns }),
        turns,
      };
    });
  }

  async createSession(
    userId: string,
    dto: { scenarioId: string; mode?: "video" | "chat" },
  ) {
    const scenario =
      KAIWA_SCENARIOS.find((s) => s.id === dto.scenarioId) ?? KAIWA_SCENARIOS[0];
    const openingTurn: KaiwaTurnDoc = {
      id: `t-open-${Date.now()}`,
      role: "ai",
      ja: scenario.openingTurn.ja,
      furigana: scenario.openingTurn.furigana,
      vi: scenario.openingTurn.vi,
      timestampSec: 3,
      durationSec: 5,
    };

    const doc = await this.sessionModel.create({
      userId,
      scenarioId: scenario.id,
      level: scenario.level,
      mode: dto.mode ?? "video",
      status: "active",
      turns: [openingTurn],
      durationSec: 5,
      estimatedCostUsd: 0,
      provider: "fallback",
    });

    return {
      id: String(doc._id),
      scenario,
      mode: doc.mode,
      status: doc.status,
      turns: doc.turns,
      durationSec: doc.durationSec,
      hintChips: scenario.hintChips,
    };
  }

  async getSession(userId: string, sessionId: string) {
    const doc = await this.sessionModel.findOne({ _id: sessionId, userId }).lean();
    if (!doc) throw new NotFoundException("Kaiwa session not found");
    const scenario =
      KAIWA_SCENARIOS.find((s) => s.id === doc.scenarioId) ?? KAIWA_SCENARIOS[0];
    return {
      id: String(doc._id),
      scenario,
      mode: doc.mode,
      status: doc.status,
      turns: doc.turns,
      durationSec: doc.durationSec,
      hintChips: scenario.hintChips,
    };
  }

  async sendTurn(userId: string, sessionId: string, textJa: string) {
    const doc = await this.sessionModel.findOne({ _id: sessionId, userId });
    if (!doc) throw new NotFoundException("Kaiwa session not found");

    const scenario =
      KAIWA_SCENARIOS.find((s) => s.id === doc.scenarioId) ?? KAIWA_SCENARIOS[0];
    const memories = await this.memoryModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const reply = await this.aiService.generateTurnReply({
      scenario,
      turns: doc.turns,
      userText: textJa,
      memories: memories.map((m) => m.fact),
    });

    const lastTs = doc.turns[doc.turns.length - 1]?.timestampSec ?? 0;
    const userTurn: KaiwaTurnDoc = {
      id: `u-${Date.now()}`,
      role: "user",
      ja: textJa,
      furigana: textJa,
      vi: "(Bạn vừa nói)",
      timestampSec: lastTs + 6,
      durationSec: 4,
      feedback: reply.feedback,
    };
    const aiTurn: KaiwaTurnDoc = {
      id: `a-${Date.now() + 1}`,
      ...reply.aiTurn,
      timestampSec: lastTs + 12,
      durationSec: 5,
    };

    doc.turns = [...doc.turns, userTurn, aiTurn];
    doc.durationSec += 12;
    doc.estimatedCostUsd += reply.estimatedCostUsd;
    doc.provider = reply.provider;
    await doc.save();

    return { userTurn, aiTurn, timedOut: reply.timedOut };
  }

  async completeSession(userId: string, sessionId: string) {
    const doc = await this.sessionModel.findOne({ _id: sessionId, userId });
    if (!doc) throw new NotFoundException("Kaiwa session not found");

    const scenario =
      KAIWA_SCENARIOS.find((s) => s.id === doc.scenarioId) ?? KAIWA_SCENARIOS[0];
    const scores = this.aiService.scoreSession({ scenario, turns: doc.turns });

    doc.status = "completed";
    doc.scores = scores;
    await doc.save();

    return this.getSummary(userId, sessionId);
  }

  async getSummary(userId: string, sessionId: string) {
    const doc = await this.sessionModel.findOne({ _id: sessionId, userId }).lean();
    if (!doc) throw new NotFoundException("Kaiwa session not found");

    const scenario =
      KAIWA_SCENARIOS.find((s) => s.id === doc.scenarioId) ?? KAIWA_SCENARIOS[0];
    const scores =
      doc.scores ?? this.aiService.scoreSession({ scenario, turns: doc.turns });

    return {
      sessionId: String(doc._id),
      scenario,
      mode: doc.mode,
      completedAt: new Date().toLocaleDateString("vi-VN"),
      durationSec: doc.durationSec,
      turnCount: doc.turns.length,
      scores,
      turns: doc.turns,
    };
  }

  async listMemories(userId: string) {
    return this.memoryModel.find({ userId }).sort({ createdAt: -1 }).lean();
  }

  async addMemory(
    userId: string,
    dto: { fact: string; category?: "habit" | "goal" | "interest" },
  ) {
    return this.memoryModel.create({
      userId,
      fact: dto.fact.trim(),
      category: dto.category ?? "habit",
    });
  }

  async removeMemory(userId: string, id: string) {
    await this.memoryModel.deleteOne({ _id: id, userId });
  }
}
