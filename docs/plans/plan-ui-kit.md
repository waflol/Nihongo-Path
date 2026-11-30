# Plan — Thư viện giao diện trong admin (`/admin/ui-kit`)

> **Ngày lập:** 30/11/2026. **Trạng thái:** Chờ triển khai. **Ticket:** NP-117 → NP-120 (ngoài checklist gốc).
> **Mục tiêu:** Thêm một khu trong admin liệt kê **mọi component và style đang dùng** trên Nihongo Path: xem trực tiếp, cách dùng (props + đoạn code mẫu) và quy tắc style (token, bo góc, khoảng cách, chuyển động). Khu này dùng như **mẫu dự án (template)**: người làm màn mới hoặc dự án mới copy đúng component và token từ đây, không phải đi tìm trong 210 file.

---

## 1. Hiện trạng (đo ngày 30/11/2026, `apps/ui`)

| Chỉ số | Giá trị | Ý nghĩa |
|---|---:|---|
| File `.tsx` trong `app/` + `components/` | 210 | Không có danh mục nào; muốn tìm component phải grep |
| Thư mục `components/ui/` | **không có** | `components.json` đã khai alias `@/components/ui` nhưng chưa có primitive nào |
| Nút chính (`bg-[var(--primary)]`) viết tay | 67 chỗ | 4 kiểu bo góc: `rounded-lg` 34 · `rounded-xl` 23 · `rounded-full` 15 · `rounded-2xl` 1; có chỗ dùng `text-white` thay `--primary-foreground` |
| Khung thẻ `rounded-2xl border bg-[var(--background-1\|card)]` | 92 chỗ | Mẫu thẻ thống nhất nhất, nên lấy làm chuẩn |
| Màu trạng thái viết cứng (`emerald/amber/red/sky…-NNN`) | 198 chỗ | Chưa có token `--success` / `--warning`; dark mode phải sửa từng chỗ |
| File tự cài hộp thoại (`role="dialog"`/`<dialog>`) | 7 | `ConfirmDialog` đã đúng chuẩn (Esc, bấm nền, focus vào Huỷ) nhưng chưa được dùng lại |

**Nguồn style hiện có** (ghi để trang ui-kit trỏ đúng chỗ):

- `app/themes/theme.css` — token thô: thang `--primary-50…950`, bề mặt (`--background(-1,-2)`, `--surface(-1,-2)`, `--card`, `--layer-hover`), chữ (`--foreground`, `--muted-foreground(-1,-2)`), viền, `--destructive`; khối tối `:root[data-theme="dark"]`; 6 bảng màu nhấn `data-accent` (Chàm mặc định, Sakura, Matcha, Ukiyo, Kitsune, Fuji).
- `app/globals.css` — `@custom-variant dark`, `@theme inline` (font Geist), chuyển động (`animate-card-in/out`, `stage-*`, `exam-seal`), lớp riêng từng khu (`legal-*`, `exam-desk`/`exam-ja`, `learn-tile`, `[data-learn]` ghi đè màu sáng), quy tắc input ≥16px trên điện thoại, `fit-screen`.
- `components/theme-toggle.tsx` — `ThemeToggle`, `AccentPicker`, `themeInitScript` (chống nháy khi tải).
- `components/learn/icons.tsx` — bộ icon nét 24px, không phụ thuộc thư viện icon.

**Component có thể đưa vào danh mục** (đã rà export):

