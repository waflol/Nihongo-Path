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

export type KitGroup = "primitives" | "flashcard" | "shared" | "learn" | "admin" | "motion" | "charts" | "shadowing";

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
  { id: "primitives", label: "Nguyên tố", desc: "Bộ primitive chuẩn hoá trong components/ui/: Button, Input/Field, Card, Badge, Tabs, Dialog, Notice, Stat, Progress, EmptyState." },
  { id: "flashcard", label: "Flashcard", desc: "Thẻ lật 3 loại (Từ vựng, Ngữ pháp, Kanji), thanh chấm điểm SRS, mặt thẻ, ô thẻ danh sách và form sửa thẻ." },
  { id: "shared", label: "Chung", desc: "Dùng ở mọi khu: giao diện sáng/tối, chữ định dạng, popup thu nhỏ." },
  { id: "learn", label: "Học", desc: "Khu học: cấp độ, chữ Nhật, hộp xác nhận, icon." },
  { id: "admin", label: "Admin", desc: "Ô nhập có furigana, chọn giáo trình, tab tác vụ AI." },
  { id: "motion", label: "Hiệu ứng", desc: "Component chuyển động copy từ React Bits (thư mục vendor, không lint). Hiện chỉ CountUp đang được dùng." },
  { id: "charts", label: "Biểu đồ", desc: "Biểu đồ SVG tự vẽ và MUI X Charts." },
  { id: "shadowing", label: "Shadowing", desc: "Kho video, trình phát, luyện nói, chép chính tả, phân tích ngữ pháp và trang quản trị bài shadowing." },
];

