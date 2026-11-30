# Plan — Tài liệu giao diện trong admin (`/admin/ui-kit`)

> **Lập:** 30/11/2026 · **Sửa:** 30/11/2026 (thêm theo dõi đồng bộ style, đã code NP-117/118/120). **Ticket:** NP-117 → NP-121 (ngoài checklist gốc), GitHub #20–#24.
> **Mục tiêu:** Một trang riêng trong admin làm **tài liệu** để: tra component đang dùng và cách dùng, biết cách **set up** (token, Tailwind, sáng/tối, dựng màn/dự án mới), và **theo dõi việc đồng bộ style** giữa các component bằng số liệu quét từ code.

---

## 1. Hiện trạng (lần quét đầu, 30/11/2026, `pnpm --filter @nihongo/ui ui-kit:audit`)

Quét `app/`, `components/`, `lib/` của `apps/ui` (268 file, bỏ `reactbits/`, trang tài liệu và `components/ui/`). Số này đếm trên **working tree** (gồm cả thay đổi chưa commit của phiên khác).

| Loại lệch | Số chỗ | Số file | Chuẩn |
|---|---:|---:|---|
| Màu Tailwind viết cứng (`text-emerald-600`…) | 203 | 24 | Token `var(--…)`; màu trạng thái chờ `--success`/`--warning` (NP-119) |
| Mã hex trong TSX | 976 | 63 | Token; bảng màu dữ liệu đặt tên một chỗ (3 file được phép, có lý do) |
| `text-white` trên nền primary | 26 | 13 | `text-[var(--primary-foreground)]` — sửa được ngay |
| Nút chính viết tay | 70 | 45 | Class chuẩn `rounded-lg …`; sau NP-119 là `<Button>` |
| Hộp thoại tự cài | 7 | 7 | `ConfirmDialog`/`useConfirm`; `Dialog` (NP-119) |
| `window.confirm/alert/prompt` | 8 | 5 | `useConfirm` |

- Bo góc nút chính: `rounded-lg` 34 · `rounded-xl` 21 · `rounded-full` 14 · `rounded` 1 → chuẩn `rounded-lg` (thường), `rounded-xl` (to cả hàng), `rounded-full` (pill).
- Component có tài liệu: **42/165** export trong `components/`; 27 component chưa có tài liệu được dùng ở ≥ 2 file.
- Bảng tương phản ở trang Nền tảng (chế độ tối, màu Chàm): chữ trên nút xoá `--destructive-foreground / --destructive` chỉ **3.76:1** (< 4.5 AA) → xử lý trong NP-119.
- Chưa có `components/ui/` dù `components.json` đã khai alias.

---

## 2. Quyết định

1. **Đường dẫn & quyền:** `/admin/ui-kit` + 4 trang con tĩnh `setup`, `tokens`, `components`, `sync` (thư mục riêng, không dùng `[group]` → không phải đọc `params` dưới `cacheComponents`). Quyền do `AdminGate` của layout panel; chỉ đọc, **không thêm endpoint API**. `robots: noindex`. Mục NAV **Tài liệu giao diện** cuối thanh bên admin.
2. **Danh mục là dữ liệu thuần** (`components/admin/ui-kit/registry.ts`): không import React, chỉ cú pháp TS xoá được → Node 22.23 đọc trực tiếp (type stripping) trong script.
3. **Đồng bộ style đo bằng script, không ước lượng:** `scripts/ui-kit-audit.ts` (không dependency) quét code → `components/admin/ui-kit/audit.generated.json` (commit cùng thay đổi). Trang đọc file này, không đọc mã nguồn lúc chạy (bản production không có mã nguồn). `--check` thoát mã 1 khi registry trỏ tới file/export không còn.
4. **Theo dõi + đổi dần** (chủ sản phẩm chọn 30/11): không sửa hàng loạt file cũ. Ai mở file nào để sửa thì đưa phần lệch trong file đó về chuẩn, quét lại, commit JSON. Lý do: nhiều file UI đang có thay đổi chưa commit của phiên khác.
5. **Demo không có tác dụng phụ:** chỉ component thuần (props vào, không gọi API, không cần đăng nhập). Component gắn dữ liệu chỉ có mô tả + chỗ xem thật.
6. **Sáng/tối & màu nhấn:** dùng `ThemeToggle`/`AccentPicker` thật (đổi cả trang). Không sửa selector `:root[data-theme="dark"]` để làm khung tối cục bộ.
7. **Khung hẹp 375/768** chỉ thu `max-width` khung xem; breakpoint `sm:`/`md:` theo cửa sổ nên không đổi bố cục — trang ghi rõ.
8. **Sao chép** có đường dự phòng `execCommand` vì site còn mở qua `http://IP:3001` (không phải secure context, không có `navigator.clipboard`).
9. **Set up nằm trên trang** (không tách `docs/ui-kit.md`) để chỉ có một nguồn.

---

## 3. Trang