| Nhóm | Component (file) |
|---|---|
| Chung | `ThemeToggle`, `AccentPicker` (`theme-toggle.tsx`) · `FormattedText`, `PassageText` (`rich-text.tsx`) · `StarSentence` (`star-sentence.tsx`) · `MiniPopup`, `MinimizeButton` (`progress-popup.tsx`) · `FitScreen` · `SiteHeader`, `SiteFooter` (chỉ mô tả) |
| Học | `Icon` · `LevelBadge`, `LevelSelect` · `CategoryChip`, `CategoryFilter` · `ConfirmDialog` + `useConfirm` · `Furigana`, `JaMarkup`, `SentenceFurigana` · `PillarNav` · `CardTile`, `HanVietToggle` · `MasteryLegend` + `masteryStyle` · `StrokeOrder` · `ReviewChart` · `StudyComplete` · `ExampleFields` · `ReadingFields` · `ImageField` · `LogTabs` |
| Học — gắn dữ liệu (chỉ mô tả) | `TodayStrip`, `PillarProgress`, `QuotaNote` (gọi API khi mount) |
| Admin | `RichInput` + `FuriganaPopover` · `TextbookSelect` · `AiTaskTabs` · `TaskBarsChart` (+ `EVAL_VIZ_CSS`) · `LevelLineChart`, `SpeedScatterChart` (MUI X Charts) |
| Hiệu ứng (`components/reactbits/`) | `BlurText`, `CountUp`, `FadeContent`, `ShinyText`, `SpotlightCard`, `StarBorder` |
| Lớp CSS | `animate-card-in/out`, `stage-*`, `legal-*`, `exam-desk`/`exam-ja`/`exam-seal`, `learn-tile(-featured)`, `fit-screen(-lg)` |

---

## 2. Quyết định (đề xuất, chủ sản phẩm có thể đổi)

1. **Đường dẫn & quyền:** `/admin/ui-kit` (tổng quan) và `/admin/ui-kit/[group]` (từng nhóm). Nằm trong `app/admin/(panel)/` nên dùng lại `AdminGate` của layout: ADMIN và SUPER_ADMIN đều xem được. Chỉ đọc, **không thêm endpoint API nào** (không ảnh hưởng rà quyền NP-504). `robots: noindex`.
2. **Tách trang theo nhóm** thay vì một trang dài: dev server Turbopack chỉ biên dịch nhóm đang mở; MUI X Charts và reactbits (mỗi file 300–650 dòng) chỉ tải ở nhóm của chúng (`next/dynamic`). Lý do: VPS 4 GB RAM, không swap.
3. **Danh mục là dữ liệu** (`components/admin/ui-kit/registry.ts`): mỗi mục khai `id`, `group`, `name`, `file`, `exports`, `summary`, `live`, `props`, `usage` (đoạn code mẫu), `notes`. File chỉ chứa dữ liệu thuần, không import React, chỉ dùng cú pháp TS xoá được → Node 22 (đang chạy 22.23) đọc trực tiếp bằng type stripping cho script kiểm tra ở NP-120.
4. **Bản xem trực tiếp không được có tác dụng phụ:** chỉ demo component nhận props thuần, dùng dữ liệu mẫu cố định. Component tự gọi API khi mount (`TodayStrip`, `PillarProgress`, `QuotaNote`, `TextbookSelect`…) đặt `live: false`: hiện file, props, nơi xem thật, không render.
5. **Sáng/tối & màu nhấn:** thanh công cụ của ui-kit đặt `ThemeToggle` + `AccentPicker` (đổi toàn trang, như người dùng thật). **Không** sửa selector `:root[data-theme="dark"]` trong `theme.css` để làm khung xem tối cục bộ (sẽ ảnh hưởng toàn site). Xem cạnh nhau sáng/tối để sau nếu cần.
6. **Khung hẹp chỉ để xem co giãn:** nút 375 / 768 / đầy đủ đổi `max-width` khung xem. Breakpoint Tailwind (`sm:`/`md:`) theo viewport nên **không** đổi bố cục trong khung hẹp; trang ghi rõ điều này và hướng dẫn kiểm điện thoại thật bằng DevTools 375 px.
7. **Primitive mới chuẩn hoá theo mẫu phổ biến nhất**, không tự nghĩ style mới: nút `rounded-lg` (34/67), thẻ `rounded-2xl border bg-[var(--background-1)]` (92 chỗ), chip/pill `rounded-full`, hộp thoại theo hành vi của `ConfirmDialog`. Thêm token `--success`, `--warning` (+ `-foreground`) cho sáng/tối thay màu viết cứng. Ghép class bằng helper nhỏ `lib/cx.ts`, **không** thêm `clsx`/`tailwind-merge`.
8. **Không chuyển đổi hàng loạt** 67 nút / 92 thẻ cũ sang primitive trong đợt này (working tree đang có nhiều thay đổi chưa commit, đụng nhiều file dễ xung đột). Code mới dùng primitive; file cũ đổi dần khi có việc chạm tới.

