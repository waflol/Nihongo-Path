"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import CountUp from "@/components/reactbits/CountUp";
import { AccentPicker, ThemeToggle } from "@/components/theme-toggle";
import { HanVietToggle } from "@/components/learn/card-tile";
import { CategoryChip, CategoryFilter } from "@/components/learn/category-filter";
import { ConfirmDialog } from "@/components/learn/confirm-dialog";
import { JaMarkup } from "@/components/learn/furigana";
import { Icon } from "@/components/learn/icons";
import { MasteryLegend, masteryStyle } from "@/components/learn/kanji-mastery";
import { LevelBadge, LevelSelect } from "@/components/learn/level-select";
import { ProgressPopupDemo } from "./progress-popup-demo";
import { SHADOWING_DEMOS } from "./shadowing-demos";
import {
  BadgeDemo,
  ButtonDemo,
  CardDemo,
  DialogDemo,
  EmptyStateDemo,
  FieldDemo,
  NoticeDemo,
  ProgressDemo,
  StatDemo,
  TabsDemo,
} from "./primitive-demos";
import {
  CardTileDemo,
  FlashDemoShowcase,
  FlashcardDemo,
  GrammarFacesDemo,
  KanjiFacesDemo,
  PosChipsDemo,
  StudyCompleteDemo,
} from "./flashcard-demos";

/*
 * Live demos for /admin/ui-kit/components, keyed by registry id. Rules: fixed
 * sample data, no fetch, no writes beyond a component's own storage key
 * (e.g. the accent picker). The React Bits effects load on demand.
 */

const BlurText = dynamic(() => import("@/components/reactbits/BlurText"), { ssr: false });
const ShinyText = dynamic(() => import("@/components/reactbits/ShinyText"), { ssr: false });
const StarBorder = dynamic(() => import("@/components/reactbits/StarBorder"), { ssr: false });
const FadeContent = dynamic(() => import("@/components/reactbits/FadeContent"), { ssr: false });
const SpotlightCard = dynamic(() => import("@/components/reactbits/SpotlightCard"), { ssr: false });

const ICON_NAMES = ["upload", "download", "refresh", "eye", "eye-off", "trash", "pencil", "x", "list", "reset"];

const SAMPLE_DECKS = [
  { category: "Giáo trình" },
  { category: "Giáo trình" },
  { category: "Chủ đề" },
  { category: "JLPT" },
  {},
];

/** "Replay" wrapper for one-shot animations. */
function Replay({ children }: { children: (key: number) => ReactNode }) {
  const [key, setKey] = useState(0);
  return (
    <div className="flex flex-col items-start gap-3">
      {children(key)}
      <button
        type="button"
        onClick={() => setKey((k) => k + 1)}
        className="rounded-md border border-[var(--border)] px-2 py-1 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      >
        Phát lại
      </button>
    </div>
  );
}

function LevelSelectDemo() {
  const [level, setLevel] = useState("N3");
  return (
    <div>
      <LevelSelect value={level} onChange={setLevel} />
      <p className="mt-2 text-xs text-[var(--muted-foreground)]">value = &quot;{level}&quot;</p>
    </div>
  );
}

function CategoryDemo() {
  const [cat, setCat] = useState("");
  return (
    <div>
      <CategoryFilter decks={SAMPLE_DECKS} value={cat} onChange={setCat} />
      <div className="mt-3 flex flex-wrap gap-2">
        <CategoryChip category="Giáo trình" />
        <CategoryChip category="JLPT" />
      </div>
    </div>
  );
}

function ConfirmDemo() {
  const [open, setOpen] = useState<null | "danger" | "primary">(null);
  const [last, setLast] = useState("");
  const btn =
    "rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--layer-hover)]";
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => setOpen("danger")}>
          Mở tone=&quot;danger&quot;
        </button>
        <button type="button" className={btn} onClick={() => setOpen("primary")}>
          Mở tone=&quot;primary&quot;
        </button>
      </div>
      {last && <p className="mt-2 text-xs text-[var(--muted-foreground)]">Kết quả: {last}</p>}
      <ConfirmDialog
        open={open !== null}
        tone={open ?? "danger"}
        title={open === "primary" ? "Cập nhật bộ thẻ?" : "Xoá bộ thẻ “N5 – Bài 1”?"}
        message={open === "primary" ? "Bản demo: không có gì thay đổi." : "Bản demo: không có gì bị xoá."}
        confirmLabel={open === "primary" ? "Cập nhật" : "Xoá"}
        onConfirm={() => {
          setLast("đã xác nhận");
          setOpen(null);
        }}
        onCancel={() => {
          setLast("đã huỷ");
          setOpen(null);
        }}
      />
    </div>
  );
}

