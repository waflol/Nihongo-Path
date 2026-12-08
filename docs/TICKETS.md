# Danh sách ticket & tiến độ — Nihongo Path

> **Cập nhật:** 08/12/2026. Nguồn: [IMPLEMENTATION_CHECKLIST.md](./IMPLEMENTATION_CHECKLIST.md) (trạng thái từng task),
> [OPEN_QUESTIONS.md](./OPEN_QUESTIONS.md) (quyết định đang chờ), `git log` đến `300a334`, [HANDOFF.md](./HANDOFF.md).
>
> **Cách đọc trạng thái:** theo quy ước checklist §0.1. `✅` = checklist đã `[x]` có bằng chứng; `🟡` = `[~]` làm dở / chưa kiểm
> chứng đủ; `⬜` = chưa làm; `⏸` = chờ chủ sản phẩm quyết định; `➕` = đã làm **ngoài** checklist gốc (có commit, chưa có tiêu chí nghiệm thu).
>
> **Giới hạn của bản này:** tiến độ lấy từ tài liệu + `git log`, **chưa chạy lại** `typecheck/lint/build/test` (máy chỉ còn ~100 MB RAM trống).
> Không tick thêm `[x]` nào so với checklist.
>
> **Tracker:** mỗi ticket `NP-nnn` có file riêng trong [issues/](./issues/README.md). Đã đưa lên GitHub Issues (`waflol/Nihongo-Path`, #2–#19, 18/11); bảng ghép issue ↔ file ở [issues/README.md](./issues/README.md). Dùng `/ticket-status` để xem trạng thái hiện tại.

## 1. Tổng quan theo phase

Đếm theo hàng task trong checklist (đếm lại 25/11; P7 đếm lại 30/11 sau khi tách Shadowing thành 8 task và sau NP-703).

| Phase | Nội dung | ✅ | 🟡 | ⬜ | ⏸ | Tiến độ* |
|---|---|---:|---:|---:|---:|---|
| P0 | Discovery | 6 | 0 | 0 | 0 | 100% |
| P1 | Foundation | 34 | 0 | 0 | 0 | 100% |
| P2 | Identity & Content | 22 | 0 | 0 | 0 | 100% |
| P3 | Flashcards & SRS | 25 | 2 | 0 | 0 | 92% (+2 dở) |
| P4 | Exercises & Exams | 5 | 14 | 0 | 0 | 25% (+14 dở, 1 bỏ) |
| P5 | Admin, Feedback, Entitlements | 11 | 3 | 0 | 0 | 79% (+3 dở) |
| P6 | Media & STT | 0 | 0 | 14 | 1 | 0% |
| P7 | Phân tích câu & Shadowing | 1 | 6 | 7 | 2 | 6% (+6 dở) |
| P8 | AI Kaiwa | 0 | 7 | 0 | 1 | 0% (+7 dở) |
| P9 | Thanh toán | 0 | 0 | 11 | 1 | 0% |
| P10 | AdSense | 0 | 0 | 8 | 2 | 0% |
| P11 | Production readiness | 0 | 0 | 12 | 1 | 0% |
| **Tổng** | | **104** | **32** | **52** | **8** | **~53% xong** (104/197, 1 bỏ) |

\* % = ✅ / tổng task của phase. Ô checklist có kèm ghi chú được đếm theo ký hiệu đầu ô.

## 2. Đã xong (✅) — đóng lại, chỉ để tra cứu

| Ticket | Phạm vi | Checklist | Ghi chú |
|---|---|---|---|
| NP-001 | Nền monorepo, env, health, Swagger, SEO cơ bản, docs chạy local | P0, P1 (40 task) | Kiểm chứng 29–30/10 |
| NP-002 | Xác thực email + Google, JWT/refresh, guard role, rate limit, hồ sơ | P2-AUTH-01…08, P2-USER-01/02 | ADR-auth-provider; bằng chứng live 03/11 |
| NP-003 | Nội dung học: textbook/unit/vocab/grammar + API công khai có phân trang | P2-CONTENT-01…05, P2-DOC-01 | |
| NP-004 | Deck/card cá nhân + chia sẻ, lưu từ khi học | P3-CARD-01…04, P3-CARD-08 | |
| NP-005 | Nhập CSV/XLSX: map cột, preview, dedupe, ghi idempotent | P3-IMPORT-01…04 | |
| NP-006 | SRS: tiến độ, hàng đợi, timezone, ghi đa thiết bị | P3-SRS-01…06 | **Thuật toán nay là FSRS-4.5** (NP-101) |
| NP-007 | UI học: flashcard, bài tập, danh sách deck, trang hoàn thành | P3-UI-01/03/07/08 | Bấm thử trình duyệt 05/11 |
| NP-008 | Route guard server (proxy), lưu token an toàn | P2-UI-01/03/05 | |
| NP-020 | Bấm thử trình duyệt: trang đăng ký, CRUD nội dung admin, menu tài khoản header | P2-UI-02, P2-UI-04, P2-UI-06 | Verify Chromium headless 18/11, screenshot `.p2-evidence/` |
| NP-022 | Verify live API đặt lại tiến độ deck + xuất CSV | P3-SRS-07, P3-UI-09 | Gọi API live 18/11; chưa bấm nút tải trên UI |
| NP-023 | Bấm thử wizard nhập, màn admin deck chung, thêm/xoá thẻ + đánh giá batch | P3-UI-02, 04, 05 | Chrome thật 23/11 (xem NP-023) |
| NP-026 | Kiểm chứng FSRS-4.5 | NP-101 | Spec 6/6, so lịch với SM-2, nâng cấp thẻ SM-2 thật lên `schemaVersion: 2` (commit `51049d6`) |
| NP-405 | Cập nhật `database.md` nhóm exam | P4-DOC-01 | `exams`, `exam_attempts` khớp code (18/11) |
| NP-406 | Ngân hàng JLPT GĐ1: mã dạng mondai, `exam_stimuli`, xáo theo nhóm, chấm theo điểm/phần | P4-JLPT-01…04 | vitest 424 xanh (19/11); đề phẳng không đổi hành vi |
| NP-504 | Rà least privilege endpoint admin + ADR entitlement | P5-SEC-01, P5-DOC-01 | 151 route admin đều có guard quyền (25/11) |
| NP-025 | Phản hồi chung có trạng thái + lịch sử xử lý | P5-FEEDBACK-01/02 | Verify API + trình duyệt admin 26/11; panel `/account` chưa bấm thử |
| NP-503 | Màn cấu hình hạn mức theo gói | P5-ADMIN-04 | Verify live 26/11, kèm bản sửa "không giới hạn" |
| NP-120 | Tài liệu giao diện: script `ui-kit:audit`/`ui-kit:check` + trang Đồng bộ | — (`plan-ui-kit.md`) | `93bfe6c` |
| NP-411 | Mức độ muốn thi (`targetLevel` N5–N1) đồng bộ tài khoản & trình duyệt | — (`plan-exam-hub.md`) | Code + vitest + Chrome |
| NP-412 | Bộ trộn đề thi thử từ các đề cùng cấp độ theo cấu trúc JLPT | — (`plan-exam-hub.md`) | Code + vitest |
| NP-413 | Engine luyện tập theo phần × dạng 問題: chấm từng câu & làm lại câu sai | — (`plan-exam-hub.md`) | Code + vitest |

## 3. Đang dở (🟡) — việc còn lại để đóng

| Ticket | Việc còn lại | Checklist | Tiêu chí đóng |
|---|---|---|---|
| NP-021 | Xác nhận import PDF trên file thật (bấm **Xác nhận**) và OCR trên PDF scan thật | P3-IMPORT-05, 05b | Import xong, số thẻ khớp, không trùng khi chạy lại |
| NP-024 | Audit phản hồi thiếu trước/sau; đổi role bằng `SUPER_ADMIN`; USER mở `/admin` trên trình duyệt | P5-ADMIN-01/02/03 | Test thật + bản ghi audit trong DB |
| NP-401 | Schema đề/attempt, tách đáp án khỏi payload | P4-EXAM-01…03, P4-SEC-01 | Verify `curl` response làm bài không có `isCorrect`; Q-12 ⏸ (quyền dùng đề chính thức) |
| NP-402 | API làm bài: bắt đầu/nộp, hết giờ server, xáo, chấm | P4-EXAM-04…06 | Verify API với thời gian giả lập (code + vitest xong 18/11) |
| NP-403 | Xem lại lỗi + thống kê + màn kết quả | P4-EXAM-07/08, P4-UI-02 | Verify API + trình duyệt |
| NP-404 | Màn làm bài có timer/lưu nháp + admin soạn đề (`app/admin/exams`) | P4-EXAM-09, P4-UI-01 | Code xong (commit 39c481b); còn verify trình duyệt |
| NP-407 | Xuất bản đề thật + làm bài trên trình duyệt, đo RSS file lớn, GĐ2 sách luyện tập | P4-JLPT-05 (`[~]`) | Theo [plan-exam-by-source.md](./plans/plan-exam-by-source.md); đã kiểm các màn chính trên Chrome Live 27/11. Số câu theo cấp đã đổi theo bảng mới (`a25fa23`), chưa bấm thử dòng nhắc trên bản nháp |
| NP-414 | Bấm thử khu Luyện thi với đề thật đã công khai (thi cố định, xáo trộn, luyện từng câu) | Code xong 27/11; cần đề `own`/`licensed` được công khai |
| NP-409 | Bấm thử làm đề theo phần thật + xem kết quả trên trình duyệt (đã bỏ phần ngân hàng / đề ngẫu nhiên) | P4-JLPT-07 (`[~]`) | Chrome Live + mobile 375 px |
| NP-501, 502 | 429 khi request song song ở lượt cuối; reset kỳ và `ALLOW` chưa thử live | P5-QUOTA-01…06 (`[x]`) | Vượt hạn mức → 429; đổi gói có hiệu lực (đạt 26/11) |
| NP-114, 115 | `done-partial`: test gửi lại batch với Mongo thật, `pnpm -r build` và bấm thử trình duyệt | — (`plan-fsrs-6.md`) | Vitest 11+14 đạt; tsc sạch |
| NP-122 | Từ vựng Super Goi (giáo trình + chuyên ngành): 105 bộ / 7.149 thẻ đã nhập ở `DRAFT`; còn xin phép tác giả → publish, bấm thử trình duyệt, kiểm dung lượng Atlas | — (ngoài checklist; [ADR-vocab-source](./adr/ADR-vocab-source.md)) | Commit `023ba0c`; 87 test đạt; chủ sản phẩm chốt giữ nháp 01/12 |
| NP-1004, 1005, 1006, 1007, 1008, 1009, 1012 | Grammar Super Honki: giới hạn preview 400 KB, tên bài giáo trình, mobile/TTS, publish hàng loạt & audit | P11 (`2d9e8fc`, `a1744c5`) | Đã import 630 mẫu, publish 99 mẫu N5 |
| NP-027 | Thử Antigravity CLI với tài khoản Google thật | `plans/plan-antigravity-cli.md` §3 | Gọi `agy` thật qua đăng nhập dùng chung |
| NP-117 | Bấm thử `/admin/ui-kit` ở 375 px, chế độ sáng, tài khoản USER | — (`plan-ui-kit.md`) | Chrome desktop admin đã đạt |
| NP-118 | Bổ sung tài liệu cho 27 component dùng ≥ 2 file | — (`plan-ui-kit.md`) | Đã có 38 mục, 17 demo |
| NP-703 | Đo lệch lặp câu với bài `audio` thật (T-P7-11) + thử 375 px | P7-SHADOW-05 ✅, 01 🟡 | Đã chạy Chrome desktop với `tts` |
| NP-704 | Ghi âm thật qua HTTPS (Chrome + Safari iOS), bài `audio` thật, 375 px, nút tải về (Q-S4) | P7-SHADOW-06 🟡, 02 🟡 | Network chỉ POST JSON (T-P7-15) |
| NP-802 | Đã có `apps/api/src/kaiwa/*` (phiên, kịch bản, phản hồi); vitest 3/3 (04/12). Còn: typecheck, gọi API thật, ADR duyệt (NP-801). | P8-KAIWA-02/03/06, P8-DOC-01 | Gọi API: lưu phiên + lượt theo user |
| NP-803 | Đã có code quota/timeout/chi phí; test timeout T-P8-02 đạt (04/12). Còn: test quota T-P8-01, 03–08, gọi API thật. | P8-KAIWA-04/05 | Vượt quota bị chặn; lỗi provider không hỏng phiên |
| NP-804 | Đã dựng UI Lobby/Video/Chat/Báo cáo. Còn: typecheck/lint/build UI, bấm thử trên trình duyệt desktop + mobile. | P8-UI-01 | Typecheck/build + kiểm trên trình duyệt |
| NP-119 | Kiểm tương phản, `Dialog` bằng bàn phím, `tsc`/eslint, `ui-kit:check` | — (`plan-ui-kit.md`) | Mục "Tiêu chí đóng" trong NP-119 |
| NP-708 | Đo độ lệch (T-P7-16); video/audio tự đăng; hạn mức gói còn thiếu | P7-SHADOW-09 | T-P7-14, 16, 17 |
| NP-709 | STT cho video/audio tự đăng, job bất đồng bộ, hạn mức gói | P7-SHADOW-10 | Mục "Tiêu chí đóng" trong NP-709 |

## 4. Đã làm ngoài checklist (➕)

Có commit, chưa nằm trong checklist; cần bổ sung tiêu chí nghiệm thu nếu muốn tính vào tiến độ.

| Ticket | Tính năng | Bằng chứng | Còn thiếu |
|---|---|---|---|
| NP-101 | FSRS-4.5 thay SM-2 (API + bản sao client), nâng cấp lười thẻ cũ | `3b7141c`, `srs.algorithm.spec.ts` | NP-026; tối ưu tham số theo dữ liệu thật |
| NP-102 | PWA: cài như app, offline page, nhắc ôn hằng ngày (Web Push, VAPID) | `1b51a02`, `plans/plan-pwa.md` | Cache tĩnh chỉ bật ở build production (pm2 đang chạy dev); phase 4 cần domain riêng |
| NP-103 | Benchmark AI tiếng Nhật dataset 1000 case (`eval`, `/admin/ai-eval`) | `fcfb416`, `plans/plan-eval-benchmark.md` | — |
| NP-104 | Dịch vụ AI do admin quản lý + ưu tiên 4 tác vụ + cache + log + Ollama | `docs/architecture.md` §3.6 | — |
| NP-105 | Kiểm tra cả deck bằng AI: cách đọc nhiều giá trị, Hán Việt, ví dụ, `reviewIssues` | `plans/plan-reading-check.md`, `6ec7f58`, `e7c2758` | Đo độ chính xác |
| NP-106 | Thẻ nhiều từ loại (`partsOfSpeech`) + ghi chú từ (`note`) + nhập từ Mazii | `09f7f95` | — |
| NP-107 | Kanji Jōyō 2136: trang học, admin theo thứ tự N5–N1, đồng bộ Mazii + log | `plans/plan-kanji.md`, `263fcf3` | — |
| NP-108 | Luyện thi 問題 (`exercise_questions`, `/learn/exam`), bài tập nhiều chế độ | `exercise-questions.service.ts` | Chưa có attempt/timer/chấm điểm server (xem P4) |
| NP-109 | Nhật ký request/app/audit, chặn IP, Redis console | `docs/database.md` §6–7 | — |
| NP-110 | Quản lý admin: tạo admin, đặt lại mật khẩu, trạng thái | `admin-users.service.ts` | Xem NP-024 |
| NP-111 | Điều khoản & bảo mật, đồng ý khi đăng ký (`/terms`, `/privacy`) | `docs/legal-vietnam-and-terms.md`, `apps/ui/app/legal.ts` | Điền thông tin đơn vị vận hành; DPIA/TIA gửi A05; luật sư rà soát (xem NP-111) |
| NP-112 | Triển khai pm2 + ngrok, `mem-guard` RAM | `b96aafb`, `ecosystem.config.cjs` | Chạy bản build production thay vì dev |
| NP-113 | Giám sát máy chủ: RAM, ổ đĩa, CPU + biểu đồ + bộ lọc 1 giờ/6 giờ/ngày/tuần/tháng/năm, lưu mẫu 5 phút (`/admin/system`) | `52da2e6`, `apps/api/src/system/`, `system-monitor.tsx` | Chưa chạy với Mongo thật / bấm thử trình duyệt, chưa test; RAM chưa trừ cache Linux |

## 5. Backlog theo phase (⬜ / ⏸)

Mỗi phase giữ nguyên ID trong checklist; ticket gom theo cụm.

### SRS — Nâng lên FSRS-6 + tối ưu tham số (ngoài checklist, lập 19/11)
Plan chi tiết: [plans/plan-fsrs-6.md](./plans/plan-fsrs-6.md). Làm tuần tự; NP-114 nên lên production sớm để tích luỹ nhật ký ôn.

| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-114 | `srs_review_logs` + `reviewId`/`reviewedAt` từng lượt, gửi lại batch không áp dụng hai lần | — |
| NP-115 | FSRS-6 qua `ts-fsrs` trong `@nihongo/shared/srs`, nâng lười thẻ v1/v2, bỏ bản sao trong UI | NP-114 |
| NP-116 | Tối ưu tham số theo người học (`@open-spaced-repetition/binding`), chỉ áp dụng khi tốt hơn mặc định | NP-115; người dùng đủ ~1.000 lượt ôn |

### Admin — Tài liệu giao diện `/admin/ui-kit` (ngoài checklist, lập + sửa 30/11)
Plan chi tiết: [plans/plan-ui-kit.md](./plans/plan-ui-kit.md). Trang admin làm tài liệu: component + cách dùng, set up, và theo dõi đồng bộ style bằng script quét code (`pnpm --filter @nihongo/ui ui-kit:audit`). Không thêm endpoint API. GitHub: #20–#24.

| Ticket | Cụm task | Trạng thái | Chặn bởi |
|---|---|---|---|
| NP-117 | Khung `/admin/ui-kit` + 4 trang con, mục NAV, Tổng quan, Set up, Nền tảng (token đọc trực tiếp, tương phản) | 🟡 còn 375 px / chế độ sáng / tài khoản USER | — |
| NP-118 | Danh mục component: 38 mục, 17 demo, "dùng ở N file" | 🟡 còn 27 component dùng ≥ 2 file chưa có tài liệu | NP-117 |
| NP-119 | Primitive `components/ui/` + `--success`/`--warning` + sửa tương phản nút xoá + nhóm Nguyên tố | 🟡 chưa kiểm tiêu chí đóng | NP-117 |
| NP-120 | Script `ui-kit:audit`/`ui-kit:check` + trang Đồng bộ style | ✅ | NP-117 |
| NP-121 | Đổi dần file cũ về chuẩn (lần quét đầu: 1.290 chỗ lệch) | ⬜ | NP-120; NP-119 cho nút/hộp thoại |

### P4+ — Đề thi JLPT theo nguồn & Khu Luyện thi hợp nhất (ngoài checklist)
Plan chi tiết: [plans/plan-exam-by-source.md](./plans/plan-exam-by-source.md) · [plans/plan-exam-hub.md](./plans/plan-exam-hub.md). Checklist: P4-JLPT-05…07 (đã tính trong % ở §1); NP-407 và NP-409 đang dở (§3).

| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-407 | Nhập PDF đề → bản nháp `exam_import_drafts` → admin duyệt/xuất bản, chống trùng chéo nguồn | NP-406 ✅ |
| ~~NP-408~~ | ~~Khung đề theo level + `generateExam`~~ — **không làm** (27/11/2026): bỏ ngân hàng + sinh đề, xem [plan-exam-by-source.md](./plans/plan-exam-by-source.md) và ADR-exam-by-source | — |
| NP-409 | UI làm đề theo phần (bài đọc, câu ★, điểm từng phần). Đã **bỏ** phần admin phủ ngân hàng / sinh đề thử | NP-407 |
| NP-411 ✅ | Mức độ muốn thi (`targetLevel` N5–N1) đồng bộ tài khoản & trình duyệt ([plan-exam-hub.md](./plans/plan-exam-hub.md)) | — |
| NP-412 ✅ | Bộ trộn đề thi thử từ các đề cùng cấp độ theo cấu trúc JLPT | NP-406 |
| NP-413 ✅ | Engine luyện tập theo phần × dạng 問題: chấm từng câu & làm lại câu sai | NP-407 |
| NP-414 | UI Khu Luyện thi JLPT hợp nhất: Thi thử (cố định & xáo trộn) và Luyện tập 4 phần × dạng 問題 | NP-411, NP-412, NP-413 |

> NP-406 (GĐ1) xong 19/11 — xem §2.

### P5 — Hạn mức & quản trị

> **Cập nhật 26/11/2026:** quota engine (commit `fff98f1`) đã verify live trên VPS. NP-503 xong (§2); NP-501/502 còn 🟡 (§3). NP-504 xong (§2): không endpoint admin nào thiếu authorization check.

| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-501 | Schema + service quota reserve→settle→release, reset theo kỳ/tz (P5-QUOTA-01…05) | — (code xong) |
| NP-502 | `EntitlementGuard`/`QuotaGuard` + chính sách vượt hạn mức (P5-QUOTA-04/06) | — (code xong) |
| NP-503 ✅ | Màn cấu hình hạn mức theo gói (P5-ADMIN-04) | — (xong 26/11) |
| NP-504 ✅ | Rà least privilege endpoint admin (P5-SEC-01; ADR của P5-DOC-01) | — (xong 25/11) |

### P6 — Media & STT
| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-601 | ADR media + storage + giới hạn (P6-MEDIA-01, 04) | Q-05, Q-11 ⏸ |
| NP-602 | Upload, state machine, SSRF, retention (P6-MEDIA-02/03/05/06) | NP-601 |
| NP-603 | STT provider-independent + queue/worker + job state + quota (P6-STT-01…05) | Q-04 ⏸; cần worker (hiện job nền chạy trong tiến trình API) |
| NP-604 | UI upload, trình xem transcript, chính tả (P6-UI-01…03) | NP-602, NP-603 |

### P7 — Phân tích câu & Shadowing
| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-701 | ADR bộ phân tích (Kuromoji vs Sudachi) + tokenizer adapter (P7-ANALYZE-01/02) | Q-06 ⏸. Đã dùng kuromoji cho cách đọc |
| NP-702 | Phân tích ngữ nghĩa AI, schema versioned, lưu từ vào thẻ, timeout/chi phí (P7-ANALYZE-03…06) | NP-701, NP-501, NP-104 |
| NP-703 | 🟡 Bài shadowing (câu có mốc thời gian, admin soạn/nhập SRT-VTT) + chế độ Nghe theo: lặp câu, A–B, tự dừng, tốc độ (P7-SHADOW-05 ✅, 01 🟡 — còn đo lệch với bài `audio` thật + thử điện thoại) | — (nguồn YouTube chờ Q-22 ⏸) |
| NP-704 | 🟡 Chế độ Luyện từng câu: số câu/lượt, ẩn chữ, phím tắt, ghi âm nghe lại **trên máy**, tiến độ theo câu (P7-SHADOW-06, 02) | NP-703 |
| NP-705 | Interface `SpeechEvaluator` + adapter giả + adapter AI (Gemini Audio / Whisper+Mora) + benchmark + ADR (P7-SHADOW-03, 08) | — (Tôi duyệt ADR sau benchmark, Q-04) |
| NP-706 | Chấm điểm AI trong chế độ luyện: consent, RAM-only (Q-S4), 4 điểm + lỗi từ, hạn mức theo gói (P7-SHADOW-07) | NP-704, NP-705 |
| ~~NP-707~~ | ~~Lưu bản ghi (tuỳ chọn), tự xoá, quyền truy cập~~ — **đóng `wontfix` (30/11/2026, Q-S4)** | — |

> Shadowing sửa lại 30/11/2026 theo [plans/plan-shadowing.md](./plans/plan-shadowing.md) (tham khảo Corodomo + Q-S1…Q-S5): `NP-703`, `NP-704`, `NP-708`, `NP-709` **trong MVP**; `NP-705`→`NP-706` làm tiếp sau benchmark; `NP-707` đóng `wontfix`.

### P8 — AI Kaiwa
| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-801 | ADR provider + benchmark chi phí (P8-KAIWA-01) | Q-04 ⏸. NP-103 đã có hạ tầng benchmark |

### P9 — Thanh toán (chỉ sandbox)
| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-901 | ADR payment + schema plan/subscription/payment (P9-BILL-01…04) | Q-08 ⏸ |
| NP-902 | Checkout sandbox + webhook ký/idempotent + đồng bộ entitlement (P9-BILL-05…07) | NP-901, NP-501 |
| NP-903 | Vòng đời gói, chặn production khi chưa duyệt, trang giá + trang gói của tôi (P9-BILL-08/09, P9-UI-01/02) | NP-902 |

### P10 — AdSense
| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-1001 | ADR AdSense + cấu hình placement trong DB + admin toggle/audit (P10-ADS-01/02/07) | Q-09 ⏸ |
| NP-1002 | `AdSlot`, nạp script một lần, gate theo route/gói, cờ tắt toàn bộ (P10-ADS-03…06) | NP-1001, NP-502 |
| NP-1003 | `ads.txt`, an toàn PII, a11y (P10-ADS-08, P10-SEC-01, P10-A11Y-01) | Publisher ID ⏸ |

### P11 — Grammar learning
| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-1004 | ADR và chính sách nguồn dữ liệu ngữ pháp | Xác nhận quyền source |
| NP-1005 | Grammar schema và catalog | NP-1004 |
| NP-1006 | Importer dữ liệu ngữ pháp Super Honki | NP-1005 |
| NP-1007 | Grammar API và bộ lọc đa chiều | NP-1005 |
| NP-1008 | Tích hợp grammar flashcard và FSRS | NP-1005 |
| NP-1009 | UI danh mục và chi tiết ngữ pháp | NP-1007 |
| NP-1010 | UI flashcard ngữ pháp | NP-1008, NP-1009 |
| NP-1011 | Bài luyện tập ngữ pháp (gắn SRS + luyện tự do N5–N1) | NP-1007, NP-1013 |
| NP-1012 | Admin review và chất lượng nội dung grammar | NP-1006 |
| NP-1013 | Tách kênh FSRS (`vocab`/`grammar`/`kanji`) & đồng bộ deck mặc định N5–N1 ([plan-three-pillars.md](./plans/plan-three-pillars.md)) | — |
| NP-1014 | Thiết kế lại `/learn` theo 3 trụ cột & chuẩn hoá khu Từ vựng | NP-1013 |
| NP-1015 | Flashcard Kanji học mới & Ôn tập FSRS (`/learn/kanji/study`, `/learn/kanji/review`) | NP-1013, NP-107 |
| NP-1016 | Bài tập Kanji (`/learn/kanji/practice` — gắn SRS + luyện tự do, nhiễu `kanji-lookalikes`) | NP-1015 |

### P11 — Sẵn sàng production
| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-1101 | Chạy toàn bộ backlog `T-*` + E2E luồng chính (P11-TEST-01/02) | P1–P10. Đã có 47 file spec — đối chiếu với `T-*` trước |
| NP-1102 | Security review, rate limit toàn endpoint công khai, rà secret/log (P11-SEC-01…03) | NP-1101 |
| NP-1103 | Monitoring/alert, backup + restore, cấu hình production (P11-OPS-01…03) | Q-10 ⏸ |
| NP-1104 | Core Web Vitals, a11y, SEO, release checklist, báo cáo bàn giao (P11-OPS-04, A11Y-01, SEO-01, DOC-01/02) | NP-1103; Q-19 ⏸, Q-09 ⏸ |

### P12 — Tạo khác biệt (ngoài checklist, lập 01/12)
Plan chi tiết: [plans/plan-differentiation.md](./plans/plan-differentiation.md). Chủ sản phẩm duyệt 3 ý tưởng ngày 01/12/2026; chưa tính vào % ở §1. Quyết định còn chờ: D-1…D-3 (plan §5).

| Ticket | Cụm task | Chặn bởi |
|---|---|---|
| NP-1201 | Cầu Hán Việt: bộ quy tắc chuyển âm + API thống kê | — |
| NP-1202 | Cầu Hán Việt: trang quy tắc, bài đoán trước lật sau, nhãn ở chi tiết chữ | NP-1201 |
| NP-1203 | Cầu Hán Việt: bộ từ ghép đã duyệt (cùng / gần / khác nghĩa) + bài luyện | NP-1201; D-1 |
| NP-1204 | Bài thử công khai "bạn đã biết sẵn bao nhiêu" (không cần đăng nhập) | NP-1203 |
| NP-1205 | Bài thử công khai: thẻ kết quả chia sẻ, SEO, lối vào từ trang chủ | NP-1204; D-2 |
| NP-1206 | Video: lưu từ vào thẻ kèm câu và đoạn phát lại | Commit Shadowing; D-3 |
| NP-1207 | Video: tỷ lệ từ bạn đã biết trong mỗi bài | Commit Shadowing |
| NP-1208 | Video: gợi ý bài vừa sức | NP-1207 |

## 6. Quyết định đang chờ chủ sản phẩm

| Câu hỏi | Chặn ticket | Trạng thái |
|---|---|---|
| Q-04 Provider AI/STT/chấm phát âm | NP-603, 705, 801 | ⏸ |
| Q-05 Object storage + queue | NP-601 | ⏸ |
| Q-06 Bộ phân tích hình thái | NP-701 | ⏸ |
| Q-07 Định nghĩa Free/Pro/VIP + hạn mức | — (hạn mức cấu hình trong admin) | Không còn chặn code NP-501 |
| Q-08 Thanh toán | NP-901 | ⏸ |
| Q-09 AdSense, domain, thương hiệu | NP-1001, NP-1104 | ⏸ |
| Q-10 RPO/RTO, hosting, monitoring | NP-1103 | ⏸ |
| Q-11 Giới hạn media | NP-601 | ⏸ |
| Q-12 Quyền dùng đề thi chính thức | NP-401, NP-407 | ⏸ (phần P3 đã duyệt 05/11) |
| Q-19…Q-24 Mơ hồ (a11y, MVP, đa ngôn ngữ, video ngoài, vượt hạn mức, consent audio) | nhiều ticket | ⏸ |

## 7. Việc nên làm kế tiếp (đề xuất)

Plan tổng thể: [plans/plan-complete-mvp.md](./plans/plan-complete-mvp.md) (27/11/2026 — thứ tự các lát dọc A→E để về MVP, không làm P6–P10 khi còn quyết định sản phẩm ⏸).

1. **Đóng và bảo vệ working tree** (Slice A): commit lát dọc theo nhóm + HANDOFF, không để dồn một đống.
2. **Nền 3 trụ cột & Khu Từ vựng** (Slice B1, [plan-three-pillars.md](./plans/plan-three-pillars.md)): tách kênh FSRS, đồng bộ deck mặc định N5–N1, `/learn` 3 trụ cột (`NP-1013`, `NP-1014`).
3. **Grammar & Kanji end-to-end** (Slice B2–B3): hoàn tất Flashcard mới + Ôn tập + Bài tập cho Ngữ pháp (`NP-1006`→`NP-1012`) và Kanji (`NP-1015`, `NP-1016`).
3. **P4 + NP-021** (Slice C): verify API/trình duyệt thật, import file scan thật, NP-407/409 (GĐ2 sách luyện tập).
4. **P5** (Slice D): audit phản hồi và đổi role (NP-024), request song song của quota (NP-501/502); sau đó xét đóng GitHub #16–#18.
5. **Production gate** (Slice E): chạy backlog `T-*`, security review, backup/restore, production build (NP-1101→1104).
6. **Hỏi chủ sản phẩm Q-12**: quyết định được dùng đề thi chính thức hay chỉ đề tự soạn.

## 8. Nhãn gợi ý khi tạo GitHub Issues

`phase:P2` … `phase:P11` · `status:partial` · `status:off-roadmap` · `blocked:decision` · cùng 5 nhãn triage mặc định
(`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). Tiêu đề: `NP-xxx — <tên>`; thân: bảng dòng tương ứng + liên kết checklist.