---

## 3. Cấu trúc trang

### 3.1. Tổng quan `/admin/ui-kit`

- Tiêu đề + mô tả mục đích; ô tìm theo tên component / file (lọc phía client trên registry).
- Lưới các nhóm: **Nền tảng** (token) · **Nguyên tố** (primitive `components/ui/`) · **Chung** · **Học** · **Admin** · **Hiệu ứng** · **Biểu đồ** · **Lớp CSS**; mỗi ô có số mục.
- **Nguyên tắc dùng** (ngắn): luôn dùng biến CSS, không mã hex; dark mode qua `data-theme`; icon từ `Icon`; chữ Nhật qua `Furigana`/`JaMarkup`; xoá/đặt lại phải qua `ConfirmDialog` (không `window.confirm`); `focus-visible:outline-[var(--primary-focus)]`; input ≥16px trên điện thoại; tôn trọng `prefers-reduced-motion`.
- **Bắt đầu dự án mới** (NP-120): danh sách file cần copy + nút sao chép.

### 3.2. Trang nhóm `/admin/ui-kit/[group]`

- `generateStaticParams` trả danh sách nhóm. Next 16 có `cacheComponents: true`: `params` là Promise; **đọc `node_modules/next/dist/docs/` trước khi viết** (theo `apps/ui/AGENTS.md`) và không đọc `searchParams`/session ngoài `<Suspense>` (đã gặp lỗi Blocking Route ở `/learn/study`, `/admin/users`).
- Mục lục dính bên trái (tái dùng kiểu `legal-nav`), trên điện thoại thành thanh cuộn ngang.
- Mỗi mục:
  1. Tên + đường dẫn file (bấm sao chép) + mô tả một dòng + nhãn `Gắn dữ liệu` nếu `live: false`.
  2. **Xem trực tiếp**: khung có thanh công cụ (rộng 375/768/đầy đủ); các biến thể × trạng thái (mặc định, hover, focus, disabled, đang tải, lỗi) khi áp dụng.
  3. **Props**: bảng tên · kiểu · mặc định · ghi chú.
  4. **Cách dùng**: khối code TSX + nút **Sao chép** (`navigator.clipboard`, báo "Đã sao chép").
  5. **Lưu ý**: a11y, dark mode, mobile, bẫy đã gặp.

### 3.3. File dự kiến

```
apps/ui/app/admin/(panel)/ui-kit/page.tsx            # tổng quan
apps/ui/app/admin/(panel)/ui-kit/[group]/page.tsx    # trang nhóm
apps/ui/components/admin/ui-kit/registry.ts          # dữ liệu danh mục (thuần)
apps/ui/components/admin/ui-kit/kit-entry.tsx        # khung 1 mục: preview + props + code + notes
apps/ui/components/admin/ui-kit/code-block.tsx       # khối code + nút sao chép
apps/ui/components/admin/ui-kit/token-swatches.tsx   # đọc giá trị token bằng getComputedStyle
apps/ui/components/admin/ui-kit/demos/<group>.tsx    # demo theo nhóm, nạp bằng next/dynamic
apps/ui/components/ui/*.tsx                          # primitive (NP-119)
apps/ui/lib/cx.ts                                    # ghép class (NP-119)
apps/ui/scripts/check-ui-kit.ts                      # kiểm registry khớp code (NP-120)
docs/ui-kit.md                                       # hướng dẫn dùng làm template (NP-120)
```

Sửa: `components/admin/admin-shell.tsx` (thêm mục **Thư viện giao diện** — "Component, cách dùng, style" — cuối danh sách NAV), `app/themes/theme.css` (token trạng thái, NP-119), `apps/ui/package.json` (script `ui-kit:check`, NP-120).

---

## 4. Ticket

