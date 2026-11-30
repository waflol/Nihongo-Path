"use client";

import { useState } from "react";
import { FlashDemo } from "@/components/home/flash-demo";
import { CardTile, HanVietToggle, type TileCard } from "@/components/learn/card-tile";
import { GrammarBack, GrammarFront, type GrammarCardDetail } from "@/components/learn/grammar-card-faces";
import { Icon } from "@/components/learn/icons";
import { KanjiBack, KanjiFront } from "@/components/learn/kanji-card-faces";
import { PosChips } from "@/components/learn/reading-fields";
import { StudyComplete } from "@/components/learn/study-complete";
import {
  Badge,
  Button,
  Flashcard,
  FlashcardGradeBar,
  Progress,
  Tabs,
  type FlashcardData,
  type FlashcardGrade,
} from "@/components/ui";

const SAMPLE_GRAMMAR_DETAIL: GrammarCardDetail = {
  forms: ["Vます + {そうだ}", "Aい (bỏ い) + {そうだ}", "Aな + {そうだ}"],
  coreExplanation: "Diễn tả phán đoán trực quan dựa trên những gì người nói nhìn thấy ngay trước mắt.",
  explanations: ["Dịch là “trông có vẻ…”, “sắp…”. Không dùng với tính từ いい (đổi thành よさそうだ)."],
  notes: ["Khác với 〜そうだ (nghe nói) đi sau thể thông thường."],
  examples: [
    { sentence: "雨[あめ]が{降[ふ]りそうだ}。", translation: "Trời trông sắp mưa." },
    { sentence: "このケーキはおいし{そうだ}。", translation: "Cái bánh này trông có vẻ ngon." },
  ],
};

const SAMPLE_FLASHCARDS: FlashcardData[] = [
  {
    id: "vocab-1",
    kind: "VOCAB",
    front: "勉強",
    reading: "べんきょう",
    back: "Học tập, việc học",
    partOfSpeech: "noun",
    partsOfSpeech: ["noun", "noun-suru"],
    note: "学習 (がくしゅう)",
    examples: [
      { sentence: "毎[まい]日[にち]日本[にほん]語[ご]を勉[べん]強[きょう]します。", translation: "Tôi học tiếng Nhật mỗi ngày." },
    ],
  },
  {
    id: "grammar-1",
    kind: "GRAMMAR",
    front: "〜{そうだ}（様[よう]態[たい]）",
    back: "Trông có vẻ… / Sắp…",
    grammarDetail: SAMPLE_GRAMMAR_DETAIL,
  },
  {
    id: "kanji-1",
    kind: "KANJI",
    front: "学",
    reading: "ガク · まな.ぶ",
    hanViet: "HỌC",
    back: "Học, học hỏi",
  },
];

const SAMPLE_TILE_CARDS: TileCard[] = [
  {
    _id: "tile-1",
    order: 1,
    front: "食べる",
    reading: "たべる",
    back: "Ăn",
    partOfSpeech: "verb",
    examples: [
      { sentence: "朝[あさ]ごはんを食[た]べます。", translation: "Tôi ăn bữa sáng.", source: "ai" },
    ],
    tags: ["N5", "Đời sống"],
  },
  {
    _id: "tile-2",
    order: 2,
    front: "勉強",
    reading: "べんきょう",
    back: "Học tập",
    partOfSpeech: "noun",
    partsOfSpeech: ["noun", "noun-suru"],
    note: "学習",
    tags: ["N5"],
  },
  {
    _id: "tile-3",
    order: 3,
    front: "静か",
    reading: "しずか",
    back: "Yên tĩnh",
    partOfSpeech: "adjective-na",
    userFixed: ["reading"],
    tags: ["N4", "Tính từ"],
  },
];

