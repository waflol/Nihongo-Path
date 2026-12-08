import { Injectable, Optional } from "@nestjs/common";
import { AiExampleService } from "../ai/ai-example.service.js";
import type { KaiwaScenarioConfig } from "./kaiwa-scenarios.config.js";
import type {
  KaiwaScoreBreakdownDoc,
  KaiwaTurnDoc,
  KaiwaTurnFeedbackDoc,
} from "./schemas/kaiwa-session.schema.js";

export interface TurnReplyInput {
  scenario: KaiwaScenarioConfig;
  turns: KaiwaTurnDoc[];
  userText: string;
  memories?: string[];
  timeoutMs?: number;
  /** Optional custom provider hook (for real LLM integration & timeout testing). */
  providerCall?: () => Promise<{
    ja: string;
    furigana?: string;
    vi: string;
    feedback?: KaiwaTurnFeedbackDoc;
    estimatedCostUsd?: number;
    provider?: string;
  }>;
}

export interface TurnReplyResult {
  aiTurn: Omit<KaiwaTurnDoc, "id" | "timestampSec" | "durationSec">;
  feedback: KaiwaTurnFeedbackDoc;
  estimatedCostUsd: number;
  provider: string;
  timedOut: boolean;
}

const DEFAULT_TIMEOUT_MS = 15_000;

@Injectable()
export class KaiwaAiService {
  constructor(
    @Optional() private readonly aiExample?: AiExampleService,
  ) {}

  async generateTurnReply(input: TurnReplyInput): Promise<TurnReplyResult> {
    const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const fallback = this.buildFallbackReply(input.scenario, input.turns, input.userText);

    const callFn = input.providerCall ?? (this.aiExample ? () => this.callAiPool(input) : undefined);
    if (!callFn) {
      return fallback;
    }

    try {
      const result = await Promise.race([
        callFn(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("KAIWA_PROVIDER_TIMEOUT")), timeoutMs),
        ),
      ]);