| Ticket | Nội dung | Chặn bởi |
|---|---|---|
| NP-117 | Khung `/admin/ui-kit` + registry + mục admin + nhóm **Nền tảng** (token màu đọc trực tiếp, 6 màu nhấn, sáng/tối, chữ, bo góc, khoảng cách, đổ bóng, chuyển động) | — |
| NP-118 | Danh mục component **đang dùng**: nhóm Chung, Học, Admin, Hiệu ứng, Biểu đồ, Lớp CSS, demo với dữ liệu mẫu | NP-117 |
| NP-119 | Primitive `components/ui/` (Button, Card, Badge, Field, Tabs, Dialog, Notice, Stat, Progress, EmptyState) + token `--success`/`--warning` + nhóm **Nguyên tố** | NP-117 |
| NP-120 | Đóng gói template: `docs/ui-kit.md`, mục "Bắt đầu dự án mới", script `ui-kit:check` chống lệch registry ↔ code | NP-118, NP-119 |

NP-118 và NP-119 làm song song được (khác file); NP-120 làm cuối.

### 4.1. NP-117 — Khung trang + Nền tảng

- Route tổng quan + route nhóm, mục NAV trong `admin-shell.tsx`, `metadata` noindex.
- `registry.ts` với kiểu `KitEntry`/`KitGroup` và các mục token.
- `token-swatches.tsx`: danh sách **tên** token khai trong registry, **giá trị** đọc bằng `getComputedStyle(document.documentElement)` để luôn khớp `theme.css` và đổi theo sáng/tối/màu nhấn (đọc lại khi `data-theme`/`data-accent` đổi, dùng `MutationObserver` như `ThemeToggle`).
- Nội dung Nền tảng: thang primary 50–950; token ngữ nghĩa; 6 màu nhấn; cỡ chữ đang dùng (`text-xs`…`text-3xl`, `tracking-tight`, nhãn `uppercase tracking-wide`); bo góc theo vai trò; khung trang admin (`mx-auto max-w-6xl px-4 py-8 sm:px-6`); mẫu tô nhạt `color-mix(in srgb, var(--primary) 14%, transparent)` cho trạng thái đang chọn; chuyển động `animate-card-in`, `stage-pop`, `exam-seal` có nút phát lại.
- `code-block.tsx` + `kit-entry.tsx` dùng chung cho các ticket sau.
- **Tiêu chí đóng:** mở `/admin/ui-kit` bằng tài khoản ADMIN, USER bị chặn như các trang admin khác; đổi sáng/tối + 6 màu nhấn thì ô màu đổi theo; không tràn ngang ở 375 px; `tsc --noEmit` + eslint các file mới sạch.

### 4.2. NP-118 — Danh mục component đang dùng

- Điền registry + demo cho bảng ở §1 (nhóm Chung, Học, Admin, Hiệu ứng, Biểu đồ, Lớp CSS).
- Dữ liệu mẫu cố định trong file demo (thẻ từ vựng, mẫu ngữ pháp, chữ Kanji, câu ★); không gọi API, không ghi `localStorage` ngoài khoá vốn có của component (ví dụ chọn màu nhấn).
- `ConfirmDialog` demo mở/đóng thật, cả `tone="danger"` và `"primary"`.
- Nhóm Biểu đồ và Hiệu ứng nạp bằng `next/dynamic`; ghi chú `prefers-reduced-motion` cho từng hiệu ứng.
- Mục `live: false` chỉ hiện file, props và trang thật đang dùng.
- **Tiêu chí đóng:** mọi export trong bảng §1 có mục; demo không phát request mạng nào (kiểm tab Network khi mở từng nhóm); console không lỗi hydrate; không tràn ngang ở 375 px; RSS dev server không tăng quá ~150 MB khi mở lần lượt các nhóm (đo bằng `pm2 monit` hoặc `ps`).

### 4.3. NP-119 — Primitive chuẩn + nhóm Nguyên tố

