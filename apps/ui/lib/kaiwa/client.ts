import type {
  KaiwaMode,
  KaiwaScenario,
  KaiwaSession,
  KaiwaSessionSummary,
  KaiwaTurn,
  QuotaStatus,
  UserKaiwaMemory,
} from "./types";

const MOCK_SCENARIOS: KaiwaScenario[] = [
  {
    id: "daily-companion",
    titleJa: "毎日のフリートーク",
    titleVi: "Gọi tự do hằng ngày",
    description: "Sensei nhớ thói quen và trò chuyện tự nhiên theo khung giờ sáng/trưa/tối.",
    level: "N4",
    category: "free",
    estimatedMinutes: 5,
    isDailyCompanion: true,
    senseiName: "Aoi Sensei",
    senseiRole: "Bạn đồng hành AI",
    settingLabel: "Phòng khách Tokyo",
  },
  {
    id: "cafe-order",
    titleJa: "カフェで注文",
    titleVi: "Đặt món ở quán cà phê",
    description: "Gọi đồ uống, chọn dùng tại quán hay mang đi và thanh toán lịch sự.",
    level: "N4",
    category: "daily",
    estimatedMinutes: 5,
    senseiName: "Hina Sensei",
    senseiRole: "Nhân viên quán cà phê",
    settingLabel: "Quán cà phê Tokyo",
  },
  {
    id: "konbini-shopping",
    titleJa: "コンビニで買い物",
    titleVi: "Mua đồ tại Konbini",
    description: "Hâm nóng đồ ăn, lấy túi ni-lông và thanh toán bằng thẻ IC.",
    level: "N5",
    category: "daily",
    estimatedMinutes: 4,
    senseiName: "Kenji Sensei",
    senseiRole: "Nhân viên cửa hàng tiện lợi",
    settingLabel: "Konbini Shibuya",
  },
  {
    id: "it-interview",
    titleJa: "ITエンジニア面接",
    titleVi: "Phỏng vấn việc làm IT",
    description: "Giới thiệu bản thân, kinh nghiệm dự án và lý do ứng tuyển bằng Keigo.",
    level: "N3",
    category: "work",
    estimatedMinutes: 8,
    senseiName: "Takahashi Sensei",
    senseiRole: "Tech Lead phỏng vấn",
    settingLabel: "Văn phòng Roppongi",
  },
  {
    id: "tokyo-directions",
    titleJa: "東京駅で道案内",
    titleVi: "Hỏi đường ở ga Tokyo",
    description: "Hỏi đường ra cửa soát vé, chuyển tuyến Shinkansen và thời gian đi bộ.",
    level: "N4",
    category: "travel",
    estimatedMinutes: 5,
    senseiName: "Yuki Sensei",
    senseiRole: "Nhân viên nhà ga",
    settingLabel: "Ga Tokyo",
  },
  {
    id: "clinic-visit",
    titleJa: "病院で症状を説明",
    titleVi: "Mô tả triệu chứng khi khám bệnh",
    description: "Nói về triệu chứng sốt, ho, dị ứng thuốc với bác sĩ.",
    level: "N2",
    category: "daily",
    estimatedMinutes: 7,
    senseiName: "Sato Sensei",
    senseiRole: "Bác sĩ nội khoa",
    settingLabel: "Phòng khám Shinjuku",
  },
];

const DEFAULT_MEMORIES: UserKaiwaMemory[] = [
  {
    id: "mem-1",
    fact: "Đang ôn thi JLPT N4 vào tháng 12, muốn tập trung phản xạ nghe nói.",
    category: "goal",
    createdAt: "2026-11-28",
  },
  {
    id: "mem-2",
    fact: "Thường uống cà phê sữa đá vào buổi sáng trước khi đi làm.",
    category: "habit",
    createdAt: "2026-11-30",
  },
  {
    id: "mem-3",
    fact: "Thích xem anime đời thường và nấu món Nhật cuối tuần.",
    category: "interest",
    createdAt: "2026-12-01",
  },
];

