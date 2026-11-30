/**
 * Catalog of the components documented on /admin/ui-kit (NP-118).
 *
 * Plain data on purpose: no React import and only erasable TypeScript, so
 * `node scripts/ui-kit-audit.ts` (Node ≥22.18 type stripping) can import this
 * file directly to check that every entry still matches the code.
 *
 * Adding a component: add an entry here (file + exports must exist), give it a
 * demo in `demos.tsx` when it is pure (props in, no fetch), then run
 * `pnpm --filter @nihongo/ui ui-kit:audit` and commit the JSON snapshot.
 */

export type KitGroup = "shared" | "learn" | "admin" | "motion" | "charts";

export interface KitProp {
  name: string;
  type: string;
  def?: string;
  note?: string;
}

export interface KitEntry {
  id: string;
  group: KitGroup;
  /** Display name. */
  name: string;
  /** Path from apps/ui, with extension. */
  file: string;
  /** Named exports this entry documents; "default" for a default export. */
  exports: string[];
  summary: string;
  /** A live demo exists in demos.tsx under this entry's id. */
  demo: boolean;
  /** Why there is no live demo (it fetches, needs a session…) and where to see it for real. */
  dataBound?: string;
  props?: KitProp[];
  usage: string;
  notes?: string[];
}

export const KIT_GROUPS: { id: KitGroup; label: string; desc: string }[] = [
  { id: "shared", label: "Chung", desc: "Dùng ở mọi khu: giao diện sáng/tối, chữ định dạng, popup thu nhỏ." },
  { id: "learn", label: "Học", desc: "Khu học: cấp độ, chữ Nhật, thẻ, hộp xác nhận, icon." },
  { id: "admin", label: "Admin", desc: "Ô nhập có furigana, chọn giáo trình, tab tác vụ AI." },
  { id: "motion", label: "Hiệu ứng", desc: "Component chuyển động copy từ React Bits (thư mục vendor, không lint). Hiện chỉ CountUp đang được dùng." },
  { id: "charts", label: "Biểu đồ", desc: "Biểu đồ SVG tự vẽ và MUI X Charts." },
];

