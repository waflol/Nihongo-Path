import { describe, expect, it } from "vitest";
import { KaiwaAiService } from "./kaiwa-ai.service.js";
import { KAIWA_SCENARIOS } from "./kaiwa-scenarios.config.js";

describe("KaiwaAiService", () => {
  const aiService = new KaiwaAiService();
  const cafeScenario = KAIWA_SCENARIOS.find((s) => s.id === "cafe-order")!;

  it("generates gentle grammar feedback when user says くださいです", async () => {
    const res = await aiService.generateTurnReply({
      scenario: cafeScenario,
      turns: [],
      userText: "コーヒーを一つくださいです。",
    });

    expect(res.timedOut).toBe(false);
    expect(res.feedback.errorType).toBe("Ngữ pháp");
    expect(res.feedback.natural).toContain("お願いします");
    expect(res.estimatedCostUsd).toBeGreaterThan(0);
    expect(res.aiTurn.ja.length).toBeGreaterThan(0);
  });

  it("recovers gracefully when provider times out (T-P8-02)", async () => {
    const res = await aiService.generateTurnReply({
      scenario: cafeScenario,
      turns: [],
      userText: "ホットコーヒーをお願いします。",
      timeoutMs: 15,
      providerCall: () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                ja: "遅い返事",
                vi: "Trễ",
              }),
            200,
          ),
        ),
    });

    expect(res.timedOut).toBe(true);
    expect(res.provider).toBe("fallback-timeout");
    expect(res.aiTurn.ja.length).toBeGreaterThan(0);
  });

  it("scores a session with 4 IELTS-style criteria calibrated to JLPT level", () => {
    const scores = aiService.scoreSession({
      scenario: cafeScenario,
      turns: [
        {
          id: "u1",
          role: "user",
          ja: "ホットコーヒーを一つお願いします。",
          vi: "Cho tôi 1 cà phê nóng",
          timestampSec: 5,
          durationSec: 4,
        },
        {
          id: "u2",
          role: "user",
          ja: "店内でいただきます。",
          vi: "Tôi dùng tại quán",
          timestampSec: 12,
          durationSec: 3,
        },
      ],
    });

    expect(scores.jlptTarget).toBe("N4");
    expect(scores.criteria).toHaveLength(4);
    expect(scores.overall).toBeGreaterThanOrEqual(6.5);
    expect(scores.overall).toBeLessThanOrEqual(9);
  });
});