function JaMarkupDemo() {
  const [reading, setReading] = useState(true);
  return (
    <div>
      <p className="text-lg text-[var(--foreground)]">
        <JaMarkup text="雨[あめ]が{降[ふ]りそうだ}から、傘[かさ]を持[も]って行[い]こう。" showReading={reading} />
      </p>
      <label className="mt-3 inline-flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
        <input type="checkbox" checked={reading} onChange={(e) => setReading(e.target.checked)} /> showReading
      </label>
    </div>
  );
}

function HanVietDemo() {
  const [on, setOn] = useState(true);
  return <HanVietToggle on={on} onToggle={() => setOn((v) => !v)} />;
}

const SAMPLE_MASTERY = { 日: "mastered", 本: "known", 語: "young", 学: "learning", 難: "hard" };

function MasteryDemo() {
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {["日", "本", "語", "学", "難", "新"].map((ch) => (
          <span
            key={ch}
            className="flex size-12 items-center justify-center rounded-lg border border-[var(--border)] text-2xl text-[var(--foreground)]"
            style={masteryStyle(SAMPLE_MASTERY, ch)}
          >
            {ch}
          </span>
        ))}
      </div>
      <MasteryLegend />
    </div>
  );
}

export const DEMOS: Record<string, () => ReactNode> = {
  "ui-button": () => <ButtonDemo />,
  "ui-field": () => <FieldDemo />,
  "ui-card": () => <CardDemo />,
  "ui-badge": () => <BadgeDemo />,
  "ui-tabs": () => <TabsDemo />,
  "ui-dialog": () => <DialogDemo />,
  "ui-notice": () => <NoticeDemo />,
  "ui-stat": () => <StatDemo />,
  "ui-progress": () => <ProgressDemo />,
  "ui-empty-state": () => <EmptyStateDemo />,
  "ui-flashcard": () => <FlashcardDemo />,
  "grammar-card-faces": () => <GrammarFacesDemo />,
  "kanji-card-faces": () => <KanjiFacesDemo />,
  "card-tile": () => <CardTileDemo />,
  "pos-chips": () => <PosChipsDemo />,
  "flash-demo": () => <FlashDemoShowcase />,
  "study-complete": () => <StudyCompleteDemo />,
  "theme-toggle": () => <ThemeToggle />,
  "accent-picker": () => <AccentPicker />,
  "mini-popup": () => <ProgressPopupDemo />,
  icon: () => (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {ICON_NAMES.map((n) => (
        <li key={n} className="flex flex-col items-center gap-1.5 rounded-lg border border-[var(--border)] px-2 py-3 text-[var(--foreground)]">
          <Icon name={n} className="size-5" />
          <code className="font-mono text-[11px] text-[var(--muted-foreground)]">{n}</code>
        </li>
      ))}
    </ul>
  ),
  "level-badge": () => (
    <div className="flex flex-wrap gap-2">
      {["N5", "N4", "N3", "N2", "N1", "Khác"].map((lv) => (
        <LevelBadge key={lv} level={lv} />
      ))}
    </div>
  ),
  "level-select": () => <LevelSelectDemo />,
  "category-filter": () => <CategoryDemo />,
  "confirm-dialog": () => <ConfirmDemo />,
  "ja-markup": () => <JaMarkupDemo />,
  "han-viet-toggle": () => <HanVietDemo />,
  "mastery-legend": () => <MasteryDemo />,
  "count-up": () => (
    <Replay>
      {(k) => (
        <span className="text-3xl font-bold tabular-nums text-[var(--foreground)]">
          <CountUp key={k} to={1234} duration={1.2} separator="," />
        </span>
      )}
    </Replay>
  ),
  "blur-text": () => (
    <Replay>{(k) => <BlurText key={k} text="Học tiếng Nhật mỗi ngày" className="text-2xl font-semibold text-[var(--foreground)]" />}</Replay>
  ),
  "shiny-text": () => <ShinyText text="Tính năng mới" className="text-xl font-semibold" />,
  "star-border": () => (
    <StarBorder as="button" type="button">
      Bắt đầu học
    </StarBorder>
  ),
  "fade-content": () => (
    <Replay>
      {(k) => (
        <FadeContent key={k}>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4 text-sm text-[var(--foreground)]">
            Nội dung hiện dần khi cuộn tới.
          </div>
        </FadeContent>
      )}
    </Replay>
  ),
  "spotlight-card": () => (
    <SpotlightCard className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-6 text-sm text-[var(--foreground)]">
      Rê chuột lên thẻ này.
    </SpotlightCard>
  ),
  ...SHADOWING_DEMOS,
};