| Trang | Nội dung | File |
|---|---|---|
| Tổng quan `/admin/ui-kit` | Số liệu từ lần quét (component có tài liệu, tổng chỗ lệch, nút viết tay, thời điểm + commit), lối vào 4 mục, 8 quy tắc chung | `app/admin/(panel)/ui-kit/page.tsx` |
| Set up | 9 bước: file nền, CSS + Tailwind v4 (`@tailwindcss/turbopack`), layout + `themeInitScript`, đổi màu thương hiệu / thêm màu nhấn, thêm token, khung trang mới, dùng cho dự án mới, thêm component vào tài liệu, quét/kiểm tra | `setup/page.tsx` |
| Nền tảng | Token đọc trực tiếp (`useSyncExternalStore` + `MutationObserver` trên `data-theme`/`data-accent`), bảng tương phản WCAG, chữ, bo góc, khung trang, chuyển động có nút phát lại | `tokens/page.tsx`, `components/admin/ui-kit/foundations.tsx` |
| Component | Tìm, lọc nhóm, khung xem 375/768; mỗi mục: demo, props, code mẫu + sao chép, "dùng ở N file" (mở danh sách file) | `components/page.tsx`, `component-catalog.tsx`, `demos.tsx` |
| Đồng bộ style | 6 loại lệch: chuẩn, cách sửa, ticket, file còn lệch (lọc theo đường dẫn), file được phép + lý do; phân bố bo góc; component chưa có tài liệu | `sync/page.tsx`, `sync-tracker.tsx` |

Dùng chung: `kit-nav.tsx` (tab), `code-block.tsx` (`CodeBlock`, `CopyButton`, `CopyLine`, `copyText`), `inline-code.tsx` (hiện \`…\` thành `<code>`), `audit.ts` (kiểu + lệnh).

Script: `pnpm --filter @nihongo/ui ui-kit:audit` (ghi JSON) · `pnpm --filter @nihongo/ui ui-kit:check` (chỉ kiểm registry).

---

## 4. Ticket

| Ticket | GitHub | Nội dung | Trạng thái | Chặn bởi |
|---|---|---|---|---|
| NP-117 | #20 | Khung trang, NAV, Tổng quan, Set up, Nền tảng | partial — code + Chrome desktop xong | — |
| NP-118 | #21 | Danh mục component: 38 mục, 17 demo | partial — còn component chưa có tài liệu | NP-117 |
| NP-119 | #22 | Primitive `components/ui/` + `--success`/`--warning` + sửa tương phản nút xoá + nhóm Nguyên tố | todo | NP-117 |
| NP-120 | #23 | Theo dõi đồng bộ style: script audit/check + trang Đồng bộ | done | NP-117 |
| NP-121 | #24 | Đổi dần file cũ về chuẩn theo số liệu audit | todo | NP-120; NP-119 cho nút/hộp thoại |

### 4.1. Còn lại của NP-117
- Bấm thử trên điện thoại / cửa sổ 375 px (đã kiểm trên Chrome desktop, không tràn ngang).
- Thử bằng tài khoản USER (cổng dùng chung `AdminGate`, không đổi) và ở chế độ sáng (đã thử tối + đổi màu nhấn Matcha).

### 4.2. Còn lại của NP-118
- Thêm mục cho 27 component dùng ở ≥ 2 file chưa có tài liệu (danh sách ở trang Đồng bộ style: `StudySession`, `AuthForm`, `GoogleSignIn`, `JaText`, `GrammarDetail`, `KanjiGroups`…).
- Demo cho component gắn dữ liệu nếu tách được phần hiển thị thuần (ví dụ `CardTile` với furigana tĩnh).

### 4.3. NP-119 (không đổi phạm vi, thêm 2 việc)
- Như cũ: `lib/cx.ts`; `Button`, `Card`, `Badge`, `Field` + `Input`/`Select`/`Textarea`, `Tabs`, `Dialog`, `Notice`, `Stat`, `Progress`, `EmptyState`; token `--success`, `--warning` (+ `-foreground`) sáng/tối; nhóm **Nguyên tố** trên trang Component.
- Thêm: sửa tương phản `--destructive-foreground / --destructive` ≥ 4.5:1 ở cả hai chế độ; khi có `components/ui/`, đổi chuẩn của metric "Nút chính viết tay" / "Hộp thoại tự cài" sang component.

### 4.4. NP-121 — Đổi dần về chuẩn
- Quy tắc: chỉ sửa file đang có việc khác chạm vào, hoặc file không có thay đổi dở của phiên khác; mỗi lần sửa chạy `ui-kit:audit` và commit JSON.
- Làm được ngay (không chờ NP-119): 26 chỗ `text-white` trên nền primary, 8 chỗ `window.confirm/alert/prompt`.
- Sau NP-119: nút chính → `<Button>`, hộp thoại tự cài → `Dialog`, màu trạng thái viết cứng → `--success`/`--warning`.
- **Tiêu chí đóng:** mọi metric về mục tiêu (0, trừ file được phép có ghi lý do).

---

## 5. Rủi ro

| Rủi ro | Cách giảm |
|---|---|
| JSON cũ so với code | Ngày + commit hiện trên mọi trang; quy trình "sửa xong thì quét lại"; `ui-kit:check` cho registry |
| Đếm sai (regex) | Mỗi metric có danh sách file để mở kiểm; file được phép ghi lý do; quy tắc đơn giản, dễ đọc trong script |
| Demo gây request / ghi dữ liệu | Chỉ component thuần; `AccentPicker`/`ThemeToggle` ghi đúng khoá vốn có của chúng |
| Trang tài liệu tự lệch chuẩn | Trang dùng đúng class chuẩn; thư mục ui-kit bị loại khỏi metric vì chứa ví dụ code |
| RAM VPS | Script đọc ~270 file nhỏ; MUI không nạp; hiệu ứng React Bits nạp bằng `next/dynamic` |