export const KIT_ENTRIES: KitEntry[] = [
  // ───────────── Chung ─────────────
  {
    id: "theme-toggle",
    group: "shared",
    name: "ThemeToggle",
    file: "components/theme-toggle.tsx",
    exports: ["ThemeToggle", "themeInitScript"],
    summary: "Nút đổi sáng/tối, lưu vào localStorage `np.theme` và đặt `data-theme` trên <html>.",
    demo: true,
    props: [{ name: "className", type: "string", def: '""' }],
    usage: `import { ThemeToggle } from "@/components/theme-toggle";

<ThemeToggle />`,
    notes: [
      "`themeInitScript` phải chạy trong <head> của layout gốc để không nháy màu khi tải trang.",
      "Dark mode của Tailwind đi theo `data-theme=\"dark\"` (khai báo `@custom-variant dark` trong globals.css), không theo `prefers-color-scheme`.",
    ],
  },
  {
    id: "accent-picker",
    group: "shared",
    name: "AccentPicker",
    file: "components/theme-toggle.tsx",
    exports: ["AccentPicker", "ACCENTS"],
    summary: "Chọn 1 trong 6 màu nhấn (Chàm, Sakura, Matcha, Ukiyo, Kitsune, Fuji); đặt `data-accent` trên <html>.",
    demo: true,
    props: [{ name: "className", type: "string", def: '""' }],
    usage: `import { AccentPicker } from "@/components/theme-toggle";

<AccentPicker />`,
    notes: ["Mỗi màu nhấn chỉ ghi đè thang `--primary-50…950`; mọi màu thương hiệu khác suy ra từ thang này."],
  },
  {
    id: "formatted-text",
    group: "shared",
    name: "FormattedText / PassageText",
    file: "components/rich-text.tsx",
    exports: ["FormattedText", "PassageText", "stripFormat"],
    summary: "Hiển thị chữ có thẻ định dạng nhẹ (in đậm, gạch chân, cỡ chữ) do RichInput tạo ra; PassageText cho bài đọc dài.",
    demo: false,
    dataBound: "Cần chuỗi đã định dạng từ RichInput; xem ở màn làm đề `/learn/exams`.",
    props: [
      { name: "text", type: "string" },
      { name: "className", type: "string", def: '""', note: "Chỉ PassageText" },
    ],
    usage: `import { FormattedText, PassageText, stripFormat } from "@/components/rich-text";

<FormattedText text={question.prompt} />
<PassageText text={stimulus.body} className="mt-3" />
const plain = stripFormat(question.prompt);`,
  },
  {
    id: "star-sentence",
    group: "shared",
    name: "StarSentence",
    file: "components/star-sentence.tsx",
    exports: ["StarSentence", "starParts"],
    summary: "Câu sắp xếp ★ (並べ替え) của JLPT: 4 ô trống, chọn thứ tự, ô ★ là đáp án.",
    demo: false,
    dataBound: "Cần câu hỏi 並べ替え thật; xem ở `/learn/exams` (phần Ngữ pháp).",
    props: [
      { name: "parts", type: "StarParts", note: "Từ `starParts(prompt)`" },
      { name: "options", type: "string[]" },
      { name: "picked", type: "number | null", note: "Đáp án đang chọn (vị trí trong options)" },
      { name: "onPick", type: "(option: number | null) => void" },
      { name: "disabled", type: "boolean" },
      { name: "children", type: "(controls: StarControls) => ReactNode", note: "Vẽ các lựa chọn" },
    ],
    usage: `import { StarSentence, starParts } from "@/components/star-sentence";

const parts = starParts(question.prompt);
{parts && (
  <StarSentence parts={parts} options={question.options} picked={picked} onPick={setPicked}>
    {(controls) => /* nút chọn từng mảnh */ null}
  </StarSentence>
)}`,
  },
  {
    id: "mini-popup",
    group: "shared",
    name: "Popup tiến độ: MiniPopup / MinimizeButton",
    file: "components/progress-popup.tsx",
    exports: ["MiniPopup", "MinimizeButton", "useMinimizedPopups"],
    summary:
      "Popup theo dõi tác vụ nền ở góc dưới phải (nhập file, kiểm tra Hán Việt, đồng bộ Mazii…): thẻ mở rộng có nút thu nhỏ `MinimizeButton`, thu lại thành viên thuốc `MiniPopup` có %; trạng thái thu nhỏ nhớ qua `useMinimizedPopups`.",
    demo: true,
    props: [
      { name: "MiniPopup.title", type: "string", note: "Tên tác vụ (đọc trong aria-label)" },
      { name: "MiniPopup.glyph", type: "string", note: "1 ký tự trong huy hiệu tròn" },
      { name: "MiniPopup.badge", type: "string", def: "màu primary nhạt", note: "Class màu huy hiệu theo trạng thái" },
      { name: "MiniPopup.value", type: "string", note: "Chữ ngắn cạnh huy hiệu: \"58%\", \"Lỗi\", \"Hoàn tất\"" },
      { name: "MiniPopup.pct", type: "number", note: "Vạch tiến độ dưới đáy; bỏ trống khi tác vụ đã dừng" },
      { name: "MiniPopup.onExpand", type: "() => void" },
      { name: "MinimizeButton.onClick", type: "() => void", note: "Nút — trên đầu thẻ mở rộng" },
      { name: "useMinimizedPopups()", type: "{ isMinimized(id), setMinimized(id, bool) }", note: "Nhớ qua localStorage `progress-popups-minimized` (30 id gần nhất), đồng bộ giữa các tab" },
    ],
    usage: `import { MiniPopup, MinimizeButton, useMinimizedPopups } from "@/components/progress-popup";

const { isMinimized, setMinimized } = useMinimizedPopups();
const key = \`recheck:\${job.deckId}\`; // id duy nhất cho mỗi tác vụ

if (isMinimized(key)) {
  return (
    <MiniPopup
      title="Kiểm tra Hán Việt"
      glyph="漢"
      value={\`\${pct}%\`}
      pct={pct}
      onExpand={() => setMinimized(key, false)}
    />
  );
}

return (
  <div className="pointer-events-auto overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background-1)] shadow-xl">
    <div className="flex items-center gap-2 p-3">
      {/* huy hiệu · tiêu đề + dòng phụ · % */}
      <MinimizeButton onClick={() => setMinimized(key, true)} />
    </div>
    {/* thanh tiến độ, số liệu, nút ⏸ ▶ ✕ */}
  </div>
);`,
    notes: [
      "Đặt popup trong dock chung ở `app/layout.tsx`: `pointer-events-none fixed bottom-4 right-4 z-50 flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2`; chỉ thẻ / viên thuốc có `pointer-events-auto` nên phần còn lại của trang vẫn bấm được.",
      "Đang chạy / tạm dừng: hiện % và nút ⏸ ▶ ✕; dừng hẳn (lỗi, hoàn tất) mới có nút đóng ✕.",
      "Ví dụ thật: `components/learn/recheck-tracker.tsx`, `components/admin/import-job-tracker.tsx`.",
      "Màu trạng thái tạm dừng / lỗi / hoàn tất đang viết hex trong các tracker; chuyển sang `--success` / `--warning` ở NP-119.",
    ],
  },
  {
    id: "fit-screen",
    group: "shared",
    name: "FitScreen",
    file: "components/fit-screen.tsx",
    exports: ["FitScreen"],
    summary: "Đánh dấu trang vừa đúng một màn hình (ẩn footer, khoá cuộn thân trang) — dùng ở `/` và `/learn`.",
    demo: false,
    dataBound: "Đổi class trên <html> của cả trang; xem ở `/learn`.",
    props: [
      { name: "lg", type: "boolean", def: "false", note: "Chỉ áp từ màn rộng" },
      { name: "maxWidth", type: "number" },
      { name: "minHeight", type: "number" },
      { name: "media", type: "string" },
    ],
    usage: `import { FitScreen } from "@/components/fit-screen";

<FitScreen lg />`,
  },
  {
    id: "site-chrome",
    group: "shared",
    name: "SiteHeader / SiteFooter",
    file: "components/site-header.tsx",
    exports: ["SiteHeader"],
    summary: "Thanh đầu trang (logo, điều hướng, menu tài khoản, giao diện) — đặt một lần trong `app/layout.tsx`.",
    demo: false,
    dataBound: "Đọc phiên đăng nhập; chỉ dùng trong layout gốc.",
    usage: `// app/layout.tsx
<SiteHeader />
<main className="flex flex-1 flex-col">{children}</main>
<SiteFooter />`,
  },

  // ───────────── Học ─────────────
  {
    id: "icon",
    group: "learn",
    name: "Icon",
    file: "components/learn/icons.tsx",
    exports: ["Icon"],
    summary: "Bộ icon nét 24px tự vẽ (không phụ thuộc thư viện icon). Kế thừa màu chữ (`currentColor`).",
    demo: true,
    props: [
      { name: "name", type: "IconName", note: "upload, download, refresh, eye, eye-off, trash, pencil, x, list, reset" },
      { name: "className", type: "string", def: '"size-4"' },
    ],
    usage: `import { Icon } from "@/components/learn/icons";

<button type="button" className="inline-flex items-center gap-1.5">
  <Icon name="download" /> Xuất CSV
</button>`,
    notes: ["Icon luôn `aria-hidden`; nút chỉ có icon phải có `aria-label`."],
  },
  {
    id: "level-badge",
    group: "learn",
    name: "LevelBadge",
    file: "components/learn/level-select.tsx",
    exports: ["LevelBadge", "isJlptLevel", "JLPT_LEVELS"],
    summary: "Nhãn cấp JLPT có màu riêng từng cấp (N5 xanh lá → N1 đỏ), đọc được ở cả sáng và tối.",
    demo: true,
    props: [
      { name: "level", type: "string", note: "N5…N1; giá trị khác dùng màu xám" },
      { name: "className", type: "string", def: '""' },
    ],
    usage: `import { LevelBadge } from "@/components/learn/level-select";

<LevelBadge level="N3" />`,
  },
  {
    id: "level-select",
    group: "learn",
    name: "LevelSelect",
    file: "components/learn/level-select.tsx",
    exports: ["LevelSelect"],
    summary: "Chọn cấp JLPT dạng nút liền nhau (radiogroup); bấm lại cấp đang chọn để bỏ chọn.",
    demo: true,
    props: [
      { name: "value", type: "string", note: "\"\" = chưa chọn" },
      { name: "onChange", type: "(next: string) => void" },
    ],
    usage: `import { LevelSelect } from "@/components/learn/level-select";

const [level, setLevel] = useState("");
<LevelSelect value={level} onChange={setLevel} />`,
  },
  {
    id: "category-filter",
    group: "learn",
    name: "CategoryChip / CategoryFilter",
    file: "components/learn/category-filter.tsx",
    exports: ["CategoryChip", "CategoryFilter", "deckCategories"],
    summary: "Chip phân loại bộ thẻ và hàng lọc theo phân loại (tự ẩn khi không bộ nào có phân loại).",
    demo: true,
    props: [
      { name: "decks", type: "{ category?: string }[]", note: "CategoryFilter" },
      { name: "value", type: "string", note: "\"\" = tất cả" },
      { name: "onChange", type: "(next: string) => void" },
      { name: "category", type: "string", note: "CategoryChip" },
    ],
    usage: `import { CategoryChip, CategoryFilter } from "@/components/learn/category-filter";

<CategoryFilter decks={decks} value={cat} onChange={setCat} />
<CategoryChip category={deck.category} />`,
  },
  {
    id: "confirm-dialog",
    group: "learn",
    name: "ConfirmDialog / useConfirm",
    file: "components/learn/confirm-dialog.tsx",
    exports: ["ConfirmDialog"],
    summary: "Hộp xác nhận thay `window.confirm`: Esc / bấm nền để đóng, focus mặc định vào Huỷ để Enter không bao giờ xoá nhầm.",
    demo: true,
    props: [
      { name: "open", type: "boolean" },
      { name: "title", type: "string" },
      { name: "message", type: "string" },
      { name: "confirmLabel", type: "string" },
      { name: "cancelLabel", type: "string", def: '"Huỷ"' },
      { name: "tone", type: '"danger" | "primary"', def: '"danger"', note: "danger = nút đỏ (xoá); primary = nút màu thương hiệu" },
      { name: "busy", type: "boolean", def: "false" },
      { name: "busyLabel", type: "string" },
      { name: "onConfirm", type: "() => void" },
      { name: "onCancel", type: "() => void" },
    ],
    usage: `import { useConfirm } from "@/components/learn/use-confirm";

const { confirm, dialog } = useConfirm();

async function remove() {
  if (!(await confirm({ title: "Xoá bộ thẻ?", message: "Không hoàn tác được.", confirmLabel: "Xoá" }))) return;
  await fetch(\`/api/flashcards/decks/\${id}\`, { method: "DELETE" });
}

return <>{/* … */}{dialog}</>;`,
    notes: ["Mọi thao tác xoá / đặt lại phải hỏi qua đây, không dùng `window.confirm` (theo dõi ở trang Đồng bộ style)."],
  },
  {
    id: "use-confirm",
    group: "learn",
    name: "useConfirm",
    file: "components/learn/use-confirm.tsx",
    exports: ["useConfirm"],
    summary: "Hook dạng Promise bọc ConfirmDialog: `await confirm({...})` trả true/false.",
    demo: false,
    dataBound: "Xem demo ở mục ConfirmDialog (cùng hành vi).",
    usage: `const { confirm, dialog } = useConfirm();
const ok = await confirm({ title: "Đặt lại tiến độ?", message: "…", tone: "primary" });`,
  },
  {
    id: "ja-markup",
    group: "learn",
    name: "JaMarkup",
    file: "components/learn/furigana.tsx",
    exports: ["JaMarkup"],
    summary: "Hiển thị chữ Nhật có đánh dấu: `漢字[かんじ]` thành furigana, `{…}` tô mẫu ngữ pháp đang học.",
    demo: true,
    props: [
      { name: "text", type: "string" },
      { name: "showReading", type: "boolean", def: "true" },
      { name: "markClass", type: "string", def: '"font-bold text-[var(--primary)]"', note: "\"\" để không tô" },
      { name: "rtClass", type: "string", def: '"text-[var(--muted-foreground)]"' },
    ],
    usage: `import { JaMarkup } from "@/components/learn/furigana";

<JaMarkup text="雨[あめ]が{降[ふ]りそうだ}。" />`,
    notes: ["Không bao giờ in thẳng chuỗi thô có `[…]` hoặc `{…}` ra màn hình."],
  },
  {
    id: "furigana",
    group: "learn",
    name: "Furigana / SentenceFurigana",
    file: "components/learn/furigana.tsx",
    exports: ["Furigana", "SentenceFurigana"],
    summary: "Furigana đặt trên từng chữ Hán của một từ / một câu; cách đọc từng chữ tải từ API kanji.",
    demo: false,
    dataBound: "Gọi API cách đọc kanji khi hiển thị; xem ở thẻ từ vựng `/learn/vocab/study`.",
    props: [
      { name: "front", type: "string", note: "Furigana: mặt trước (từ tiếng Nhật)" },
      { name: "reading", type: "string", note: "Furigana: cách đọc cả từ" },
      { name: "text", type: "string", note: "SentenceFurigana: cả câu" },
    ],
    usage: `import { Furigana } from "@/components/learn/furigana";

<Furigana front="勉強" reading="べんきょう" />`,
  },
  {
    id: "han-viet-toggle",
    group: "learn",
    name: "HanVietToggle",
    file: "components/learn/card-tile.tsx",
    exports: ["HanVietToggle"],
    summary: "Nút dạng pill bật/tắt âm Hán Việt dưới chữ kanji (`aria-pressed`).",
    demo: true,
    props: [
      { name: "on", type: "boolean" },
      { name: "onToggle", type: "() => void" },
    ],
    usage: `import { HanVietToggle } from "@/components/learn/card-tile";

<HanVietToggle on={showHv} onToggle={() => setShowHv((v) => !v)} />`,
  },
  {
    id: "card-tile",
    group: "learn",
    name: "CardTile",
    file: "components/learn/card-tile.tsx",
    exports: ["CardTile"],
    summary: "Ô thẻ trong danh sách bộ thẻ: số thứ tự, mặt trước/sau, Hán Việt, tag, hàng nút thao tác, ô chọn.",
    demo: false,
    dataBound: "Hiển thị furigana (gọi API); xem ở trang bộ thẻ `/learn/vocab`.",
    props: [
      { name: "card", type: "TileCard" },
      { name: "index", type: "number" },
      { name: "showHanViet", type: "boolean" },
      { name: "actions", type: "ReactNode" },
      { name: "note", type: "ReactNode", note: "Dải dưới thẻ (cảnh báo nhập…)" },
      { name: "selected / onSelect", type: "boolean / (checked) => void", note: "Có onSelect thì hiện ô chọn" },
      { name: "onTagClick", type: "(tag: string) => void" },
    ],
    usage: `<CardTile card={card} index={i} showHanViet={showHv} actions={<EditButton id={card._id} />} />`,
  },
  {
    id: "mastery-legend",
    group: "learn",
    name: "MasteryLegend / masteryStyle",
    file: "components/learn/kanji-mastery.tsx",
    exports: ["MasteryLegend", "masteryStyle", "masteryLabel", "useKanjiMastery"],
    summary: "Chú thích màu mức nhớ Kanji; `masteryStyle` trả viền + nền mờ cho khung chữ đã học.",
    demo: true,
    props: [{ name: "className", type: "string", def: '"mt-3"' }],
    usage: `import { MasteryLegend, masteryStyle, useKanjiMastery } from "@/components/learn/kanji-mastery";

const mastery = useKanjiMastery(); // gọi /api/srs/kanji-mastery
<span className="rounded-lg border" style={masteryStyle(mastery, "日")}>日</span>
<MasteryLegend />`,
    notes: ["Màu mức nhớ định nghĩa một chỗ ở `lib/mastery.ts`; chỉ đổi màu khung, không đổi màu chữ."],
  },
  {
    id: "stroke-order",
    group: "learn",
    name: "StrokeOrder",
    file: "components/learn/stroke-order.tsx",
    exports: ["StrokeOrder"],
    summary: "Vẽ thứ tự nét chữ Kanji từ danh sách path SVG.",
    demo: false,
    dataBound: "Cần dữ liệu nét của chữ thật; xem ở chi tiết chữ `/learn/kanji`.",
    props: [{ name: "strokes", type: "string[]", note: "Mỗi phần tử là thuộc tính `d` của một nét" }],
    usage: `<StrokeOrder strokes={kanji.strokes} />`,
  },
  {
    id: "pillar-nav",
    group: "learn",
    name: "PillarNav",
    file: "components/learn/pillar-nav.tsx",
    exports: ["PillarNav", "PILLAR_NOUN"],
    summary: "Thanh 4 tab của một trụ cột (Bộ thẻ · Học mới · Ôn tập · Bài tập) cho Từ vựng / Ngữ pháp / Kanji.",
    demo: false,
    dataBound: "Đánh dấu tab theo đường dẫn hiện tại; xem ở `/learn/vocab`.",
    props: [{ name: "pillar", type: '"vocab" | "grammar" | "kanji"' }],
    usage: `<PillarNav pillar="grammar" />`,
  },
  {
    id: "pillar-progress",
    group: "learn",
    name: "PillarProgress / TodayStrip",
    file: "components/learn/pillar-progress.tsx",
    exports: ["PillarProgress"],
    summary: "Tiến độ học mới + số thẻ đến hạn của một trụ cột (TodayStrip: tóm tắt hôm nay).",
    demo: false,
    dataBound: "Đọc số liệu SRS của người học; xem ở `/learn`.",
    props: [
      { name: "pillar", type: "PillarId" },
      { name: "className", type: "string", def: '""' },
    ],
    usage: `<PillarProgress pillar="kanji" />`,
  },
  {
    id: "quota-note",
    group: "learn",
    name: "QuotaNote",
    file: "components/learn/quota-note.tsx",
    exports: ["QuotaNote"],
    summary: "Dòng nhắc hạn mức còn lại của một tính năng AI theo gói.",
    demo: false,
    dataBound: "Gọi API hạn mức khi hiển thị; xem ở các nút AI trong `/learn`.",
    props: [
      { name: "featureKey", type: "string" },
      { name: "nonce", type: "number", def: "0", note: "Tăng để tải lại sau mỗi lần dùng" },
    ],
    usage: `<QuotaNote featureKey="ai.example" nonce={uses} />`,
  },
  {
    id: "study-complete",
    group: "learn",
    name: "StudyComplete",
    file: "components/learn/study-complete.tsx",
    exports: ["StudyComplete"],
    summary: "Màn hoàn thành phiên học: vòng tiến độ, số thẻ theo mức chấm, nút học lại / về / đặt lại.",
    demo: false,
    dataBound: "Hiện ở cuối phiên học thật; xem bằng cách học hết một phiên `/learn/vocab/study`.",
    props: [
      { name: "total", type: "number" },
      { name: "reviews", type: "number" },
      { name: "grades", type: "GradeCounts" },
      { name: "resetting", type: "boolean" },
      { name: "onBack / onReset / onRestart", type: "() => void" },
      { name: "restartLabel", type: "string", def: '"Học lại phiên này"' },
    ],
    usage: `<StudyComplete total={20} reviews={12} grades={grades} resetting={false} onRestart={restart} />`,
  },
  {
    id: "example-fields",
    group: "learn",
    name: "ExampleFields",
    file: "components/learn/example-fields.tsx",
    exports: ["ExampleFields", "cleanExampleInputs", "MAX_EXAMPLES"],
    summary: "Nhóm ô nhập câu ví dụ (tối đa 10) trong form thẻ.",
    demo: false,
    dataBound: "Dùng trong form sửa thẻ; xem ở `/learn/vocab` → Sửa thẻ.",
    props: [
      { name: "value", type: "ExampleInput[]" },
      { name: "onChange", type: "(next: ExampleInput[]) => void" },
      { name: "autoSuggest", type: "boolean", def: "false" },
    ],
    usage: `<ExampleFields value={examples} onChange={setExamples} />
// khi lưu: cleanExampleInputs(examples)`,
  },
  {
    id: "image-field",
    group: "learn",
    name: "ImageField",
    file: "components/learn/image-field.tsx",
    exports: ["ImageField"],
    summary: "Chọn ảnh minh hoạ cho thẻ: tìm ảnh gợi ý, dán URL, ghi nguồn.",
    demo: false,
    dataBound: "Gọi API tìm ảnh; xem trong form sửa thẻ.",
    props: [
      { name: "term", type: "string", note: "Từ cần tìm ảnh" },
      { name: "image", type: "string" },
      { name: "credit", type: "string" },
      { name: "onChange", type: "(image: string, credit: string) => void" },
    ],
    usage: `<ImageField term={card.front} image={image} credit={credit} onChange={(i, c) => { setImage(i); setCredit(c); }} />`,
  },
  {
    id: "log-tabs",
    group: "learn",
    name: "LogTabs",
    file: "components/learn/log-tabs.tsx",
    exports: ["LogTabs", "logHref"],
    summary: "Tab chuyển giữa các nhật ký xử lý của một bộ thẻ (Hán Việt, cách đọc, ví dụ).",
    demo: false,
    dataBound: "Link theo id bộ thẻ; xem ở `/admin/decks/[id]/log`.",
    props: [
      { name: "root", type: "string" },
      { name: "deckId", type: "string" },
      { name: "active", type: '"hanViet" | "readingBack" | "examples"' },
    ],
    usage: `<LogTabs root="/admin/decks" deckId={id} active="examples" />`,
  },

  // ───────────── Admin ─────────────
  {
    id: "rich-input",
    group: "admin",
    name: "RichInput",
    file: "components/admin/rich-input.tsx",
    exports: ["RichInput", "pickFurigana"],
    summary: "Ô nhập có thanh định dạng (đậm, gạch chân, cỡ chữ) và thêm furigana cho chữ đang chọn.",
    demo: false,
    dataBound: "Thêm furigana gọi API cách đọc; xem ở soạn đề `/admin/exams`.",
    props: [
      { name: "value", type: "string" },
      { name: "onChange", type: "(v: string) => void" },
      { name: "multiline", type: "boolean", def: "true" },
      { name: "label", type: "string" },
      { name: "placeholder", type: "string" },
    ],
    usage: `import { RichInput } from "@/components/admin/rich-input";

<RichInput label="Câu hỏi" value={prompt} onChange={setPrompt} />`,
  },
  {
    id: "textbook-select",
    group: "admin",
    name: "TextbookSelect",
    file: "components/admin/textbook-select.tsx",
    exports: ["TextbookSelect", "textbookLabel"],
    summary: "Ô chọn giáo trình có gõ để lọc (datalist).",
    demo: false,
    dataBound: "Danh sách giáo trình do trang cha tải; xem ở `/admin/content`.",
    props: [
      { name: "id", type: "string" },
      { name: "value", type: "string" },
      { name: "options", type: "TextbookOption[] | null", note: "null khi đang tải" },
      { name: "onChange", type: "(id: string) => void" },
      { name: "className", type: "string" },
    ],
    usage: `<TextbookSelect id="tb" value={tb} options={textbooks} onChange={setTb} className="mt-1 w-full" />`,
  },
  {
    id: "ai-task-tabs",
    group: "admin",
    name: "AiTaskTabs",
    file: "components/admin/ai-task-tabs.tsx",
    exports: ["AiTaskTabs"],
    summary: "Tab chọn tác vụ AI, chia theo nhóm, dùng ở các màn dịch vụ AI.",
    demo: false,
    dataBound: "Gắn với danh sách tác vụ AI; xem ở `/admin/ai`.",
    props: [
      { name: "value", type: "OrderTask" },
      { name: "onChange", type: "(t: OrderTask) => void" },
      { name: "label", type: "string" },
      { name: "className", type: "string", def: '""' },
    ],
    usage: `<AiTaskTabs label="Tác vụ" value={task} onChange={setTask} />`,
  },

  // ───────────── Hiệu ứng (React Bits) ─────────────
  {
    id: "count-up",
    group: "motion",
    name: "CountUp",
    file: "components/reactbits/CountUp.tsx",
    exports: ["default"],
    summary: "Số chạy từ 0 tới giá trị — dùng cho ô thống kê ở tổng quan admin.",
    demo: true,
    props: [
      { name: "to", type: "number" },
      { name: "duration", type: "number", note: "giây" },
      { name: "separator", type: "string" },
    ],
    usage: `import CountUp from "@/components/reactbits/CountUp";

<CountUp to={1234} duration={1.2} separator="," />`,
    notes: ["Thư mục `components/reactbits/` là code copy từ React Bits: không lint, sửa ít nhất có thể."],
  },
  {
    id: "blur-text",
    group: "motion",
    name: "BlurText",
    file: "components/reactbits/BlurText.tsx",
    exports: ["default"],
    summary: "Chữ hiện dần từng từ/ký tự với hiệu ứng mờ → rõ.",
    demo: true,
    usage: `import BlurText from "@/components/reactbits/BlurText";

<BlurText text="Học tiếng Nhật mỗi ngày" />`,
  },
  {
    id: "fade-content",
    group: "motion",
    name: "FadeContent",
    file: "components/reactbits/FadeContent.tsx",
    exports: ["default"],
    summary: "Bọc nội dung để hiện dần khi cuộn tới.",
    demo: true,
    usage: `import FadeContent from "@/components/reactbits/FadeContent";

<FadeContent>{children}</FadeContent>`,
  },
  {
    id: "shiny-text",
    group: "motion",
    name: "ShinyText",
    file: "components/reactbits/ShinyText.tsx",
    exports: ["default"],
    summary: "Chữ có vệt sáng chạy ngang.",
    demo: true,
    usage: `import ShinyText from "@/components/reactbits/ShinyText";

<ShinyText text="Mới" />`,
  },
  {
    id: "spotlight-card",
    group: "motion",
    name: "SpotlightCard",
    file: "components/reactbits/SpotlightCard.tsx",
    exports: ["default"],
    summary: "Thẻ có quầng sáng đi theo con trỏ.",
    demo: true,
    usage: `import SpotlightCard from "@/components/reactbits/SpotlightCard";

<SpotlightCard className="rounded-2xl p-6">…</SpotlightCard>`,
  },
  {
    id: "star-border",
    group: "motion",
    name: "StarBorder",
    file: "components/reactbits/StarBorder.tsx",
    exports: ["default"],
    summary: "Viền có đốm sáng chạy quanh, thường bọc nút kêu gọi.",
    demo: true,
    usage: `import StarBorder from "@/components/reactbits/StarBorder";

<StarBorder as="button" type="button">Bắt đầu học</StarBorder>`,
  },

  // ───────────── Biểu đồ ─────────────
  {
    id: "task-bars-chart",
    group: "charts",
    name: "TaskBarsChart",
    file: "components/admin/eval-charts.tsx",
    exports: ["TaskBarsChart", "EVAL_VIZ_CSS", "seriesColor"],
    summary: "Biểu đồ cột SVG tự vẽ (không thư viện) cho điểm benchmark AI theo tác vụ; màu chuỗi `var(--s1…s6)`.",
    demo: false,
    dataBound: "Cần kết quả benchmark; xem ở `/admin/ai-eval`.",
    usage: `import { EVAL_VIZ_CSS, TaskBarsChart } from "@/components/admin/eval-charts";

<style>{EVAL_VIZ_CSS}</style>
<TaskBarsChart cands={cands} tasks={tasks} taskLabel={label} pass={60} />`,
  },
  {
    id: "mui-charts",
    group: "charts",
    name: "LevelLineChart / SpeedScatterChart",
    file: "components/admin/eval-mui-charts.tsx",
    exports: ["LevelLineChart", "SpeedScatterChart"],
    summary: "Biểu đồ đường và phân tán dùng MUI X Charts — nơi duy nhất dùng MUI; nạp bằng `next/dynamic`.",
    demo: false,
    dataBound: "Cần kết quả benchmark; xem ở `/admin/ai-eval`.",
    usage: `const LevelLineChart = dynamic(() => import("@/components/admin/eval-mui-charts").then((m) => m.LevelLineChart), { ssr: false });`,
    notes: ["MUI nặng: không import ở trang khác khi biểu đồ SVG tự vẽ là đủ."],
  },
  {
    id: "review-chart",
    group: "charts",
    name: "ReviewChart",
    file: "components/learn/review-chart.tsx",
    exports: ["ReviewChart"],
    summary: "Biểu đồ số lượt ôn theo ngày/tuần/tháng của người học, lọc theo trụ cột.",
    demo: false,
    dataBound: "Gọi API thống kê SRS; xem ở `/learn/vocab`.",
    props: [
      { name: "pillar", type: "PillarId", note: "Bỏ trống = cả 3 trụ cột" },
      { name: "range", type: "Range" },
      { name: "embedded / bare", type: "boolean" },
    ],
    usage: `<ReviewChart pillar="vocab" />`,
  },
];