const INITIAL_CAFE_TURNS: KaiwaTurn[] = [
  {
    id: "t-1",
    role: "ai",
    ja: "いらっしゃいませ！ご注文はお決まりですか？",
    furigana: "いらっしゃいませ！ごちゅうもんはおきまりですか？",
    vi: "Xin chào quý khách! Quý khách đã chọn được món chưa ạ?",
    timestampSec: 4,
    durationSec: 6,
  },
  {
    id: "t-2",
    role: "user",
    ja: "コーヒーを一つくださいです。",
    furigana: "コーヒーをひとつくださいです。",
    vi: "Cho tôi một ly cà phê ạ.",
    timestampSec: 12,
    durationSec: 5,
    feedback: {
      original: "コーヒーを一つくださいです。",
      natural: "ホットコーヒーを一つお願いします。",
      explanation:
        "Không thêm 「です」 sau 「ください」. Trong quán cà phê, dùng 「〜をお願いします」 sẽ tự nhiên và lịch sự hơn.",
      errorType: "Ngữ pháp",
      suggestions: [
        {
          id: "srs-v1",
          kind: "vocab",
          label: "ホットコーヒー",
          reading: "ほっとこーひー",
          meaning: "Cà phê nóng",
        },
        {
          id: "srs-g1",
          kind: "grammar",
          label: "〜をお願いします",
          meaning: "Nhờ / gọi món một cách lịch sự",
          grammarId: "n5-onegaishimasu",
        },
      ],
    },
  },
  {
    id: "t-3",
    role: "ai",
    ja: "かしこまりました。店内でお召し上がりですか？",
    furigana: "かしこまりました。てんないでおめしあがりですか？",
    vi: "Vâng ạ. Quý khách dùng tại quán hay mang đi ạ?",
    timestampSec: 20,
    durationSec: 6,
  },
  {
    id: "t-4",
    role: "user",
    ja: "ここで飲みます。",
    furigana: "ここでのみます。",
    vi: "Tôi uống ở đây.",
    timestampSec: 29,
    durationSec: 4,
    feedback: {
      original: "ここで飲みます。",
      natural: "店内でいただきます。",
      explanation:
        "Câu gốc đúng ngữ pháp nhưng người bản xứ thường nói 「店内で」(dùng tại quán) hoặc 「お持ち帰りで」(mang đi).",
      errorType: "Tự nhiên hơn",
      suggestions: [
        {
          id: "srs-v2",
          kind: "vocab",
          label: "店内",
          reading: "てんない",
          meaning: "Trong quán / dùng tại quán",
        },
        {
          id: "srs-v3",
          kind: "vocab",
          label: "お持ち帰り",
          reading: "おもちかえり",
          meaning: "Mang đi (takeaway)",
        },
      ],
    },
  },
];

const AI_FOLLOWUPS: Omit<KaiwaTurn, "id" | "timestampSec" | "durationSec">[] = [
  {
    role: "ai",
    ja: "かしこまりました。お砂糖やミルクは必要ですか？",
    furigana: "かしこまりました。おさとうやみるくはひつようですか？",
    vi: "Vâng ạ. Quý khách có cần đường hay sữa không ạ?",
  },
  {
    role: "ai",
    ja: "ありがとうございます。お会計は450円になります。",
    furigana: "ありがとうございます。おかいけいは450えんになります。",
    vi: "Cảm ơn quý khách. Tổng hóa đơn là 450 yên ạ.",
  },
  {
    role: "ai",
    ja: "お待たせいたしました！ごゆっくりどうぞ。",
    furigana: "おまたせいたしました！ごゆっくりどうぞ。",
    vi: "Xin lỗi đã để quý khách đợi! Chúc quý khách ngon miệng.",
  },
];

let memoryStore: UserKaiwaMemory[] = [...DEFAULT_MEMORIES];
const sessionStore = new Map<string, KaiwaSession>();

function buildInitialSession(sessionId: string, mode: KaiwaMode): KaiwaSession {
  const scenario =
    MOCK_SCENARIOS.find((s) => sessionId.includes(s.id)) ?? MOCK_SCENARIOS[1];
  const isDaily = scenario.id === "daily-companion";

  const turns: KaiwaTurn[] = isDaily
    ? [
        {
          id: "d-1",
          role: "ai",
          ja: "おはよう！今日も仕事？朝ごはんもう食べた？",
          furigana: "おはよう！きょうもしごと？あさごはんもうたべた？",
          vi: "Chào buổi sáng! Hôm nay bạn đi làm chứ? Ăn sáng chưa?",
          timestampSec: 3,
          durationSec: 5,
        },
      ]
    : [...INITIAL_CAFE_TURNS];

  return {
    id: sessionId,
    scenario,
    mode,
    startedAt: new Date().toISOString(),
    durationSec: isDaily ? 45 : 272,
    turns,
    status: "active",
    hintChips: isDaily
      ? [
          "うん、これから仕事に行くよ。",
          "まだ食べてないんだ。コーヒーだけ飲んだよ。",
        ]
      : [
          "いいえ、ブラックでお願いします。",
          "ミルクだけ少しお願いします。",
          "クレジットカードで払えますか？",
        ],
  };
}