/** Interactive 3-kind Flashcard + SRS grade bar playground for admin check. */
export function FlashcardDemo() {
  const [kindTab, setKindTab] = useState<"VOCAB" | "GRAMMAR" | "KANJI">("VOCAB");
  const [flipped, setFlipped] = useState(false);
  const [startSide, setStartSide] = useState<"front" | "back">("front");
  const [showReading, setShowReading] = useState(true);
  const [showHanViet, setShowHanViet] = useState(true);
  const [showExamples, setShowExamples] = useState(true);
  const [counts, setCounts] = useState({ new: 3, due: 2, known: 5 });
  const [lastGrade, setLastGrade] = useState<FlashcardGrade | null>(null);

  const card = SAMPLE_FLASHCARDS.find((c) => c.kind === kindTab) ?? SAMPLE_FLASHCARDS[0];

  function onGrade(g: FlashcardGrade) {
    setLastGrade(g);
    setFlipped(false);
    setCounts((c) => ({
      new: Math.max(0, c.new - 1),
      due: g === "AGAIN" ? c.due + 1 : c.due,
      known: g === "GOOD" || g === "EASY" ? c.known + 1 : c.known,
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          ariaLabel="Loại thẻ mẫu"
          value={kindTab}
          onChange={(v) => {
            setKindTab(v);
            setFlipped(false);
          }}
          items={[
            { id: "VOCAB", label: "Từ vựng" },
            { id: "GRAMMAR", label: "Ngữ pháp" },
            { id: "KANJI", label: "Kanji" },
          ]}
        />
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Badge tone="danger">{counts.new} mới</Badge>
          <Badge tone="warning">{counts.due} đến hạn</Badge>
          <Badge tone="success">{counts.known} đã thuộc</Badge>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={startSide === "front" ? "primary" : "secondary"}
          pill
          onClick={() => {
            setStartSide("front");
            setFlipped(false);
          }}
        >
          Mặt trước
        </Button>
        <Button
          size="sm"
          variant={startSide === "back" ? "primary" : "secondary"}
          pill
          onClick={() => {
            setStartSide("back");
            setFlipped(false);
          }}
        >
          Mặt sau
        </Button>
        <Button size="sm" variant={showReading ? "primary" : "secondary"} pill onClick={() => setShowReading((v) => !v)}>
          あ Hiragana
        </Button>
        <Button size="sm" variant={showHanViet ? "primary" : "secondary"} pill onClick={() => setShowHanViet((v) => !v)}>
          漢 Hán Việt
        </Button>
        <Button size="sm" variant={showExamples ? "primary" : "secondary"} pill onClick={() => setShowExamples((v) => !v)}>
          Ví dụ
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setFlipped((f) => !f)}>
          Lật thẻ
        </Button>
      </div>

      <div className="mx-auto max-w-xl">
        <Flashcard
          key={card.id}
          card={card}
          flipped={flipped}
          onFlip={() => setFlipped((f) => !f)}
          startSide={startSide}
          showReading={showReading}
          showHanViet={showHanViet}
          showExamples={showExamples}
        />
        <FlashcardGradeBar
          className="mt-4"
          onGrade={onGrade}
          intervals={{ AGAIN: "10 phút", HARD: "1 ngày", GOOD: "3 ngày", EASY: "9 ngày" }}
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <Progress value={counts.known} max={10} size="sm" className="max-w-xs" />
          <span className="text-xs text-[var(--muted-foreground)]">
            {lastGrade ? `Vừa chấm: ${lastGrade}` : "Bấm vào thẻ hoặc Space để lật"}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Side-by-side preview of GrammarFront and GrammarBack. */
export function GrammarFacesDemo() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="min-h-64 rounded-2xl bg-gradient-to-br from-[var(--primary-500)] via-[var(--primary-600)] to-[var(--primary-800)] p-6 text-center">
        <GrammarFront pattern="〜{そうだ}（様[よう]態[たい]）" showReading />
      </div>
      <div className="min-h-64 rounded-2xl border border-[color-mix(in_srgb,var(--primary)_22%,var(--border))] bg-gradient-to-b from-[var(--background)] to-[color-mix(in_srgb,var(--primary-100)_45%,var(--background))] p-6 dark:to-[color-mix(in_srgb,var(--primary-900)_35%,var(--background))]">
        <GrammarBack
          meaning="Trông có vẻ… / Sắp…"
          detail={SAMPLE_GRAMMAR_DETAIL}
          showReading
          examples={null}
        />
      </div>
    </div>
  );
}

/** Side-by-side preview of KanjiFront and KanjiBack. */
export function KanjiFacesDemo() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="min-h-56 rounded-2xl bg-gradient-to-br from-[var(--primary-500)] via-[var(--primary-600)] to-[var(--primary-800)] p-6 text-center">
        <KanjiFront char="学" />
      </div>
      <div className="min-h-56 rounded-2xl border border-[color-mix(in_srgb,var(--primary)_22%,var(--border))] bg-gradient-to-b from-[var(--background)] to-[color-mix(in_srgb,var(--primary-100)_45%,var(--background))] p-6 text-center dark:to-[color-mix(in_srgb,var(--primary-900)_35%,var(--background))]">
        <KanjiBack hanViet="HỌC" reading="ガク · まな.ぶ" />
      </div>
    </div>
  );
}

/** Static CardTile list demo: plain fronts + reading, like real cards (Furigana may GET /api/kanji/readings to split per kanji; read-only). */
export function CardTileDemo() {
  const [showHv, setShowHv] = useState(true);
  const [selected, setSelected] = useState<Record<string, boolean>>({ "tile-1": true });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <HanVietToggle on={showHv} onToggle={() => setShowHv((v) => !v)} />
        <span className="text-xs text-[var(--muted-foreground)]">
          Đã chọn {Object.values(selected).filter(Boolean).length}/{SAMPLE_TILE_CARDS.length} thẻ
        </span>
      </div>
      <ul className="space-y-3">
        {SAMPLE_TILE_CARDS.map((card, i) => (
          <CardTile
            key={card._id}
            card={card}
            index={i}
            showHanViet={showHv}
            selected={Boolean(selected[card._id])}
            onSelect={(checked) => setSelected((s) => ({ ...s, [card._id]: checked }))}
            actions={
              <Button size="sm" variant="ghost" aria-label="Sửa thẻ">
                <Icon name="pencil" />
              </Button>
            }
          />
        ))}
      </ul>
    </div>
  );
}

export function PosChipsDemo() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PosChips pos="verb" />
      <PosChips pos="noun" parts={["noun", "noun-suru"]} />
      <PosChips pos="adjective" />
      <PosChips pos="adjective-na" />
      <PosChips pos="adverb" />
      <PosChips pos="phrase" />
    </div>
  );
}

export function FlashDemoShowcase() {
  return (
    <div className="mx-auto max-w-md">
      <FlashDemo />
    </div>
  );
}

export function StudyCompleteDemo() {
  const [preset, setPreset] = useState<"high" | "mid">("high");
  const grades =
    preset === "high"
      ? { AGAIN: 1, HARD: 2, GOOD: 8, EASY: 9 }
      : { AGAIN: 4, HARD: 5, GOOD: 7, EASY: 4 };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={preset === "high" ? "primary" : "secondary"} onClick={() => setPreset("high")}>
          Mẫu 85% (Rất tốt)
        </Button>
        <Button size="sm" variant={preset === "mid" ? "primary" : "secondary"} onClick={() => setPreset("mid")}>
          Mẫu 55% (Tiến bộ)
        </Button>
      </div>
      <StudyComplete
        key={preset}
        total={20}
        reviews={20}
        grades={grades}
        resetting={false}
        onBack={() => undefined}
        onRestart={() => undefined}
      />
    </div>
  );
}