export const KIT_ENTRIES: KitEntry[] = [
  // ───────────── Nguyên tố (components/ui/) ─────────────
  {
    id: "ui-button",
    group: "primitives",
    name: "Button",
    file: "components/ui/button.tsx",
    exports: ["Button", "buttonClass"],
    summary: "Nút chuẩn hoá: 4 biến thể (primary, secondary, ghost, danger), 3 cỡ (sm, md, lg), pill, fullWidth, loading, icon trái/phải; có `href` thì render Next `Link`.",
    demo: true,
    props: [
      { name: "variant", type: '"primary" | "secondary" | "ghost" | "danger"', def: '"primary"' },
      { name: "size", type: '"sm" | "md" | "lg"', def: '"md"' },
      { name: "pill", type: "boolean", def: "false", note: "Bo tròn full" },
      { name: "fullWidth", type: "boolean", def: "false" },
      { name: "loading", type: "boolean", def: "false", note: "Hiện spinner và khoá bấm" },
      { name: "loadingLabel", type: "string", note: "Chữ thay thế khi loading" },
      { name: "href", type: "string", note: "Render Next Link thay vì button" },
    ],
    usage: `import { Button } from "@/components/ui";

<Button variant="primary" size="md" onClick={save}>Lưu thay đổi</Button>
<Button variant="danger" loading={busy} loadingLabel="Đang xoá…">Xoá</Button>
<Button variant="secondary" href="/learn">Về khu học</Button>`,
  },
  {
    id: "ui-field",
    group: "primitives",
    name: "Field / Input / Select / Textarea",
    file: "components/ui/field.tsx",
    exports: ["Field", "Input", "Select", "Textarea", "inputBaseClass"],
    summary: "Bộ ô nhập chuẩn: Field tự nối `htmlFor`, `aria-describedby` (gợi ý + lỗi), `aria-invalid`, dấu bắt buộc `*`; Input hỗ trợ `sm/md/lg`, `leading`, `trailing`.",
    demo: true,
    props: [
      { name: "Field.label", type: "ReactNode" },
      { name: "Field.labelRight", type: "ReactNode", note: "Ví dụ bộ đếm ký tự 12/100" },
      { name: "Field.hint", type: "ReactNode" },
      { name: "Field.error", type: "ReactNode", note: "Tự đặt aria-invalid cho control con" },
      { name: "Field.required", type: "boolean", def: "false" },
      { name: "Input.size", type: '"sm" | "md" | "lg"', def: '"md"' },
      { name: "Input.leading / trailing", type: "ReactNode", note: "Icon hoặc nút xoá nhanh" },
    ],
    usage: `import { Field, Input, Select, Textarea } from "@/components/ui";

<Field label="Từ vựng" required error={err} hint="Nhập chữ Hán hoặc hiragana.">
  <Input lang="ja" value={front} onChange={(e) => setFront(e.target.value)} />
</Field>
<Field label="Cấp độ">
  <Select value={level} onChange={(e) => setLevel(e.target.value)}>…</Select>
</Field>`,
    notes: ["Trên mobile < 640px, globals.css giữ font-size ≥ 16px để iOS Safari không tự zoom khi focus."],
  },
  {
    id: "ui-card",
    group: "primitives",
    name: "Card / CardHeader",
    file: "components/ui/card.tsx",
    exports: ["Card", "CardHeader"],
    summary: "Khung nội dung chuẩn `rounded-2xl border bg-[var(--background-1)]` với 4 mức padding và 3 tone.",
    demo: true,
    props: [
      { name: "padding", type: '"none" | "sm" | "md" | "lg"', def: '"md"' },
      { name: "tone", type: '"default" | "plain" | "interactive"', def: '"default"' },
    ],
    usage: `import { Card, CardHeader } from "@/components/ui";

<Card padding="md">
  <CardHeader title="Tiêu đề" description="Mô tả ngắn" actions={<Button size="sm">Sửa</Button>} />
</Card>`,
  },
  {
    id: "ui-badge",
    group: "primitives",
    name: "Badge",
    file: "components/ui/badge.tsx",
    exports: ["Badge"],
    summary: "Nhãn trạng thái dạng pill đạt tương phản WCAG AA ≥ 4.5:1 ở cả Sáng/Tối và 6 màu nhấn.",
    demo: true,
    props: [
      { name: "tone", type: '"neutral" | "primary" | "success" | "warning" | "danger"', def: '"neutral"' },
      { name: "dot", type: "boolean", def: "false" },
    ],
    usage: `import { Badge } from "@/components/ui";

<Badge tone="success" dot>Đã lưu</Badge>`,
  },
  {
    id: "ui-tabs",
    group: "primitives",
    name: "Tabs",
    file: "components/ui/tabs.tsx",
    exports: ["Tabs"],
    summary: "Thanh tab dạng pill hỗ trợ điều hướng bàn phím ← / → / Home / End và số đếm.",
    demo: true,
    props: [
      { name: "items", type: "TabItem<T>[]" },
      { name: "value", type: "T" },
      { name: "onChange", type: "(next: T) => void" },
    ],
    usage: `import { Tabs } from "@/components/ui";

<Tabs value={tab} onChange={setTab} items={[{ id: "all", label: "Tất cả", count: 12 }]} />`,
  },
  {
    id: "ui-dialog",
    group: "primitives",
    name: "Dialog",
    file: "components/ui/dialog.tsx",
    exports: ["Dialog"],
    summary: "Hộp thoại chuẩn: đóng bằng Esc/backdrop, bẫy focus Tab/Shift+Tab, focus `[data-autofocus]`, trả focus khi đóng.",
    demo: true,
    props: [
      { name: "open", type: "boolean" },
      { name: "onClose", type: "() => void" },
      { name: "title", type: "ReactNode" },
      { name: "description", type: "ReactNode" },
      { name: "size", type: '"sm" | "md" | "lg"', def: '"md"' },
      { name: "footer", type: "ReactNode" },
    ],
    usage: `import { Dialog, Button } from "@/components/ui";

<Dialog open={open} onClose={() => setOpen(false)} title="Chỉnh sửa" footer={<Button onClick={save}>Lưu</Button>}>
  …
</Dialog>`,
  },
  {
    id: "ui-notice",
    group: "primitives",
    name: "Notice",
    file: "components/ui/notice.tsx",
    exports: ["Notice"],
    summary: "Khối thông báo nội tuyến 4 mức (`info`, `success`, `warning`, `danger`) dùng token CSS.",
    demo: true,
    props: [
      { name: "tone", type: '"info" | "success" | "warning" | "danger"', def: '"info"' },
      { name: "title", type: "ReactNode" },
      { name: "actions", type: "ReactNode" },
    ],
    usage: `<Notice tone="warning" title="Lưu ý">Cần kiểm tra lại 3 thẻ.</Notice>`,
  },
  {
    id: "ui-stat",
    group: "primitives",
    name: "Stat",
    file: "components/ui/stat.tsx",
    exports: ["Stat"],
    summary: "Ô thống kê số liệu KPI chuẩn kèm nhãn xu hướng.",
    demo: true,
    props: [
      { name: "label", type: "ReactNode" },
      { name: "value", type: "ReactNode" },
      { name: "note", type: "ReactNode" },
      { name: "trend", type: "{ value: string; tone?: BadgeTone }" },
    ],
    usage: `<Stat label="Thẻ đã thuộc" value="1.284" trend={{ value: "+12%", tone: "success" }} />`,
  },
  {
    id: "ui-progress",
    group: "primitives",
    name: "Progress",
    file: "components/ui/progress.tsx",
    exports: ["Progress"],
    summary: "Thanh tiến độ `role=\"progressbar\"` hỗ trợ 4 màu token và 2 cỡ.",
    demo: true,
    props: [
      { name: "value", type: "number" },
      { name: "max", type: "number", def: "100" },
      { name: "label", type: "string" },
      { name: "showValue", type: "boolean", def: "false" },
      { name: "tone", type: '"primary" | "success" | "warning" | "danger"', def: '"primary"' },
    ],
    usage: `<Progress value={64} label="Tiến độ" showValue />`,
  },
  {
    id: "ui-empty-state",
    group: "primitives",
    name: "EmptyState",
    file: "components/ui/empty-state.tsx",
    exports: ["EmptyState"],
    summary: "Khung trạng thái rỗng nét đứt chuẩn kèm icon, mô tả và nút hành động.",
    demo: true,
    props: [
      { name: "title", type: "ReactNode" },
      { name: "description", type: "ReactNode" },
      { name: "icon", type: "ReactNode" },
      { name: "action", type: "ReactNode" },
    ],
    usage: `<EmptyState title="Chưa có thẻ" action={<Button>Tạo thẻ</Button>} />`,
  },

  // ───────────── Flashcard ─────────────
  {
    id: "ui-flashcard",
    group: "flashcard",
    name: "Flashcard / FlashcardGradeBar",
    file: "components/ui/flashcard.tsx",
    exports: ["Flashcard", "FlashcardGradeBar"],
    summary: "Thẻ lật học & ôn SRS thuần (hỗ trợ Từ vựng, Ngữ pháp, Kanji), phát âm tiếng Nhật cục bộ, lật bằng Space/Enter + thanh 4 nút chấm FSRS.",
    demo: true,
    props: [
      { name: "card", type: "FlashcardData", note: "kind: VOCAB | GRAMMAR | KANJI" },
      { name: "flipped", type: "boolean" },
      { name: "onFlip", type: "() => void" },
      { name: "startSide", type: '"front" | "back"', def: '"front"' },
      { name: "showReading / showHanViet / showExamples", type: "boolean", def: "true" },
      { name: "FlashcardGradeBar.onGrade", type: "(grade: FlashcardGrade) => void" },
      { name: "FlashcardGradeBar.intervals", type: "Partial<Record<FlashcardGrade, string>>" },
    ],
    usage: `import { Flashcard, FlashcardGradeBar } from "@/components/ui";

<Flashcard card={card} flipped={flipped} onFlip={() => setFlipped((f) => !f)} />
<FlashcardGradeBar onGrade={handleGrade} intervals={{ AGAIN: "10 phút", GOOD: "3 ngày" }} />`,
  },
  {
    id: "grammar-card-faces",
    group: "flashcard",
    name: "GrammarFront / GrammarBack",
    file: "components/learn/grammar-card-faces.tsx",
    exports: ["GrammarFront", "GrammarBack"],
    summary: "Hai mặt thẻ ngữ pháp: mẫu câu có furigana ở mặt trước; nghĩa, cách dùng, giải thích trọng tâm, lưu ý và ví dụ ở mặt sau.",
    demo: true,
    props: [
      { name: "GrammarFront.pattern", type: "string" },
      { name: "GrammarFront.showReading", type: "boolean" },
      { name: "GrammarBack.meaning", type: "string" },
      { name: "GrammarBack.detail", type: "GrammarCardDetail" },
      { name: "GrammarBack.examples", type: "ReactNode" },
    ],
    usage: `import { GrammarFront, GrammarBack } from "@/components/learn/grammar-card-faces";

<GrammarFront pattern="〜{そうだ}" showReading />`,
  },
  {
    id: "kanji-card-faces",
    group: "flashcard",
    name: "KanjiFront / KanjiBack",
    file: "components/learn/kanji-card-faces.tsx",
    exports: ["KanjiFront", "KanjiBack", "splitKanjiReadings", "kanjiSpeechText"],
    summary: "Hai mặt thẻ Kanji: chữ Hán lớn ở mặt trước; âm Hán Việt, âm On (katakana) và âm Kun (hiragana) ở mặt sau.",
    demo: true,
    props: [
      { name: "KanjiFront.char", type: "string" },
      { name: "KanjiBack.hanViet", type: "string" },
      { name: "KanjiBack.reading", type: "string" },
    ],
    usage: `import { KanjiFront, KanjiBack } from "@/components/learn/kanji-card-faces";

<KanjiFront char="学" />
<KanjiBack hanViet="HỌC" reading="ガク · まな.ぶ" />`,
  },
  {
    id: "pos-chips",
    group: "flashcard",
    name: "PosChips / PosChip",
    file: "components/learn/reading-fields.tsx",
    exports: ["PosChips", "PosChip", "POS_LABEL", "displayFront"],
    summary: "Nhãn màu từ loại trên thẻ từ vựng (Động từ, Danh từ, + する, Tính từ い/な, Trạng từ, Cụm từ).",
    demo: true,
    props: [
      { name: "pos", type: "string" },
      { name: "parts", type: "string[]" },
    ],
    usage: `import { PosChips } from "@/components/learn/reading-fields";

<PosChips pos="noun" parts={["noun", "noun-suru"]} />`,
  },
  {
    id: "flash-demo",
    group: "flashcard",
    name: "FlashDemo",
    file: "components/home/flash-demo.tsx",
    exports: ["FlashDemo"],
    summary: "Hộp thử lật và chấm thẻ nhanh trên trang chủ (nền giấy kẻ ô genkō yōshi, xếp chồng thẻ).",
    demo: true,
    usage: `import { FlashDemo } from "@/components/home/flash-demo";

<FlashDemo />`,
  },
  {
    id: "study-session",
    group: "flashcard",
    name: "StudySession",
    file: "components/learn/study-session.tsx",
    exports: ["StudySession"],
    summary: "Màn hình phiên học/ôn tập SRS đầy đủ (đang dùng ở 6 trang `/learn/{vocab,grammar,kanji}/{study,review}`): hàng đợi FSRS, lật thẻ, phím tắt 0–3/Space/←→, đồng bộ batch.",
    demo: false,
    dataBound: "Đọc hàng đợi SRS từ API `/api/srs/queue/*`; xem demo phần hiển thị ở mục `Flashcard` phía trên hoặc vào `/learn/vocab/study`.",
    props: [
      { name: "mode", type: '"learn" | "review"' },
      { name: "kind", type: '"GRAMMAR" | "KANJI"', note: "Bỏ trống = từ vựng" },
    ],
    usage: `import { StudySession } from "@/components/learn/study-session";

<StudySession mode="learn" />`,
  },
  {
    id: "card-edit-form",
    group: "flashcard",
    name: "CardEditForm",
    file: "components/learn/card-edit-form.tsx",
    exports: ["CardEditForm"],
    summary: "Form sửa thẻ từ vựng (mặt trước/sau, hiragana, từ loại, ảnh, ví dụ, tags) gửi `PATCH /api/flashcards/cards/:id`.",
    demo: false,
    dataBound: "Gọi API cập nhật thẻ và xác nhận qua `useConfirm`; xem ở trang bộ thẻ `/learn/vocab`.",
    usage: `<CardEditForm card={card} onSaved={reload} onCancel={close} onError={setErr} />`,
  },
  {
    id: "card-feedback-dialog",
    group: "flashcard",
    name: "CardFeedbackDialog",
    file: "components/learn/card-feedback-dialog.tsx",
    exports: ["CardFeedbackDialog"],
    summary: "Hộp thoại báo lỗi thẻ trong phiên học, gửi phản hồi tới `POST /api/feedback`.",
    demo: false,
    dataBound: "Gửi phản hồi tới API; xem khi bấm nút cờ trên thẻ ở `/learn/vocab/study`.",
    usage: `<CardFeedbackDialog cardId={card.id} front={card.front} back={card.back} onClose={close} />`,
  },
  {
    id: "reading-fields",
    group: "flashcard",
    name: "ReadingFields",
    file: "components/learn/reading-fields.tsx",
    exports: ["ReadingFields", "buildParts"],
    summary: "Nhóm ô nhập hiragana và từ loại có tự gợi ý từ API `/api/flashcards/reading`.",
    demo: false,
    dataBound: "Gọi API phân tích cách đọc khi gõ mặt trước; xem trong form thêm/sửa thẻ.",
    usage: `<ReadingFields front={front} reading={reading} partOfSpeech={pos} onReading={setReading} onPartOfSpeech={setPos} />`,
  },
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
    group: "flashcard",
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
    group: "flashcard",
    name: "CardTile",
    file: "components/learn/card-tile.tsx",
    exports: ["CardTile"],
    summary: "Ô thẻ trong danh sách bộ thẻ: số thứ tự, mặt trước/sau, Hán Việt, tag, hàng nút thao tác, ô chọn.",
    demo: true,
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
    notes: ["Truyền `front` dạng `勉[べん]強[きょう]` khi muốn hiển thị furigana tĩnh không gọi API."],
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
    id: "pillar-hero",
    group: "learn",
    name: "PillarHero",
    file: "components/learn/pillar-hero.tsx",
    exports: ["PillarHero"],
    summary: "Banner đầu trang của một trụ cột: tên, mô tả, nút chính và chữ Hán lớn làm nền.",
    demo: false,
    dataBound: "Chỉ nhận chữ và liên kết; xem ở `/learn/kanji` và `/learn/vocab`.",
    props: [
      { name: "kanji", type: "string" },
      { name: "color", type: "string", note: "Màu nhấn của trụ cột" },
      { name: "eyebrow", type: "string" },
      { name: "title", type: "string" },
      { name: "desc", type: "string" },
      { name: "actions", type: "{ href, label }[]", def: "[]", note: "Nút đầu là nút chính" },
    ],
    usage: `<PillarHero kanji="漢" color="#f43f5e" eyebrow="漢字" title="Kanji" desc="…" />`,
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
    group: "flashcard",
    name: "StudyComplete",
    file: "components/learn/study-complete.tsx",
    exports: ["StudyComplete"],
    summary: "Màn hoàn thành phiên học: vòng tiến độ, số thẻ theo mức chấm, nút học lại / về / đặt lại.",
    demo: true,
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
  // ───────────── Shadowing ─────────────
  {
    id: "shadow-icon",
    group: "shadowing",
    name: "ShadowIcon",
    file: "components/learn/shadowing-ui.tsx",
    exports: ["ShadowIcon"],
    summary: "Bộ icon SVG của các màn shadowing, dùng màu chữ hiện tại.",
    demo: true,
    usage: "<ShadowIcon name=\"play\" className=\"size-4\" />",
  },
  {
    id: "shadow-filter-chips",
    group: "shadowing",
    name: "FilterChips",
    file: "components/learn/shadowing-ui.tsx",
    exports: ["FilterChips"],
    summary: "Hàng lọc chọn một (cấp độ, chủ đề), cuộn ngang trên màn hẹp, có thể kèm số lượng.",
    demo: true,
    usage: "<FilterChips label=\"Cấp độ\" value={level} onChange={setLevel} options={options} />",
  },
  {
    id: "shadow-progress",
    group: "shadowing",
    name: "ProgressLine",
    file: "components/learn/shadowing-ui.tsx",
    exports: ["ProgressLine"],
    summary: "Thanh tiến độ một bài kèm chú thích, có role progressbar.",
    demo: true,
    usage: "<ProgressLine done={12} total={40} label=\"Đã luyện 12/40 câu\" />",
  },
  {
    id: "shadow-skeletons",
    group: "shadowing",
    name: "CardSkeletons",
    file: "components/learn/shadowing-ui.tsx",
    exports: ["CardSkeletons"],
    summary: "Khung chờ cùng hình dạng thẻ bài để trang không giật khi tải xong.",
    demo: true,
    usage: "<CardSkeletons count={6} />",
  },
  {
    id: "shadow-lesson-card",
    group: "shadowing",
    name: "LessonCard",
    file: "components/learn/shadowing-lesson-card.tsx",
    exports: ["LessonCard"],
    summary: "Thẻ video trong kho: ảnh, cấp độ, chủ đề, gói yêu cầu / khoá, tiến độ.",
    demo: true,
    usage: "<LessonCard lesson={lesson} />",
  },
  {
    id: "shadow-featured",
    group: "shadowing",
    name: "FeaturedLesson",
    file: "components/learn/shadowing-lesson-card.tsx",
    exports: ["FeaturedLesson"],
    summary: "Thẻ lớn đầu kho: bài đang học dở hoặc gợi ý.",
    demo: true,
    usage: "<FeaturedLesson lesson={lesson} eyebrow=\"Tiếp tục học\" />",
  },
  {
    id: "shadow-lesson-face",
    group: "shadowing",
    name: "LessonFace",
    file: "components/learn/shadowing-lesson-card.tsx",
    exports: ["LessonFace"],
    summary: "Mặt ảnh của một bài (thumbnail YouTube hoặc nền theo nguồn) với nhãn và thời lượng.",
    demo: true,
    usage: "<LessonFace kind=\"youtube\" youtubeId={id} level=\"N3\" topic=\"daily\" segmentCount={120} />",
  },
  {
    id: "shadow-library-tabs",
    group: "shadowing",
    name: "LibraryTabs",
    file: "components/learn/shadowing-library-tabs.tsx",
    exports: ["LibraryTabs"],
    summary: "Chuyển giữa Đang học, Playlist và Video của tôi.",
    demo: true,
    usage: "<LibraryTabs current=\"library\" />",
  },
  {
    id: "shadow-mode-tabs",
    group: "shadowing",
    name: "ShadowingModeTabs",
    file: "components/learn/shadowing-mode-tabs.tsx",
    exports: ["ShadowingModeTabs"],
    summary: "Ba chế độ của một bài: Nghe theo, Luyện nói, Chép chính tả.",
    demo: true,
    usage: "<ShadowingModeTabs base={`/learn/shadowing/${id}`} mode=\"listen\" />",
  },
  {
    id: "shadow-header",
    group: "shadowing",
    name: "ShadowingHeader",
    file: "components/learn/shadowing-header.tsx",
    exports: ["ShadowingHeader"],
    summary: "Đầu trang gọn dùng chung cho mọi chế độ của bài.",
    demo: true,
    usage: "<ShadowingHeader lesson={lesson} tabs={tabs} />",
  },
  {
    id: "shadow-settings",
    group: "shadowing",
    name: "SettingsPanel",
    file: "components/learn/shadowing-settings.tsx",
    exports: ["SettingsPanel", "Group"],
    summary: "Bảng cài đặt trình phát (nền tối cố định như khung video): phụ đề, màu, cỡ chữ, tốc độ, lặp, tự dừng.",
    demo: true,
    usage: "<SettingsPanel prefs={prefs} onChange={update} />",
  },
  {
    id: "shadow-subtitle",
    group: "shadowing",
    name: "SubtitleLine",
    file: "components/learn/shadowing-subtitle.tsx",
    exports: ["SubtitleLine"],
    summary: "Câu tiếng Nhật tách cụm từ, mỗi từ bấm để tra; có furigana.",
    demo: true,
    usage: "<SubtitleLine text={s.text} chunks={chunks} furigana onPick={lookUp} />",
  },
  {
    id: "shadow-word-card",
    group: "shadowing",
    name: "WordCard",
    file: "components/learn/shadowing-subtitle.tsx",
    exports: ["WordCard"],
    summary: "Thẻ tra từ nổi: cách đọc, Hán Việt, loại từ, nghĩa.",
    demo: false,
    dataBound: "Gọi API từ điển; xem khi bấm một từ ở /learn/shadowing/[id].",
    usage: "<WordCard chunk={picked} onClose={close} />",
  },
  {
    id: "shadow-grammar",
    group: "shadowing",
    name: "SentenceGrammarPanel",
    file: "components/learn/shadowing-grammar.tsx",
    exports: ["SentenceGrammarPanel"],
    summary: "Tab Ngữ pháp: sơ đồ câu, điểm ngữ pháp, nói tắt, đối chiếu kho.",
    demo: false,
    dataBound: "Gọi API ngữ pháp và AI; xem ở tab Ngữ pháp của một bài.",
    usage: "<SentenceGrammarPanel lessonId={id} idx={i} sentence={text} onAnalyse={pause} />",
  },
  {
    id: "shadow-media",
    group: "shadowing",
    name: "LessonMedia",
    file: "components/learn/shadowing-media.tsx",
    exports: ["LessonMedia"],
    summary: "Âm thanh hoặc trình nhúng YouTube với cùng giao diện điều khiển MediaLike.",
    demo: false,
    dataBound: "Cần file âm thanh hoặc video YouTube thật.",
    usage: "<LessonMedia source={lesson.source} mediaRef={ref} controls={false} />",
  },
  {
    id: "shadow-library",
    group: "shadowing",
    name: "ShadowingLibrary",
    file: "components/learn/shadowing-library.tsx",
    exports: ["ShadowingLibrary"],
    summary: "Trang Cộng đồng: video mới, playlist chọn sẵn, tìm kiếm, lọc cấp độ và chủ đề.",
    demo: false,
    dataBound: "Gọi API; xem ở /community.",
    usage: "<ShadowingLibrary accountLevel=\"N4\" />",
  },
  {
    id: "shadow-mine",
    group: "shadowing",
    name: "ShadowingMine",
    file: "components/learn/shadowing-mine.tsx",
    exports: ["ShadowingMine"],
    summary: "Video của tôi: dán link, AI chép lời theo hạn mức gói.",
    demo: false,
    dataBound: "Gọi API; xem ở /learn/shadowing/mine.",
    usage: "<ShadowingMine />",
  },
  {
    id: "shadow-player",
    group: "shadowing",
    name: "ShadowingPlayer",
    file: "components/learn/shadowing-player.tsx",
    exports: ["ShadowingPlayer"],
    summary: "Trình phát Nghe theo: phụ đề, điều khiển, hội thoại, từ, ngữ pháp.",
    demo: false,
    dataBound: "Cần bài thật; xem ở /learn/shadowing/[id].",
    usage: "<ShadowingPlayer lesson={lesson} intro={tabs} />",
  },
  {
    id: "shadow-transcript-card",
    group: "shadowing",
    name: "TranscriptJobCard",
    file: "components/transcript-job-card.tsx",
    exports: ["TranscriptJobCard"],
    summary: "Popup tiến độ tạo transcript bằng AI: %, đoạn đang chép, thời gian chạy, log, thu nhỏ.",
    demo: true,
    usage: "<TranscriptJobCard status=\"running\" name={title} done={1} total={5} message={msg} onMinimize={min} />",
  },
  {
    id: "shadow-transcript-tracker",
    group: "shadowing",
    name: "TranscriptTracker",
    file: "components/transcript-tracker.tsx",
    exports: ["TranscriptTracker"],
    summary: "Gắn ở layout gốc: hiện popup cho lượt chép của admin và video của người học, hỏi xác nhận khi dừng.",
    demo: false,
    dataBound: "Cần một lượt chép đang chạy; xem ở /admin/shadowing hoặc /learn/shadowing/mine.",
    usage: "<TranscriptTracker />",
  },
  {
    id: "shadow-playlist-card",
    group: "shadowing",
    name: "PlaylistCard",
    file: "components/learn/shadowing-playlist-card.tsx",
    exports: ["PlaylistCard", "PlaylistRow"],
    summary: "Thẻ playlist dạng chồng thẻ, ảnh bìa và số video.",
    demo: true,
    usage: "<PlaylistCard playlist={p} />",
  },
  {
    id: "shadow-playlist-row",
    group: "shadowing",
    name: "PlaylistRow",
    file: "components/learn/shadowing-playlist-row.tsx",
    exports: ["PlaylistRow"],
    summary: "Một video trong playlist: thứ tự, tiến độ, chuyển lên xuống, bỏ.",
    demo: true,
    usage: "<PlaylistRow lesson={l} index={0} playlistId={id} />",
  },
  {
    id: "shadow-playlist-bar",
    group: "shadowing",
    name: "PlaylistBar",
    file: "components/learn/shadowing-playlist-bar.tsx",
    exports: ["PlaylistBar"],
    summary: "Đang học theo playlist: vị trí, video trước và sau.",
    demo: true,
    usage: "<PlaylistBar playlist={p} lessonId={id} mode={mode} />",
  },
  {
    id: "shadow-add-to-playlist",
    group: "shadowing",
    name: "AddToPlaylist",
    file: "components/learn/shadowing-add-to-playlist.tsx",
    exports: ["AddToPlaylist"],
    summary: "Nút Playlist trên bài: đánh dấu playlist chứa bài hoặc tạo mới.",
    demo: false,
    dataBound: "Gọi API playlist; mở một bài shadowing để xem.",
    usage: "<AddToPlaylist lessonId={id} />",
  },
  {
    id: "shadow-playlists",
    group: "shadowing",
    name: "ShadowingPlaylists",
    file: "components/learn/shadowing-playlists.tsx",
    exports: ["ShadowingPlaylists"],
    summary: "Trang playlist: công khai và của tôi, tạo mới.",
    demo: false,
    dataBound: "Xem ở /learn/shadowing/playlists.",
    usage: "<ShadowingPlaylists />",
  },
  {
    id: "shadow-playlist-detail",
    group: "shadowing",
    name: "ShadowingPlaylistDetail",
    file: "components/learn/shadowing-playlist-detail.tsx",
    exports: ["ShadowingPlaylistDetail"],
    summary: "Trang một playlist: học tiếp, đổi tên, sắp xếp, xoá.",
    demo: false,
    dataBound: "Cần playlist thật; xem ở /learn/shadowing/playlists/[id].",
    usage: "<ShadowingPlaylistDetail id={id} />",
  },
  {
    id: "shadow-home",
    group: "shadowing",
    name: "ShadowingHome",
    file: "components/learn/shadowing-home.tsx",
    exports: ["ShadowingHome"],
    summary: "Trang Đang học: số liệu luyện tập, học tiếp, video xem gần đây.",
    demo: false,
    dataBound: "Gọi API; xem ở /learn/shadowing.",
    usage: "<ShadowingHome />",
  },
  {
    id: "shadow-stats",
    group: "shadowing",
    name: "PracticeStats",
    file: "components/learn/shadowing-stats.tsx",
    exports: ["PracticeStats"],
    summary: "Ba con số luyện shadowing: video đã học, câu đã luyện, video học xong.",
    demo: true,
    usage: "<PracticeStats videos={3} sentences={40} finished={1} />",
  },
  {
    id: "shadow-admin-tabs",
    group: "shadowing",
    name: "ShadowingAdminTabs",
    file: "components/admin/shadowing-admin-tabs.tsx",
    exports: ["ShadowingAdminTabs"],
    summary: "Hai tab của mục admin Bài shadowing: Bài học và Playlist cộng đồng.",
    demo: true,
    usage: '<ShadowingAdminTabs current="lessons" />',
  },
  {
    id: "shadow-community-console",
    group: "shadowing",
    name: "CommunityPlaylistsConsole",
    file: "components/admin/community-playlists-console.tsx",
    exports: ["CommunityPlaylistsConsole"],
    summary: "Admin quản lý playlist cộng đồng: tạo, đổi tên, thêm video, sắp xếp, xoá.",
    demo: false,
    dataBound: "Gọi API; xem ở /admin/shadowing/playlists.",
    usage: "<CommunityPlaylistsConsole />",
  },
  {
    id: "shadow-practice-coach",
    group: "shadowing",
    name: "PracticeCoach",
    file: "components/learn/shadowing-coach.tsx",
    exports: ["PracticeCoach"],
    summary: "Lộ trình 5 bước luyện một câu, có giải thích và nút sang bước tiếp.",
    demo: true,
    usage: "<PracticeCoach step={step} onStep={pickStep} onNextSentence={next} />",
  },
  {
    id: "shadow-sentence-navigator",
    group: "shadowing",
    name: "SentenceNavigator",
    file: "components/learn/shadowing-coach.tsx",
    exports: ["SentenceNavigator"],
    summary: "Tiến độ, vài số câu quanh lượt đang học và ô nhảy tới câu bất kỳ.",
    demo: true,
    usage: "<SentenceNavigator total={n} from={from} to={to} practiced={set} onGo={goTurn} />",
  },
  {
    id: "shadow-practice",
    group: "shadowing",
    name: "ShadowingPracticeMode",
    file: "components/learn/shadowing-practice.tsx",
    exports: ["ShadowingPracticeMode"],
    summary: "Luyện nói từng lượt 1–5 câu, ghi âm chỉ trên máy.",
    demo: false,
    dataBound: "Cần bài thật và micro; xem ở ?mode=practice.",
    usage: "<ShadowingPracticeMode lesson={lesson} tabs={tabs} />",
  },
  {
    id: "shadow-dictation",
    group: "shadowing",
    name: "ShadowingDictation",
    file: "components/learn/shadowing-dictation.tsx",
    exports: ["ShadowingDictation"],
    summary: "Chép chính tả: nghe, gõ, chấm từng ký tự, gợi ý từng từ.",
    demo: false,
    dataBound: "Cần bài thật; xem ở ?mode=dictation.",
    usage: "<ShadowingDictation lesson={lesson} tabs={tabs} />",
  },
  {
    id: "shadow-cards",
    group: "shadowing",
    name: "ShadowingCardsLesson",
    file: "components/learn/shadowing-cards.tsx",
    exports: ["ShadowingCardsLesson"],
    summary: "Bài sinh từ câu ví dụ trong bộ thẻ của người học.",
    demo: false,
    dataBound: "Đọc bộ thẻ của người dùng; xem ở /learn/shadowing/cards.",
    usage: "<ShadowingCardsLesson mode=\"listen\" />",
  },
  {
    id: "shadow-admin",
    group: "shadowing",
    name: "ShadowingAdminConsole",
    file: "components/admin/shadowing-console.tsx",
    exports: ["ShadowingAdminConsole"],
    summary: "Quản trị kho video: phân loại, gói được xem, transcript AI, soạn câu.",
    demo: false,
    dataBound: "Trang quản trị; xem ở /admin/shadowing.",
    usage: "<ShadowingAdminConsole />",
  },
];