async function tryApi<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(`/api/kaiwa${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function listScenarios(): Promise<KaiwaScenario[]> {
  const remote = await tryApi<KaiwaScenario[]>("/scenarios");
  return remote ?? MOCK_SCENARIOS;
}

export async function getQuotaStatus(): Promise<QuotaStatus> {
  const remote = await tryApi<QuotaStatus>("/quota");
  return (
    remote ?? {
      usedMinutes: 12,
      limitMinutes: 30,
      resetDateLabel: "01/01/2027",
    }
  );
}

export async function listRecentSessions(): Promise<KaiwaSessionSummary[]> {
  const remote = await tryApi<KaiwaSessionSummary[]>("/sessions");
  if (remote && Array.isArray(remote)) {
    return remote;
  }
  return [
    {
      sessionId: "cafe-order-01",
      scenario: MOCK_SCENARIOS[1],
      mode: "video",
      completedAt: "02/12/2026 · 18:10",
      durationSec: 272,
      turnCount: 8,
      scores: {
        overall: 7.5,
        maxScore: 9,
        jlptTarget: "N4",
        verdict: "Đạt chuẩn N4+",
        criteria: [
          { key: "fluency", labelVi: "Độ trôi chảy & mạch lạc", labelEn: "Fluency", score: 7.5 },
          { key: "lexical", labelVi: "Từ vựng", labelEn: "Lexical Resource", score: 7.0 },
          { key: "grammar", labelVi: "Ngữ pháp & độ chính xác", labelEn: "Grammar", score: 7.5 },
          { key: "pronunciation", labelVi: "Phát âm & ngữ điệu", labelEn: "Pronunciation", score: 8.0 },
        ],
      },
      turns: INITIAL_CAFE_TURNS,
    },
    {
      sessionId: "daily-companion-02",
      scenario: MOCK_SCENARIOS[0],
      mode: "video",
      completedAt: "01/12/2026 · 08:15",
      durationSec: 310,
      turnCount: 10,
      scores: {
        overall: 7.0,
        maxScore: 9,
        jlptTarget: "N4",
        verdict: "Tự nhiên",
        criteria: [
          { key: "fluency", labelVi: "Độ trôi chảy & mạch lạc", labelEn: "Fluency", score: 7.5 },
          { key: "lexical", labelVi: "Từ vựng", labelEn: "Lexical Resource", score: 7.0 },
          { key: "grammar", labelVi: "Ngữ pháp & độ chính xác", labelEn: "Grammar", score: 6.5 },
          { key: "pronunciation", labelVi: "Phát âm & ngữ điệu", labelEn: "Pronunciation", score: 7.0 },
        ],
      },
      turns: INITIAL_CAFE_TURNS,
    },
  ];
}

export async function listMemories(): Promise<UserKaiwaMemory[]> {
  const remote = await tryApi<UserKaiwaMemory[]>("/memories");
  return remote ?? [...memoryStore];
}

export async function addMemory(
  fact: string,
  category: UserKaiwaMemory["category"] = "habit",
): Promise<UserKaiwaMemory> {
  const remote = await tryApi<UserKaiwaMemory>("/memories", {
    method: "POST",
    body: JSON.stringify({ fact: fact.trim(), category }),
  });
  if (remote) return remote;

  const item: UserKaiwaMemory = {
    id: `mem-${Date.now()}`,
    fact: fact.trim(),
    category,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  memoryStore = [item, ...memoryStore];
  return item;
}

export async function removeMemory(id: string): Promise<void> {
  await tryApi<void>(`/memories/${encodeURIComponent(id)}`, { method: "DELETE" });
  memoryStore = memoryStore.filter((m) => m.id !== id);
}

export async function createSession(
  scenarioId: string,
  mode: KaiwaMode = "video",
): Promise<KaiwaSession> {
  const remote = await tryApi<KaiwaSession>("/sessions", {
    method: "POST",
    body: JSON.stringify({ scenarioId, mode }),
  });
  if (remote) return remote;

  const sessionId = `${scenarioId}-${Date.now()}`;
  const created = buildInitialSession(sessionId, mode);
  sessionStore.set(sessionId, created);
  return created;
}

export async function getSession(
  sessionId: string,
  mode: KaiwaMode = "video",
): Promise<KaiwaSession> {
  const remote = await tryApi<KaiwaSession>(`/sessions/${encodeURIComponent(sessionId)}`);
  if (remote) return remote;

  const existing = sessionStore.get(sessionId);
  if (existing) {
    return existing;
  }
  const created = buildInitialSession(sessionId, mode);
  sessionStore.set(sessionId, created);
  return created;
}

export async function sendUserTurn(
  sessionId: string,
  textJa: string,
): Promise<{ userTurn: KaiwaTurn; aiTurn: KaiwaTurn }> {
  const remote = await tryApi<{ userTurn: KaiwaTurn; aiTurn: KaiwaTurn }>(
    `/sessions/${encodeURIComponent(sessionId)}/turns`,
    {
      method: "POST",
      body: JSON.stringify({ textJa }),
    },
  );
  if (remote) return remote;

  const session = await getSession(sessionId);
  const lastTs = session.turns[session.turns.length - 1]?.timestampSec ?? 0;

  const userTurn: KaiwaTurn = {
    id: `u-${Date.now()}`,
    role: "user",
    ja: textJa,
    furigana: textJa,
    vi: "(Bạn vừa nói)",
    timestampSec: lastTs + 8,
    durationSec: 4,
    feedback: {
      original: textJa,
      natural: textJa,
      explanation:
        "Cách diễn đạt rõ ràng, đúng ngữ cảnh. Bạn có thể giữ nhịp nói tự nhiên như vậy.",
      errorType: "Tự nhiên hơn",
      suggestions: [],
    },
  };

  const nextAiTemplate =
    AI_FOLLOWUPS[session.turns.length % AI_FOLLOWUPS.length];
  const aiTurn: KaiwaTurn = {
    id: `a-${Date.now() + 1}`,
    ...nextAiTemplate,
    timestampSec: lastTs + 14,
    durationSec: 5,
  };

  session.turns = [...session.turns, userTurn, aiTurn];
  session.durationSec += 14;
  sessionStore.set(sessionId, session);

  return { userTurn, aiTurn };
}

export async function completeSession(sessionId: string): Promise<KaiwaSessionSummary> {
  const remote = await tryApi<KaiwaSessionSummary>(
    `/sessions/${encodeURIComponent(sessionId)}/complete`,
    { method: "POST" },
  );
  if (remote) return remote;
  return getSessionSummary(sessionId);
}

export async function getSessionSummary(
  sessionId: string,
): Promise<KaiwaSessionSummary> {
  const remote = await tryApi<KaiwaSessionSummary>(
    `/sessions/${encodeURIComponent(sessionId)}/summary`,
  );
  if (remote) return remote;
  const session = sessionStore.get(sessionId);
  const scenario = session?.scenario ?? MOCK_SCENARIOS[1];
  const turns = session?.turns ?? INITIAL_CAFE_TURNS;

  return {
    sessionId,
    scenario,
    mode: session?.mode ?? "video",
    completedAt: "02/12/2026",
    durationSec: session?.durationSec ?? 272,
    turnCount: turns.length,
    scores: {
      overall: 7.5,
      maxScore: 9,
      jlptTarget: scenario.level,
      verdict: `Đạt chuẩn ${scenario.level}+`,
      criteria: [
        { key: "fluency", labelVi: "Độ trôi chảy & mạch lạc", labelEn: "Fluency", score: 7.5 },
        { key: "lexical", labelVi: "Từ vựng", labelEn: "Lexical Resource", score: 7.0 },
        { key: "grammar", labelVi: "Ngữ pháp & độ chính xác", labelEn: "Grammar", score: 7.5 },
        { key: "pronunciation", labelVi: "Phát âm & ngữ điệu", labelEn: "Pronunciation", score: 8.0 },
      ],
    },
    turns,
  };
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