- `lib/cx.ts`: `cx(...parts: (string | false | null | undefined)[])`.
- `components/ui/`:
  - `Button` — `variant: primary | secondary | ghost | danger`, `size: sm | md | lg`, `loading`; có `href` thì render `Link` (không dùng kiểu `asChild`); chuẩn `rounded-lg`, `focus-visible:outline-[var(--primary-focus)]`, `disabled:opacity-60 disabled:cursor-not-allowed`.
  - `Card` — `rounded-2xl border border-[var(--border)] bg-[var(--background-1)]`, `padding: sm | md | lg`.
  - `Badge` — `tone: neutral | primary | success | warning | danger`, kiểu pill `rounded-full`.
  - `Field` + `Input`/`Select`/`Textarea` — nhãn, gợi ý, lỗi (`aria-invalid`, `aria-describedby`), giữ quy tắc 16px trên điện thoại.
  - `Tabs` (dạng pill như thanh admin trên điện thoại), `Dialog` (nền + Esc + focus vào nút an toàn + trả focus khi đóng; `ConfirmDialog` sau này có thể dựng trên nó), `Notice` (kiểu `legal-note`), `Stat`, `Progress`, `EmptyState`.
- `theme.css`: thêm `--success`, `--success-foreground`, `--warning`, `--warning-foreground` cho cả sáng và tối (chỉ thêm, không đổi token cũ).
- Nhóm **Nguyên tố** trong ui-kit: mỗi primitive đủ biến thể × trạng thái × sáng/tối.
- **Ngoài phạm vi:** đổi 67 nút / 92 thẻ cũ sang primitive.
- **Tiêu chí đóng:** tương phản chữ/nền ≥ 4.5:1 cho mọi biến thể ở cả hai chế độ và 6 màu nhấn (kiểm bằng DevTools hoặc tính từ `getComputedStyle`); `Dialog` dùng được hoàn toàn bằng bàn phím; `tsc` + eslint sạch.

### 4.4. NP-120 — Đóng gói làm template

- `docs/ui-kit.md`: dựng dự án Next + Tailwind v4 mới với bộ này — copy `app/themes/theme.css`, khối `@custom-variant dark` + `@theme inline` + quy tắc input 16px từ `globals.css`, `components/ui/*`, `lib/cx.ts`, `components/learn/icons.tsx`, `components/theme-toggle.tsx` (gắn `themeInitScript` vào `<head>`); cách đổi bảng màu thương hiệu (chỉ sửa `--primary-50…950`); danh sách quy tắc ở §3.1.
- Mục **Bắt đầu dự án mới** trên `/admin/ui-kit`: cùng danh sách, nút sao chép từng đường dẫn và đoạn cấu hình.
- `apps/ui/scripts/check-ui-kit.ts` (chạy `node scripts/check-ui-kit.ts`, không thêm dependency): với mỗi mục registry, kiểm `file` tồn tại và từng tên trong `exports` có `export function|const|default` tương ứng; in số chỗ import mỗi component (để biết component nào không còn dùng); thoát mã 1 khi lệch. Thêm script `ui-kit:check` vào `apps/ui/package.json`.
- **Tiêu chí đóng:** `pnpm --filter @nihongo/ui ui-kit:check` xanh; đổi tên thử một export thì script báo lỗi đúng mục; làm theo `docs/ui-kit.md` trên một thư mục tạm dựng được trang có nút + thẻ + sáng/tối (xoá thư mục tạm sau khi thử; chú ý RAM khi `pnpm install`).

---

## 5. Rủi ro & cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Đoạn code mẫu lệch với code thật | Script `ui-kit:check` (NP-120); mục registry trỏ file + export cụ thể |
| Trang ui-kit làm dev server tốn RAM | Tách theo nhóm, `next/dynamic` cho MUI / reactbits, không import cả `components/` |
| Demo vô tình gọi API ghi dữ liệu | Quy tắc `live: false`; tiêu chí đóng NP-118 kiểm tab Network |
| Primitive mới lại thành kiểu thứ 5 | Chốt theo mẫu đếm được nhiều nhất (§2.7), ghi lý do trên trang |
| Working tree đang dở nhiều thay đổi | Ticket này chỉ thêm file mới + sửa nhỏ `admin-shell.tsx`, `theme.css`, `package.json`; commit riêng từng ticket |

---

## 6. Liên quan

- [TICKETS.md](../TICKETS.md) · [issues/README.md](../issues/README.md)
- Token: `apps/ui/app/themes/theme.css` · Lớp toàn cục: `apps/ui/app/globals.css`
- Kiểm tra trình duyệt: Chrome headless phải mở `http://localhost:3001` (mở `127.0.0.1` thì trang không hydrate — xem HANDOFF).
