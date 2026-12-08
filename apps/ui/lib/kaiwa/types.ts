export type JlptLevel = "N5" | "N4" | "N3" | "N2" | "N1";

export type ScenarioCategory = "daily" | "work" | "travel" | "free";

export type KaiwaMode = "video" | "chat";

export interface KaiwaScenario {
  id: string;
  titleJa: string;
  titleVi: string;
  description: string;
  level: JlptLevel;
  category: ScenarioCategory;
  estimatedMinutes: number;
  isDailyCompanion?: boolean;
  senseiName: string;
  senseiRole: string;
  settingLabel: string;
}

export interface SrsSuggestion {
  id: string;
  kind: "vocab" | "grammar";
  label: string;
  reading?: string;
  meaning: string;
  grammarId?: string;
  saved?: boolean;
}

export interface TurnFeedback {
  original: string;
  natural: string;
  explanation: string;
  errorType: "Ngữ pháp" | "Từ vựng" | "Tự nhiên hơn";
  suggestions: SrsSuggestion[];
}

export interface KaiwaTurn {
  id: string;
  role: "ai" | "user";
  ja: string;
  furigana?: string;
  vi: string;
  timestampSec: number;
  durationSec: number;
  feedback?: TurnFeedback;
}

export interface KaiwaSession {
  id: string;
  scenario: KaiwaScenario;
  mode: KaiwaMode;
  startedAt: string;
  durationSec: number;
  turns: KaiwaTurn[];
  status: "active" | "completed";
  hintChips: string[];
}

export interface UserKaiwaMemory {
  id: string;
  fact: string;
  category: "habit" | "goal" | "interest";
  createdAt: string;
}

export interface KaiwaScoreCriteria {
  key: "fluency" | "lexical" | "grammar" | "pronunciation";
  labelVi: string;
  labelEn: string;
  score: number;
}

export interface KaiwaScoreBreakdown {
  overall: number;
  maxScore: number;
  jlptTarget: JlptLevel;
  verdict: string;
  criteria: KaiwaScoreCriteria[];
}

export interface KaiwaSessionSummary {
  sessionId: string;
  scenario: KaiwaScenario;
  mode: KaiwaMode;
  completedAt: string;
  durationSec: number;
  turnCount: number;
  scores: KaiwaScoreBreakdown;
  turns: KaiwaTurn[];
}

export interface QuotaStatus {
  usedMinutes: number;
  limitMinutes: number;
  resetDateLabel: string;
}