      return {
        aiTurn: {
          role: "ai",
          ja: result.ja,
          furigana: result.furigana ?? result.ja,
          vi: result.vi,
        },
        feedback: result.feedback ?? fallback.feedback,
        estimatedCostUsd: result.estimatedCostUsd ?? 0.0012,
        provider: result.provider ?? "gemini-live",
        timedOut: false,
      };
    } catch (err) {
      const isTimeout = err instanceof Error && err.message === "KAIWA_PROVIDER_TIMEOUT";
      return {
        ...fallback,
        timedOut: isTimeout,
        provider: isTimeout ? "fallback-timeout" : "fallback-error",
      };
    }
  }

  scoreSession(input: {
    scenario: KaiwaScenarioConfig;
    turns: KaiwaTurnDoc[];
  }): KaiwaScoreBreakdownDoc {
    const userTurns = input.turns.filter((t) => t.role === "user");
    const turnBonus = Math.min(1.0, userTurns.length * 0.2);
    const fluency = Number(Math.min(9, 7.0 + turnBonus).toFixed(1));
    const lexical = Number(Math.min(9, 6.8 + turnBonus).toFixed(1));
    const grammar = Number(Math.min(9, 7.0 + turnBonus).toFixed(1));
    const pronunciation = Number(Math.min(9, 7.4 + turnBonus).toFixed(1));
    const overall = Number(((fluency + lexical + grammar + pronunciation) / 4).toFixed(1));

    return {
      overall,
      maxScore: 9,
      jlptTarget: input.scenario.level,
      verdict: overall >= 7.5 ? `Đạt chuẩn ${input.scenario.level}+` : `Phù hợp ${input.scenario.level}`,
      criteria: [
        { key: "fluency", labelVi: "Độ trôi chảy & mạch lạc", labelEn: "Fluency", score: fluency },
        { key: "lexical", labelVi: "Từ vựng", labelEn: "Lexical Resource", score: lexical },
        { key: "grammar", labelVi: "Ngữ pháp & độ chính xác", labelEn: "Grammar", score: grammar },
        { key: "pronunciation", labelVi: "Phát âm & ngữ điệu", labelEn: "Pronunciation", score: pronunciation },
      ],
    };
  }

  private async callAiPool(input: TurnReplyInput): Promise<{
    ja: string;
    furigana?: string;
    vi: string;
    feedback?: KaiwaTurnFeedbackDoc;
    estimatedCostUsd?: number;
    provider?: string;
  }> {
    const recent = input.turns
      .slice(-6)
      .map((t) => `${t.role === "ai" ? "Sensei" : "Learner"}: ${t.ja}`)
      .join("\n");
    const memoryBlock =
      input.memories && input.memories.length > 0
        ? `\nUser habits/memories:\n- ${input.memories.join("\n- ")}`
        : "";

    const prompt = [
      `You are ${input.scenario.senseiName} (${input.scenario.senseiRole}) in a natural Japanese conversation (${input.scenario.level}, ${input.scenario.titleVi}).`,
      memoryBlock,
      recent ? `\nRecent turns:\n${recent}` : "",
      `\nLearner just said: "${input.userText}"`,
      `\nReply naturally in Japanese like a real human, and give gentle Vietnamese feedback. Return ONLY valid JSON:`,
      `{"ja":"...","furigana":"...","vi":"...","feedback":{"natural":"...","explanation":"...","errorType":"Tự nhiên hơn"}}`,
    ]
      .filter(Boolean)
      .join("\n");

    const res = await this.aiExample!.completeAny<{
      ja: string;
      furigana?: string;
      vi: string;
      feedback?: {
        natural?: string;
        explanation?: string;
        errorType?: "Ngữ pháp" | "Từ vựng" | "Tự nhiên hơn";
      };
    }>(
      prompt,
      { temperature: 0.7, purpose: "kaiwa" as never },
      (raw) => {
        try {
          const cleaned = raw
            .replace(/^```json\s*/i, "")
            .replace(/^```\s*/i, "")
            .replace(/```\s*$/i, "")
            .trim();
          const parsed = JSON.parse(cleaned) as {
            ja?: string;
            furigana?: string;
            vi?: string;
            feedback?: {
              natural?: string;
              explanation?: string;
              errorType?: "Ngữ pháp" | "Từ vựng" | "Tự nhiên hơn";
            };
          };
          if (!parsed.ja || !parsed.vi) {
            return { value: { ja: "", vi: "" }, ok: false };
          }
          return {
            value: {
              ja: parsed.ja,
              furigana: parsed.furigana ?? parsed.ja,
              vi: parsed.vi,
              feedback: parsed.feedback,
            },
            ok: true,
          };
        } catch {
          return { value: { ja: "", vi: "" }, ok: false };
        }
      },
    );

    if (!res.answered || !res.value?.ja) {
      throw new Error(res.error ?? "KAIWA_AI_NO_ANSWER");
    }

    return {
      ja: res.value.ja,
      furigana: res.value.furigana,
      vi: res.value.vi,
      provider: "ai-pool",
      estimatedCostUsd: 0.001,
      feedback: res.value.feedback?.natural
        ? {
            original: input.userText,
            natural: res.value.feedback.natural,
            explanation:
              res.value.feedback.explanation ??
              "Cách diễn đạt tự nhiên hơn trong ngữ cảnh này.",
            errorType: res.value.feedback.errorType ?? "Tự nhiên hơn",
            suggestions: [],
          }
        : undefined,
    };
  }

  private buildFallbackReply(
    scenario: KaiwaScenarioConfig,
    turns: KaiwaTurnDoc[],
    userText: string,
  ): TurnReplyResult {
    const hasKudasaiDesu = userText.includes("くださいです");
    const natural = hasKudasaiDesu
      ? userText.replace("くださいです", "お願いします")
      : userText;

    const feedback: KaiwaTurnFeedbackDoc = hasKudasaiDesu
      ? {
          original: userText,
          natural,
          explanation:
            "Không thêm 「です」 sau 「ください」. Dùng 「〜をお願いします」 sẽ tự nhiên và lịch sự hơn.",
          errorType: "Ngữ pháp",
          suggestions: [
            {
              id: "srs-g-onegaishimasu",
              kind: "grammar",
              label: "〜をお願いします",
              meaning: "Nhờ / gọi món một cách lịch sự",
              grammarId: "n5-onegaishimasu",
            },
          ],
        }
      : {
          original: userText,
          natural,
          explanation:
            "Cách diễn đạt rõ ràng, phù hợp ngữ cảnh. Bạn có thể tiếp tục giữ nhịp nói tự nhiên như vậy.",
          errorType: "Tự nhiên hơn",
          suggestions: [],
        };

    const replyPool = [
      {
        ja: "なるほど、いいですね！それで、次はどうしますか？",
        furigana: "なるほど、いいですね！それで、つぎはどうしますか？",
        vi: "Ra vậy, hay quá! Thế tiếp theo bạn định làm gì?",
      },
      {
        ja: "かしこまりました。他に何かご希望はありますか？",
        furigana: "かしこまりました。ほかになにかごきぼうはありますか？",
        vi: "Vâng ạ. Bạn có yêu cầu gì thêm không?",
      },
      {
        ja: `(${scenario.senseiName}) とても上手ですね！もう少し詳しく教えてもらえますか？`,
        furigana: `(${scenario.senseiName}) とてもじょうずですね！もうすこしくわしくおしえてもらえますか？`,
        vi: "Bạn nói tốt lắm! Bạn có thể kể thêm chi tiết được không?",
      },
    ];

    const picked = replyPool[turns.length % replyPool.length];
    return {
      aiTurn: {
        role: "ai",
        ...picked,
      },
      feedback,
      estimatedCostUsd: 0.0005,
      provider: "fallback",
      timedOut: false,
    };
  }
}
