# HANDOFF — Nihongo-Path

> **Agent mới: đọc hết file này trước khi code.** Quy tắc: **mỗi tiến trình phải lưu lại (commit + HANDOFF) để agent khác follow tiếp khi hết token.** Không spawn agent phụ (quota 5h chia sẻ, fork cũng chết — đã gặp 429 giữa phiên).

---

## Bộ thẻ theo trụ cột, học theo giáo trình (10/12/2026)

- Tab "Bộ thẻ" ở `/learn/grammar/decks` và `/learn/kanji/decks` (`DecksConsole pillar=…`); cả 3 trang bộ thẻ có 2 tab Theo mức độ / Theo giáo trình (bỏ lọc Phân loại). Kanji: người dùng muốn đổi thành "Theo mức độ / Theo gia đình" — **chưa làm**.
- Bộ chung DRAFT nằm trong giáo trình chung PUBLISHED: người học mở/học được, chỉ hiện trong giáo trình (`flashcards/course-visibility.ts`; listDecks, getDeck, srs getDeck, ôn tất cả).
- Học cả giáo trình: `GET /srs/queue/course:<id>`, UI `?course=<id>`, nút "▶ Học" trên `CourseSection` (`studyHref`). Ô chọn bộ trên trang học luôn bị khoá.
- Bộ ngữ pháp chung tự tạo: không thêm/nhập/sửa thẻ; đổi thứ tự bằng ↑↓ hoặc kéo thả (`PATCH /flashcards/admin/decks/:id/order {cardId, position}`).
- Sửa mẫu ngữ pháp → cập nhật mọi thẻ `grammar: id` (`SystemDecksService.syncGrammarCards`), kể cả thẻ người học tự lưu.
- Tìm mẫu ngữ pháp bỏ qua furigana `限[かぎ]`. Admin sửa giáo trình (Nội dung học) không còn popup, form nạp đúng `status` (trước đây lưu là về DRAFT).
- Đã kiểm: vitest srs+flashcards 85/85, typecheck sạch; đã bấm thử học theo giáo trình trên trình duyệt, phần còn lại chưa.

## Giáo trình gộp vào "Theo giáo trình" (09/12/2026)

- Giáo trình tự tạo nằm chung danh sách "Theo giáo trình" (admin `/admin/decks` và người học), nút icon Sửa / Công khai / Xoá ngay trên dòng tiêu đề.
- `FlashcardCourse.status` (DRAFT|PUBLISHED): giáo trình chung mới là bản nháp; bản cũ không có trường này vẫn công khai. Giáo trình cá nhân không có nút công khai.
- Chuyên ngành cũng nằm trong "Theo giáo trình" (không còn mục riêng).
- Minna, Mimikara, Chuyên ngành đã thành giáo trình chung (`apps/api/scripts/seed-vocab-courses.mjs --write`). Sau khi nhập thêm bộ mới thì chạy lại (sẽ dựng lại giáo trình đã bị xoá). Môi trường khác phải chạy script, nếu không người học không thấy các bộ này.
- Chọn mẫu ngữ pháp cho bộ ngữ pháp: lọc theo cấp độ / chủ đề / bối cảnh, có danh sách "Thứ tự thêm" để đổi chỗ; API xếp thẻ đúng thứ tự `grammarIds` gửi lên.
- Chưa bấm thử trên trình duyệt.

## Bộ thẻ từ vựng / ngữ pháp tách quản lý (08/12/2026)

- Từ vựng: `/admin/decks` (bộ + giáo trình `pillar: vocab`). Ngữ pháp: Nội dung học → tab "Bộ thẻ ngữ pháp" (tạo bộ, "+ Mẫu ngữ pháp" qua `POST /flashcards/admin/decks/:id/grammar`, giáo trình `pillar: grammar`). Bộ hệ thống (`systemKey`) không nhận mẫu thêm tay. Người học thấy giáo trình ngữ pháp ở `/learn/grammar`.
- 8 bộ `group:gp:*` cũ (99 thẻ, 0 tiến độ) đã xoá khỏi DB theo yêu cầu người dùng; sao lưu `apps/api/data/grammar/backup-group-decks-20261208.ejson` (gitignored).
- Đã kiểm: vitest flashcards+users 86/86; typecheck chỉ còn lỗi cũ. Chưa bấm thử trên trình duyệt.

---

## Giáo trình chứa nhiều bộ thẻ (08/12/2026)

- Collection `flashcardcourses` (`flashcards/schemas/course.schema.ts`): `title, summary, level, user (null = giáo trình chung), decks[]`. Giáo trình giữ danh sách bộ, nên một bộ nằm được trong nhiều giáo trình. Khác với `Textbook` của admin.
- API: `/flashcards/courses` (của tôi + chung; sửa/xoá chỉ của tôi), `/flashcards/admin/courses` (chung, `@ContentAdmin`); thêm/gỡ bộ: `POST .../:id/decks {deckIds}`, `DELETE .../:id/decks/:deckId`. Người học thêm được bộ của mình và bộ chung đã công khai; giáo trình chung chỉ nhận bộ chung. `POST decks` nhận `courseId`.
- UI: `components/learn/course-section.tsx` (khung, popup tạo/sửa, popup chọn bộ), `decks-console.tsx`, `components/admin/shared-courses.tsx` (trang `/admin/decks`). Giáo trình chung không có trạng thái nháp: hiện khi có ít nhất 1 bộ công khai.
- Đã kiểm: `vitest run src/flashcards src/users` 85/85; typecheck chỉ còn lỗi cũ (spec srs/shadowing, `.next/types`). **Chưa bấm thử trên trình duyệt.**

---

## AI Kaiwa (P8, NP-802/803/804) — commit code (08/12/2026)

- API `apps/api/src/kaiwa/`, UI `app/learn/kaiwa/*`, `components/kaiwa/*`, `lib/kaiwa/*`, gateway `app/api/kaiwa/`.
- Đã kiểm (04/12): `vitest run src/kaiwa` 3/3 đạt.
- **Chưa kiểm:** typecheck, trình duyệt, AI thật, quota (T-P8-01, 03–08). NP-802/803/804 đã hạ về `partial`, checklist P8 `[~]`; ADR-kaiwa chưa được duyệt (NP-801 `blocked`).

---

## Gộp mẫu trùng + liên kết mẫu dễ nhầm (04/12/2026)

- `apps/api/scripts/dedupe-grammar.mjs [--write]`, dữ liệu `scripts/data/grammar-dedupe.json`: xoá 15 bản trùng (13 nháp + 2 đã duyệt: N2 `以上/上は`, N1 `てこそ`; chỉ xoá khi không thẻ ghi nhớ nào trỏ tới, link `compareWith` trỏ tới bản bị xoá được chuyển sang bản giữ), thêm 64 liên kết `compareWith` hai chiều cho các cặp dễ nhầm (でも/も/さえ, ようだ/みたいだ/まるで, から/ので/て, ている/てある, つもり/予定…). Sao lưu bản xoá: `data/grammar/backup-dedupe-*.ejson` (gitignored).
- Không coi là trùng: cặp cùng nhãn khác cấp (N3 vs N2 của superhonki, vd に対して) vì nghĩa/ví dụ được tách theo cấp có chủ đích.

---

## Phân loại chủ đề/bối cảnh + nút báo lỗi ngữ pháp (04/12/2026)

- `apps/api/scripts/classify-grammar-categories.mjs [--write]`: điền `themeIds/contextIds` cho 483 mẫu nháp nhập từ jlptvietnam/tiengnhatdongian/vnjpclub bằng luật từ khoá (chủ đề: chỉ xét dòng nghĩa, tối đa 2; bối cảnh: N5/N4 hội thoại, N3 hội thoại, N2/N1 văn bản, trừ khi giải thích nêu rõ văn nói/viết/báo/văn học). **202 mẫu không khớp luật nên chưa có chủ đề** — admin gán tay; vài mẫu có thể sai (heuristic). Sao lưu: `data/grammar/backup-categories-*.json` (gitignored; khôi phục = đặt lại mảng rỗng).
- Nút "⚑ Báo lỗi ngữ pháp này" (`components/learn/grammar-report-button.tsx`, đặt ở `app/learn/grammar/[id]/page.tsx`): gửi `POST /api/feedback` nguồn `grammar`, `targetId` = id mẫu; hiện ở hộp thư phản hồi admin và "Báo lỗi & góp ý của tôi". Chưa typecheck/bấm thử trên trình duyệt.

---

## Đối chiếu vnjpclub.com N5–N1 (04/12/2026)

- Quy tắc người dùng: mẫu đã có với nghĩa giống → giữ nguyên (không đổi trạng thái); chưa có → thêm **DRAFT**. 127 mẫu mới (N5 49, N4 13, N3 14, N2 12, N1 39), `sourceProvider: vnjpclub`, chỉ có nhãn + nghĩa (từ trang mục lục công khai), **chưa có cấu trúc/giải thích/ví dụ**: trang bài của vnjpclub trả nội dung đã xáo trộn cho script (và 429 khi gọi dồn) nên không lấy chi tiết. Admin tự bổ sung.
- Script `apps/api/scripts/seed-grammar-vnjpclub.mjs [--write]`, dữ liệu `scripts/data/vnjpclub-grammar.json`. Khớp mẫu có sẵn do tôi đọc tay + tự động theo kana/nghĩa (có thể sót mẫu viết bằng chữ Hán, vd 及び).
- Bỏ qua 4 bài tổng quan/liệt kê (Tổng hợp ngữ pháp N5 dễ nhầm, 自動詞・他動詞, tổng hợp N4, N3 dễ nhầm).

---

## Duyệt chéo 2 trang (04/12/2026)

- Quy tắc: mẫu có ở cả jlptvietnam và tiengnhatdongian và giải thích giống → PUBLISHED. 50 mẫu nháp do jlptvietnam thêm (mà tiengnhatdongian cũng có) đã duyệt; 8 mẫu giải thích quá rộng/khác phạm vi để nháp: に, に/へ, はどうですか, まだ, のが下手, ということは, の上では, にしろ～にしろ (N-level theo DB).
- Để nháp chờ duyệt tay: 8 mẫu trên; 89 mẫu superhonki nháp mà chỉ tiengnhatdongian có; 77 mẫu tiengnhatdongian thêm mới; 221 mẫu jlptvietnam thêm mới mà tiengnhatdongian không có; 4 mẫu lệch nghĩa (docs/grammar-review-tiengnhatdongian.md).
- Backup trạng thái: `apps/api/data/grammar/backup-both-sites-status-*.json` (gitignored).

---

## Đối chiếu ngữ pháp tiengnhatdongian.com (04/12/2026)

- 456 mục ở 5 trang series N5–N1 của `tiengnhatdongian.com/tong-hop-toan-bo-ngu-phap/`; 335 mục khớp mẫu có sẵn (kể cả bản nháp jlptvietnam), 40 bài tổng quan/chia thể bị bỏ, 77 mẫu mới → **DRAFT** (`sourceProvider: tiengnhatdongian`, ví dụ có furigana, cách dùng, cấu trúc). Mẫu khớp **không** đổi trạng thái (147 mẫu còn nháp; muốn duyệt chạy `--publish`).
- Script `apps/api/scripts/seed-grammar-tiengnhatdongian.mjs [--write] [--publish]`, dữ liệu `scripts/data/tiengnhatdongian-grammar.json`. Danh sách cần người kiểm: `docs/grammar-review-tiengnhatdongian.md` (4 cặp lệch nghĩa, 24 cặp lệch cấp độ).
- Khớp do tôi đọc tay (cả khi chữ Hán/kana khác nhau), có thể sót ở mẫu nhiều nghĩa.

---

## Đối chiếu ngữ pháp jlptvietnam.com (04/12/2026)

- Nguồn: 652 mẫu (7 trang) ở `jlptvietnam.com/danh-sach-ngu-phap-tieng-nhat`. Đối chiếu tay theo nghĩa: 373 mẫu trùng (372 mẫu trong dự án) → **PUBLISHED** (326 mẫu vừa chuyển từ DRAFT); 279 mẫu chưa có → thêm **DRAFT** (`sourceProvider: jlptvietnam`, `sourceUrl`, ví dụ/cách dùng lấy từ trang chi tiết, chưa có furigana/nhóm/chủ đề).
- Script idempotent: `apps/api/scripts/seed-grammar-jlptvietnam.mjs [--write]`, dữ liệu `scripts/data/jlptvietnam-grammar.json`. Bản sao trạng thái cũ: `apps/api/data/grammar/backup-jlptvietnam-status-*.ejson` (gitignored).
- Chưa làm: admin rà 279 bản nháp (thêm furigana, nhóm, chủ đề); một số cặp trùng nghĩa khớp theo phán đoán, có thể sai ở mẫu nhiều nghĩa.

---

## Đề thi: trình soạn đoạn văn, giải thích, kết quả theo phần (02/12/2026)

- **Trình soạn (`rich-input.tsx`, `exam-import-draft-editor.tsx`):** căn hàng (dấu đầu dòng `<left|center|right>`), bảng (mỗi hàng một dòng `<tr><td>a<td=center>b`, xuống dòng trong ô = `<br>`), danh sách `・ - 1.` (Enter tự nối dấu), nút sáng theo định dạng tại con trỏ, bấm lại để tắt. Mọi thẻ mới phải có mặt ở `rich-text.tsx` (`TAG`) và 3 regex lược thẻ ở API (`mondai.ts`, `import/suggest.ts`, `import/marks.ts`). Khối đã xuất bản sửa được: `updateDraft` ghi lại ngân hàng câu hỏi + dựng lại đề.
- **Giải thích:** admin viết/sửa trong ô "Giải thích" từng câu (`parsed.questions[].explain` → `explain` của câu hỏi khi xuất bản). AI: `POST drafts/:id/explain` (điền ô, chưa lưu) và `POST :jobId/explain-run` (chạy nền cả đề, tiến độ `explainRun` trên job + log). Người học chỉ thấy giải thích đã lưu, gập sẵn. Đã xóa 1 giải thích do nút AI người học cũ tạo.
- **Kết quả:** `scoreAreasOf` chia 言語知識 / 読解 / 聴解 (N4–N5 gộp 言語知識・読解 thang 120). Đề `reference` công khai được (chỉ admin thấy).
- **UI làm đề (`exam-sectioned.tsx`):** làm lại thẻ/bài đọc/đáp án, nút lên đầu trang, màu kết quả đọc được ở giao diện tối. Menu tài khoản không bị khung duyệt đề che (`lg:z-30`).
- **Chưa kiểm:** chưa bấm thử trên trình duyệt, chưa chạy AI thật. `exam-sectioned.tsx` có cả thay đổi của phiên khác (`mondaiInstruction`).

---

## Admin Nội dung học: nhóm ngữ pháp + popup tạo giáo trình (02/12/2026)

- **Nhóm ngữ pháp:** collection `grammar_groups` {level, no, vi, ja}, tự dựng từ `groupNo/groupVi/groupJa` của các mẫu ở lần đọc đầu. `GET/POST/PATCH/DELETE /admin/content/grammar-groups`; đổi tên thì ghi đè bản sao trên mẫu, xoá thì `$unset` nhóm trên mẫu. Tab "Nhóm ngữ pháp" = `grammar-groups-panel.tsx`; trình sửa ngữ pháp chọn nhóm theo cấp độ (bỏ 3 ô nhập tay), "Không nhóm" gửi `groupNo: 0`.
- **Giáo trình:** nút "+ Tạo mới" cùng hàng bộ lọc, form tạo/sửa là popup. Panel chủ đề/bối cảnh/nhóm dùng `IconButton` cho Sửa/Xoá.
- **Chưa kiểm:** chưa bấm thử trên trình duyệt; typecheck và test `src/content` sạch.

---

## Admin Nội dung học: chủ đề/bối cảnh quản lý được (02/12/2026)

- **API:** collection `grammar_categories` (`schemas/grammar-category.schema.ts`), tự nạp mặc định (`grammar-categories.data.ts`) lần đọc đầu. `GET /content/grammar/categories` (công khai), `POST/PATCH/DELETE /admin/content/grammar-categories[/:id]`; slug sinh từ tên Việt, không đổi được; xoá thì `$pull` khỏi `themeIds/contextIds`. DTO ngữ pháp không còn `IsIn` theo enum cứng (bỏ `GRAMMAR_THEMES/CONTEXTS`).
- **UI:** `lib/use-grammar-categories.ts` (hook + cache), dùng ở explorer, editor, `grammar-category-tags.tsx` (trang chi tiết). Tab "Chủ đề & Bối cảnh" = `grammar-categories-panel.tsx`.
- **Nội dung học:** bỏ tab Đơn vị, Từ vựng (code `units/vocabulary` ở API còn), bỏ tab Ngữ pháp + link "Duyệt ngữ pháp" (trang `/admin/content/grammar-import` và `/admin/content/grammar/new` còn, chỉ vào bằng URL — chưa có lối vào). Cấp độ giáo trình chọn nhiều (lưu `"N5, N4"`). Duyệt ngữ pháp mở ngăn chi tiết bên phải, sửa trong ngăn. Bỏ mục "Nhập thẻ từ file" ở thanh bên (trang còn). Thanh bên thu/mở không còn nhảy (icon cùng cột, hàng cao cố định).
- **Chưa kiểm:** chưa bấm thử trên trình duyệt; typecheck UI/API sạch, test `src/content` qua.

---

## Giao diện full màn hình + điện thoại — chưa commit (01/12/2026)

- Khung cố định (THỬ, chờ người dùng xác nhận trên điện thoại): `app/themes/frame.css`, chỉ áp khi ≥48em × ≥42em; thanh lọc `data-frame="bar"` dính dưới header (kanji, cộng đồng, ngữ pháp), banner `data-frame="hero"` thấp hơn; trang vẫn cuộn kiểu thường. **Revert:** xóa dòng `@import "./themes/frame.css";` trong `app/globals.css`. Sau khi sửa CSS: `pm2 stop ui; rm -rf apps/ui/.next/dev; pm2 start ui`.
- Lỗi điện thoại (người dùng gửi ảnh 02/12; selector phải loại trừ chỉ `grid-cols-` không tiền tố, đã sửa lần 2; ô mốc thời gian w-28): admin shadowing/playlist tràn ngang vì `grid` không có `grid-cols` → cột min-content theo ô nhập; sửa chung trong `app/themes/layout.css` (`main .grid:not([class*="grid-cols-"])` dưới 768px). Thanh điều khiển trình phát (`shadowing-player.tsx`) xếp 2 hàng dưới `sm`. Chưa xem lại trên máy thật/Chrome (cầu nối trình duyệt không phản hồi).

- `app/themes/layout.css` (mới, import trong `globals.css`): `--container-4xl…7xl: 100%` (từ 3xl trở xuống giữ nguyên cho trang đọc/tập trung), cỡ chữ gốc tăng theo màn lớn (tối đa 125%), bóng/hover cho thẻ, thanh trên kính mờ, ô nhập ≥ 16px trên cảm ứng, bảng cuộn ngang trên điện thoại. Thêm cột lưới ở trang video/kanji/bộ thẻ; trang Tài khoản 2 cột.
- Cộng đồng làm lại (bỏ banner gradient): `FeaturedLesson` thành banner nền ảnh mờ (dùng cả ở trang Đang học), playlist dạng hàng ngang `PlaylistRow`. Kanji/Từ vựng: banner `pillar-hero.tsx`, thẻ kanji và bộ thẻ có màu theo cấp, bộ thẻ 2–3 cột.
- Cộng đồng: banner đầu trang kèm số video/playlist (`shadowing-library.tsx`). Ngữ pháp: banner, thẻ cấp độ/chủ đề có màu riêng, danh sách mẫu 2–3 cột trên màn rộng (`grammar-explorer.tsx`, admin dùng chung).
- Khu học tập: 3 thẻ trụ cột có màu riêng, chữ Hán nền lớn, giãn đầy chiều cao màn lớn (`app/learn/page.tsx`); sửa form tạo bộ thẻ (cấp độ một hàng) và dòng cấu trúc đề bị chồng trên điện thoại. Đã xem desktop tối/sáng và 375px.
- Thanh bên admin (`components/admin/admin-shell.tsx`) thu gọn được thành cột biểu tượng; nhớ trong localStorage `admin-sidebar-collapsed`.
- Đã xem Chrome desktop 1568px và khung 375px (iframe). Chưa thử máy thật, màn ≥ 1900px, trang làm bài thi/học thẻ.
- Ghi nhận khi thử (chưa sửa, không do CSS): `/learn/exams` báo "Không tải được danh sách đề thi" (`GET /api/exams?level=N1` 404); `/account` có cảnh báo prerender của Next.

## Ôn tập SRS tách theo phần (01/12/2026, đã commit)

- Commit này gom cả Super Goi, Shadowing (kho video, playlist, luyện nói) và ui-kit — các ghi chú "chưa commit" của những mục đó bên dưới đã cũ. Plan P12 và NP-12xx **chưa** commit.

- **Lỗi:** `/learn/vocab/review` gọi `queue/all` không lọc nên gộp cả thẻ Kanji và ngữ pháp.
- **Sửa (chỉ UI):** `study-session.tsx` chế độ ôn gửi `pillar=vocab|grammar|kanji` (API đã hỗ trợ); tiêu đề, trạng thái trống và link học/ôn đi đúng phần; `exercises-console.tsx` lấy `exercise-priority?pillar=vocab`.
- **Chưa kiểm:** chưa bấm thử trên trình duyệt.

---

## Từ vựng Super Goi: giáo trình + chuyên ngành → bộ thẻ chung (30/11/2026)

- **Đã làm:** `pnpm -C apps/api goi:import` (dry run; `--write`, `--only <tiền tố systemKey>`, `--publish`). Mỗi bài/Unit/ngành = 1 bộ thẻ chung `systemKey` `book:…` / `industry:…`; chạy lại chỉ thêm phần thiếu (khớp tag `goi:<id nguồn>`), không ghi đè sửa tay. Parser: `apps/api/src/content/goi-source.ts` (chỉ đọc JSON, không chạy JS tải về); cache `apps/api/data/goi/` (gitignore).
- **UI:** `/learn/vocab` gom bộ danh mục thành 2 mục thu gọn "Theo giáo trình" / "Theo chuyên ngành" (`deck-catalog.tsx`, đếm mới/đến hạn khi mở nhóm); ô chọn bộ dùng `optgroup` (`deck-options.tsx`); Bài tập "Tất cả bộ thẻ" chỉ tải bộ danh mục có từ học hôm nay/đến hạn; API xếp bộ danh mục sau cùng (`catalogDecksLast`).
- **Dữ liệu:** đã ghi vào Atlas **105 bộ, 7.149 thẻ, tất cả DRAFT** (Minna 50 bài, Mimikara N3/N2/N1 45 phần, 10 ngành). Chạy lần 2 thêm 0. Data+index sau nhập ≈ 447 MB (trong đó `requestlogs` ≈ 273 MB) — nếu cụm là gói 512 MB thì cần dọn log.
- **Đã chạy:** 87 test (`src/flashcards`, `src/srs`, `goi-source`); watcher API 0 lỗi; tsc riêng file UI sửa sạch; eslint chỉ còn 2 lỗi + 1 cảnh báo ở dòng không đụng tới trong `study-session.tsx` / `exercises-console.tsx`.
- **Ticket / tài liệu:** [NP-122](./issues/NP-122.md) (partial), [ADR-vocab-source](./adr/ADR-vocab-source.md), `development.md` §7, `database.md` (`systemKey`). Đã commit `023ba0c` và push.
- **Còn lại:** chưa xem UI trên trình duyệt (bộ DRAFT chưa hiện với người học). Chủ sản phẩm chốt **giữ nháp** (01/12/2026) — không publish khi chưa được yêu cầu. **Bản quyền:** nghĩa/ví dụ do Minh Dokkai biên soạn, chưa thấy giấy phép cho dùng lại — nên xin phép trước khi publish (`docs/legal-vietnam-and-terms.md` §2).

---

## Plan tạo khác biệt P12: Hán Việt · bài thử công khai · video vừa sức (01/12/2026, chỉ tài liệu, **chưa commit**)

- Chủ sản phẩm duyệt 3 ý tưởng → [plans/plan-differentiation.md](./plans/plan-differentiation.md), `NP-1201`…`NP-1208` (đã thêm vào TICKETS và issues/README). Chưa viết code, chưa đăng GitHub Issues.
- Số đo từ `GET /kanji` (2.136 chữ): quy tắc Hán Việt → âm on đúng cao (bảng + mức nền ở plan §2). Từ ghép chỉ có 68/5.747 từ có nghĩa Việt nên cần bộ từ duyệt tay (NP-1203) trước bài thử công khai.
- Chờ quyết định D-1…D-3 (plan §5). Bắt đầu được ngay: NP-1201.

---

## Shadowing video: trang Cộng đồng và playlist — commit 01/12/2026 (nhánh feat/shadowing-community)

- (Mới nhất, thay phần UI playlist cộng đồng bên dưới) `/community` (menu cạnh "Khu học tập") = video đã xuất bản + playlist công khai; `/learn/shadowing` = "Đang học" (`shadowing-home.tsx`, API `GET shadowing/history`: 30 video gần nhất + tổng); playlist công khai chỉ quản lý ở tab "Playlist cộng đồng" của `/admin/shadowing` (`/admin/shadowing/playlists`, `shadowing-admin-tabs.tsx`); trang playlist của người học chỉ còn playlist riêng. `proxy.ts` matcher thêm `/community`. ui-kit 93 mục, test shadowing 47 qua. Đã thử Chrome desktop: 3 trang, tạo/thêm video/xoá playlist cộng đồng. Chưa thử tài khoản Free, điện thoại.

- Playlist: collection `shadowing_playlists` (private của người học ≤ 20, mỗi cái ≤ 100 video; public do content admin), API `shadowing/playlists…` (`shadowing-playlist.*`), xoá tài khoản xoá playlist riêng; UI `/learn/shadowing/playlists[/id]`, nút "Playlist" trên bài, `?list=` hiện thanh bài trước/sau. ui-kit 89 mục; test shadowing + users 71 qua. Đã thử trên Chrome: tạo từ bài, mở, học theo playlist, xoá. Admin tạo playlist cộng đồng bằng nút "+ Playlist cộng đồng" và bật/tắt công khai trên trang playlist (đã thử: tạo, ẩn, xoá). Chưa thử: tài khoản Free xem playlist cộng đồng, đổi thứ tự trên UI (cần ≥ 2 video), điện thoại. Chưa tự chuyển video khi hết bài.

- Popup tiến độ "Tạo transcript bằng AI" (giống đọc PDF): `lib/transcript-jobs.ts` (lượt chép của admin sống ở trình duyệt, qua trang được, tải lại thì mất), `transcript-job-card.tsx`, `transcript-tracker.tsx` gắn ở layout gốc; video của người học báo `progress {done,total}` từ `ai.done/total`, không có nút dừng (tránh hoàn lượt khi AI đã chạy). ui-kit 83 mục, test shadowing 42 qua. Đã thử thật phía admin (4/5 đoạn, dừng, 156 câu vào bảng, không lưu); chưa thử popup phía "Video của tôi".

- Màn "Luyện nói" làm lại (user không hiểu hàng nút 1–5): `shadowing-coach.tsx` có `PracticeCoach` (5 bước kèm giải thích, nút sang bước tiếp) và `SentenceNavigator` (thay dải 316 nút); 2 mục ui-kit mới (81 mục, ui-kit:check qua). Đã xem trên Chrome desktop; chưa thử khổ điện thoại, nền sáng, ghi âm thật.

- **Kho video, phân loại, quyền theo gói, video riêng (30/11 chiều, NP-708/709):**
  - Bài có `topic` (10 chủ đề cố định, `shadowing/catalog.ts`), `minPlan` (FREE/PRO/VIP), `visibility` (`public`/`private` + `owner`). Mọi route học kiểm gói và chủ sở hữu (`lessonFor`).
  - AI chép lời: gửi link YouTube cho Gemini (`AiExampleService.transcribeYoutube`), mỗi lượt ≤ 5 phút, không tải media. Admin: nút "Tạo transcript bằng AI". Mốc lệch khoảng 1 giây.
  - Video của tôi (`/learn/shadowing/mine`, `shadowing-mine.service.ts`): hạn mức `shadowing-transcript` (tạo sẵn 1 video/tháng cho cả FREE/PRO/VIP, sửa ở "Hạn mức & gói"), ≤ 10 phút (server chỉ chép trong 10 phút đầu), tối đa 20 video; lỗi thì hoàn lượt; admin không tính lượt, không thấy video riêng; xoá tài khoản xoá video riêng.
  - Giao diện kho video làm mới; 22 mục shadowing trong `/admin/ui-kit` (`ui-kit:check` xanh; còn 111 component khác của app chưa có tài liệu).
- **Chưa kiểm:** tài khoản FREE thật (hết lượt 429, khoá theo gói), khổ điện thoại, nền sáng.

## Shadowing: chốt Q-S1…Q-S5 (30/11/2026, chỉ tài liệu, **chưa commit**)

- Chủ sản phẩm chốt 5 câu hỏi Shadowing (`Q-S1`…`Q-S5`):
  - **Q-S1 (`Q-22` ✅):** MVP hỗ trợ cả **video/audio tự đăng** (admin `public` và bài cá nhân `private` của người học) và **YouTube nhúng** (IFrame Player API chính thức, không tải/cache media YouTube) → tách thành `NP-708` (`P7-SHADOW-09`).
  - **Q-S2:** Phụ đề từ **YouTube** (manual `ja` trước, auto `ja` sau) và **AI tự sinh** (`SpeechTranscriber` + kuromoji + dịch `AiServicesService`) cho video/audio tự đăng → tách thành `NP-709` (`P7-SHADOW-10`).
  - **Q-S3 (`Q-04`):** Chấm phát âm đi theo **hướng AI** (đề xuất Gemini Multimodal Audio hoặc Whisper STT + đối chiếu mora + LLM Coach tiếng Việt) qua interface `SpeechEvaluator` + benchmark `NP-705`.
  - **Q-S4 (`Q-24` ✅):** **Không lưu audio người học trên server.** Chỉ giữ 1 bản ghi âm gần nhất trên trình duyệt khi luyện, cho tải về máy, thoát phiên thì xoá; chấm điểm AI xử lý RAM-only rồi xoá ngay. Đóng `NP-707` (`wontfix`), bỏ `P7-SHADOW-04` và `P7-SEC-01` (`[—]`).
  - **Q-S5 (`Q-07`/`Q-23`):** Hạn mức theo gói (`FREE`/`PRO`/`VIP`) qua `EntitlementsModule` (`shadowing-score`, `shadowing-subtitles`, `shadowing-private-lessons`).
- Đã đồng bộ: `plans/plan-shadowing.md`, `plans/plan-complete-mvp.md`, `OPEN_QUESTIONS.md`, `IMPLEMENTATION_CHECKLIST.md`, `TICKETS.md`, `issues/NP-703..709.md`, `issues/README.md`.

---

## Shadowing NP-704: chế độ Luyện từng câu + ghi âm trên máy (30/11/2026, **chưa commit**)

- **Đã làm:** `?mode=practice` (bài thật và `/learn/shadowing/cards`): lượt 1–5 câu, Ẩn chữ / Cách đọc / Bản dịch, 5 bước, phím tắt, ghi âm `MediaRecorder` chỉ trên máy, tiến độ theo câu (`POST shadowing/lessons/:id/practice`, `shadowing_progress.segments` + `completedCount`). File v0 `shadowing-practice.tsx` được viết lại thành chế độ này. Chi tiết: [issues/NP-704.md](./issues/NP-704.md).
- **Đã chạy:** 21 test `src/shadowing`; tsc + ESLint UI sạch; Chrome thật: lượt 2 câu, báo cần HTTPS khi ghi âm trên http, Network chỉ POST JSON (T-P7-15), tiến độ 4/4 còn sau tải lại.
- **Còn lại:** ghi âm thật qua HTTPS (Chrome + Safari iOS), bài `audio` thật, khổ 375 px.
- **Bẫy:** tab mới chưa có cú bấm thật thì `speechSynthesis` báo `not-allowed` — thử bằng `.click()` từ JS sẽ tưởng là lỗi; phải bấm thật một lần. Mic cần secure context: `http://IP:3001` không bao giờ ghi được. `resize_window` của Chrome automation không đổi khổ trang.

---

## Shadowing NP-703: bài học + chế độ Nghe theo (30/11/2026, **chưa commit**) — Tôi đưa Shadowing vào MVP

- **Quyết định:** NP-703, NP-704 vào MVP (plan-complete-mvp §2 mục 8, §5 bước 6); chấm phát âm/lưu bản ghi (NP-705…707) vẫn sau MVP.
- **Đã làm:** API `apps/api/src/shadowing/*` (schema `shadowing_lessons` + `shadowing_progress`, parser SRT/VTT, CRUD admin có audit, API người học chỉ thấy bài `published` không `reference`); UI `/learn/shadowing` (danh sách, Tiếp tục học), `/learn/shadowing/[id]` (trình phát Nghe theo), `/learn/shadowing/cards` (câu ví dụ từ thẻ, `tts`), `/admin/shadowing` (soạn bài, nhập SRT/VTT, gợi ý cách đọc). Nguồn `audio` dùng lại `exam_audio_assets`. Xoá tài khoản xoá `shadowing_progress`. Chi tiết + bằng chứng: [issues/NP-703.md](./issues/NP-703.md).
- **Đã chạy:** 23 unit test (`src/shadowing`, account-deletion); watcher API 0 lỗi; tsc + ESLint riêng file UI mới sạch (tsc đỉnh ~280 MB); Chrome thật qua proxy UI: luồng nháp → xuất bản → gỡ → xoá, lặp A–B, lặp N lần + tự dừng, tiếp tục từ vị trí cũ, furigana/romaji.
- **Còn lại:** đo lệch lặp câu với bài `audio` thật (T-P7-11, cần file `own`/`licensed` + SRT, Chrome desktop + điện thoại); thử 375 px. Rồi NP-704.
- **Dữ liệu thử trên máy dev:** bài "[TEST NP-703] Chào hỏi hằng ngày" (N5, `tts`, đã xuất bản) — xoá ở `/admin/shadowing` khi không cần.
- **Bẫy:** cập nhật state từ updater của `setState` đọc ref *lúc render* chứ không phải lúc bấm (lỗi A–B đã sửa: đọc `engine.current.idx` trước khi gọi `setAb`). Không ghi ref trong lúc render (lint `react-hooks/refs`) → ghi trong `useEffect`. Trả `lean()` có spread trong service Nest phải khai kiểu trả về (TS2883/TS7056 khi build declaration). File v0 `shadowing-practice.tsx` đã được NP-704 viết lại thành chế độ Luyện từng câu.

---

## Thẻ tiến độ đọc PDF từ vựng giống thẻ nhập đề + log (30/11/2026, commit `85efdfe`)

- **UI:** `components/admin/import-job-tracker.tsx` dùng bố cục thẻ nhập đề, với huy hiệu 読/✓/✕, % lớn, thanh gradient và chip "N dòng" / "K trang cần xem lại". Hàng nút gồm ✕ dừng đọc (DELETE xoá luôn job), ▤ mở trang nhập / xem kết quả, ☰ log ngay trong thẻ, ↗ trang log. Trang log: `components/admin/pdf-job-log-panel.tsx`, đặt ở `/admin/import/[id]/log` và `/learn/import/[id]/log`. Nếu job bị dừng từ thẻ, `import-wizard.tsx` nhận 404 và thôi poll.
- **Popup xác nhận dùng chung:** mọi nút dừng/hủy dùng `useConfirm` (`components/learn/use-confirm.tsx`, nay có thêm `cancelLabel`) thay cho `window.confirm` hoặc không hỏi gì. Áp dụng ở thẻ PDF từ vựng (dừng đọc + ✕ xoá kết quả), thẻ nhập đề, và 2 trang log. Popup nói rõ hậu quả: đọc từ vựng thì phần đã đọc bị xoá, nhập đề thì trang và bản nháp được giữ. Đã bấm thử bằng Chrome headless với dữ liệu giả.
- **API:** `PdfJobRecord.log` (giữ tối đa 400 dòng) được ghi bởi `ImportService.logJob`. Các sự kiện được ghi: bắt đầu, tiếp tục sau khi khởi động lại, số trang, từng trang (số dòng / không đọc được), đọc lại từng trang, xong + danh sách trang cần xem lại, lỗi. Lỗi lạ chỉ ghi tên lỗi vào log, chi tiết nằm ở log Nest. Endpoint `GET /flashcards/import/jobs/:id/log` chỉ trả job của chính người gọi; UI proxy là `GET /api/import?job=<id>&log=1`. Các truy vấn danh sách/load job đều có `.select("-log")`.
- **Đã kiểm:** tsc 0 lỗi (watcher API + UI các file sửa), eslint sạch. Job thật đang chạy đã ghi log. Ảnh chụp Chrome headless dùng dữ liệu giả (thẻ + trang `/learn/import/<id>/log`). Chưa có test vitest cho log, và chưa bấm thử bằng tài khoản thật.
- **Lưu ý:** mỗi lần `nest --watch` khởi động lại (do phiên nào sửa code API), job OCR mất trang đang đọc dở (~45 s) rồi tự tiếp tục. Log sẽ hiện dòng "Tiếp tục đọc sau khi máy chủ khởi động lại".

---

## Shadowing: sửa plan + ticket theo Corodomo (30/11/2026, chỉ tài liệu, **chưa commit**)

- Khảo sát corodomo.com (tài khoản của Tôi) → [plans/plan-shadowing.md](./plans/plan-shadowing.md). Điểm chính: bài học = danh sách câu có mốc thời gian; 2 chế độ Nghe theo / Luyện từng câu; chấm phát âm chỉ cần câu mẫu + giọng người học (Corodomo dùng Azure Pronunciation Assessment).
- NP-703 viết lại (bài shadowing + Nghe theo, **không còn chờ P6/Q-04/Q-24**); thêm NP-704 (luyện từng câu, ghi âm nghe lại trên máy), NP-705 (SpeechEvaluator + benchmark, chờ Q-04), NP-706 (chấm điểm, chờ Q-23/Q-24), NP-707 (lưu bản ghi/retention). Checklist P7 thêm P7-SHADOW-05…08, T-P7-11…15; TICKETS đếm lại (P7: 14 ⬜, 2 ⏸).
- Bản thử v0 chưa commit (`app/learn/shadowing`, `components/learn/shadowing-practice.tsx`, `lib/japanese-speech.ts`) giữ làm nguồn `tts` trong NP-703.
- Chưa đăng gì lên GitHub Issues. (Cập nhật cùng ngày: Tôi đã đưa Shadowing NP-703/704 vào MVP — xem mục NP-703 ở trên.)

---

## Tài liệu giao diện admin `/admin/ui-kit` — NP-117…121 (30/11/2026)

- **Đã làm:** trang admin "Tài liệu giao diện" (mục cuối thanh bên): Tổng quan, Set up, Nền tảng, Component, Đồng bộ style. Code ở `apps/ui/app/admin/(panel)/ui-kit/` và `apps/ui/components/admin/ui-kit/`; danh mục là dữ liệu thuần `registry.ts` (38 mục, 17 demo). Script `apps/ui/scripts/ui-kit-audit.ts` → `audit.generated.json` (`pnpm --filter @nihongo/ui ui-kit:audit`, `ui-kit:check`). Plan: [plans/plan-ui-kit.md](./plans/plan-ui-kit.md); GitHub #20–#24.
- **Đã chạy:** eslint file mới sạch; tsc giới hạn file mới bằng tsconfig tạm (đỉnh ~420 MB) sạch; `ui-kit:check` xanh, đổi thử export thì thoát mã 1; Chrome thật (tài khoản admin) 5 trang: không lỗi console, không tràn ngang, đổi màu nhấn thì ô màu đổi theo, ConfirmDialog đóng bằng Esc, nút sao chép chạy trên http.
- **Còn lại:** NP-117 bấm thử 375 px, chế độ sáng, tài khoản USER. NP-118 thêm 27 component dùng ≥ 2 file. NP-119 primitive + `--success`/`--warning` + tương phản nút xoá (3.76:1 ở chế độ tối). NP-121 đổi dần (làm được ngay: 26 `text-white`, 8 `window.confirm`). Đóng #23 sau khi push.
- **Demo popup tiến độ (mục `mini-popup`, `progress-popup-demo.tsx`):** thẻ mở rộng ⇄ viên thuốc, tiến độ chạy giả ~1 thẻ/giây, 4 trạng thái, nút "Góc dưới phải màn hình" portal vào chính dock popup của `app/layout.tsx` (xếp cùng popup thật, không che). Dùng state riêng, không ghi khoá `progress-popups-minimized`. Đã bấm thử trên Chrome.
- **Thẻ mẫu flashcard (`flashcard-demos.tsx`):** mặt trước thẻ từ vựng phải là chữ thường (`勉強`) + trường `reading` riêng, giống dữ liệu thật. Ghi `勉[べん]強[きょう]` thì `Flashcard` in cách đọc 2 lần (dòng trên + furigana).
- **Bẫy:** script đếm trên working tree (gồm file chưa commit của phiên khác); sửa style xong phải quét lại và commit JSON. `navigator.clipboard` không có trên `http://IP:3001` → dùng `execCommand`, chỉ chạy với cú bấm thật (gọi `.click()` bằng JS sẽ báo lỗi). `Furigana`, `CardTile`, `ReviewChart`, `QuotaNote` gọi API nên không demo. Đọc DOM trong `useEffect` + `setState` bị lint `set-state-in-effect` → dùng `useSyncExternalStore` (xem `foundations.tsx`). `admin-shell.tsx` còn mục "Bài shadowing" chưa commit của phiên khác — không nằm trong commit này.

---

## Insight "uncached data during a navigation" ở /admin/users (30/11/2026)

- Trang gọi `getSession()` ngoài Suspense riêng; boundary của layout admin đã hiện sẵn nên điều hướng bị chờ. Đã tách `Console` async và bọc `<Suspense>` trong `users/page.tsx`.
- Đã chạy: eslint sạch. **Chưa xác nhận hết cảnh báo** (Chrome đăng nhập tài khoản USER, không vào được admin).

---

## Sửa "Blocking Route" ở /learn/study (28/11/2026)

- Ba trang cũ `/learn/{study,review,exercises}` `await searchParams` ngoài Suspense chỉ để redirect → lỗi dưới `cacheComponents`. Đã xoá trang (kèm `gate.tsx` không còn dùng), chuyển sang `redirects()` trong `next.config.ts` (307, giữ query).
- Đã chạy: restart pm2 `ui`, curl 3 đường dẫn đều 307 đúng đích; eslint `next.config.ts` sạch. Chưa xem lại trên điện thoại.

---

## Thông báo ôn tập theo 3 phần + popup mới (28/11/2026)

- Thông báo nhắc / gửi thử ghi số thẻ đến hạn theo từ vựng, ngữ pháp, Kanji (`dueSummary` / `dueUrl`, đếm bằng `SrsService.dueCount`). Chỉ một phần có thẻ thì bấm vào mở trang ôn phần đó, nhiều phần thì mở `/learn`.
- `ExtraDialog` là sheet đáy trên điện thoại, thẻ giữa trên màn rộng; `PushReminderCard` dùng công tắc bật/tắt, nút "Gửi thông báo thử".
- Đã chạy: vitest `src/notifications` 19 đạt, tsc + eslint 3 file UI sạch, Chrome cửa sổ hẹp (trạng thái bật là giả lập). Chưa xem thông báo thật trên điện thoại.

---

## Sửa lỗi bật nhắc ôn tập (28/11/2026)

- `PUT /notifications/push/subscription` trả 400 `subscription.property expirationTime should not exist`: `PushSubscription.toJSON()` luôn gửi `expirationTime`, whitelist toàn cục chặn. `BrowserSubscriptionDto` giờ nhận (số hoặc null), không lưu. Test `subscribe-dto.spec.ts`.
- Đã chạy: vitest `src/notifications` 15 đạt, watcher API 0 lỗi. Chưa thử lại trên điện thoại.

---

## Khu Luyện thi JLPT hợp nhất — NP-411…414 (27/11/2026, commit 30/11)

Theo [plans/plan-exam-hub.md](./plans/plan-exam-hub.md).

- **NP-411:** `User.targetLevel`, `PATCH /users/me` + `PATCH /api/account`, khung chọn ở `/account`, `use-exam-level.ts` (tài khoản thắng localStorage; chọn trong tab thì lưu cả hai). Xoá tài khoản giờ xoá thêm `exam_attempts` và đề sinh riêng.
- **NP-412:** `exams/mixer.ts` (thuần) + `exam-hub.service.ts`: `GET /exams/mix-availability`, `POST /exams/mix/start`. Chỉ lấy đề công khai cùng cấp, không lấy sách luyện tập; chỉ bắt đầu khi đủ câu mọi 問題 của phần chọn (cụm bài đọc được dư tối đa 2 câu); lượt đang dở cùng cấp + phần thì làm tiếp.
- **NP-413:** sách luyện tập xuất bản được (một `Exam` mỗi `mondai × 第N回`; `drill.ts` giữ `unitNo`, thiếu số thì đánh tiếp theo thứ tự khối); `attempts/:id/check`, `practice-overview`, `practice/quick`, làm lại câu sai (`start {retryWrongFromAttemptId}`); lịch sử / thống kê tách theo `mode`. `GET /exams` mặc định bỏ bài luyện. Sửa kèm: đề phẳng giờ gửi bài đọc; đề không giờ không còn tự nộp ngay khi mở.
- **NP-414:** `/learn/exams` (`?mode=&level=`), `exams-console.tsx` + `exam-mock.tsx` + `exam-practice-tree.tsx` + `exam-practice-sitting.tsx`; một ô trên `/learn`; `/learn/exam` chuyển sang chế độ luyện tập; 6 dạng 問題 từ bộ thẻ ở `/learn/vocab/exercises?mode=exam`.
- **Đã chạy:** vitest `src/exams src/users src/auth src/import src/ai` 513 đạt (1 skip); watcher tsc API 0 lỗi; tsc file UI sạch; eslint còn 3 lỗi `set-state-in-effect` cũ ở `exam-sitting.tsx`; 22 bước đầu-cuối với Mongo thật trên database tạm `np_verify_tmp_p4` (đã xoá hết collection); gọi HTTP endpoint mới; Chrome headless 1280 + 375 px (đăng nhập thật bằng tài khoản tạm đã xoá, **dữ liệu đề giả** ở `/api/exams`), không tràn ngang, console chỉ có 403 của popup admin.
- **Còn lại:** DB chưa có đề nào (3 lần nhập, mọi bản nháp `reference`, chưa xuất bản). `reference` không công khai được (Q-12) nên người học chưa thấy nội dung cho tới khi có đề `own`/`licensed`. Bài luyện tạo ra ở trạng thái nháp, phải công khai từng bài ở `/admin/exams` (chưa có công khai hàng loạt). Chưa bấm thử: màn duyệt nút "Xuất bản bài luyện", xếp câu ★ khi luyện, nghe 聴解 khi luyện.
- **Bẫy:** Chrome headless phải mở `http://localhost:3001` — mở `127.0.0.1` thì Next dev chặn HMR và trang không hydrate. Tài khoản Mongo không cho `dropDatabase`, dùng `dropCollection`.

---

## Khung chữ Kanji đổi màu theo mức nhớ (27/11/2026)

- `GET /srs/kanji-mastery` → `{ chữ: mức }` (thẻ KANJI đã học, mọi bộ; lấy lần ôn mới nhất). Công thức chung với đồ thị: `MASTERY_LEVEL_EXPR`; màu ở `lib/mastery.ts`.
- `kanji-mastery.tsx` (hook + chú thích màu): đổi màu **khung** gồm viền và nền mờ (không đổi màu chữ) ở `/learn/kanji` (Thẻ, Nhóm 20 chữ), Gia đình, và Nhóm 20 chữ / Gia đình trong trang bộ thẻ. Chưa áp cho chế độ Bảng, trang chi tiết chữ, trang admin.
- Đã chạy: vitest `src/srs` 23 đạt, tsc + eslint file UI sạch.

---

## /learn: bỏ khối tiến độ, "Cấp muốn thi" lên đầu (27/11/2026)

- Bỏ biểu đồ cột, khối "Tiến độ ghi nhớ", nút "Ôn N từ hôm nay", nút "Chi tiết" và thanh "x/20 từ mới" dưới lời chào (chỉ còn chuỗi ngày) khỏi `/learn` (xoá `learn-sidebar.tsx`, `due-button.tsx`). Trang từng phần (vocab / grammar / kanji) giữ nguyên đồ thị. Chế độ `dense` của `ProgressPanel` không còn nơi dùng; `/learn` không còn chỗ đặt giới hạn mới/ngày chung.
- Thẻ cấu trúc đề (đổi tiêu đề thành "Cấp muốn thi") đứng ngay dưới lời chào. Cấp chọn vẫn chỉ lưu localStorage; `targetLevel` trong tài khoản (NP-411) chưa làm.

---

## Luyện tập Kanji: Hán Việt in hoa (27/11/2026)

- `kanji-practice.tsx`: đáp án hiện Hán Việt IN HOA, bỏ `[ ]`; "Gõ Hán Việt" nhận không phân biệt hoa thường, chữ nhiều âm gõ một âm là đúng (`matchesHanViet` trong `lib/han-viet.ts`), vẫn bắt buộc đúng dấu.
- Đã chạy: tsc 2 file sạch, kiểm nhanh `matchesHanViet` bằng script tạm; eslint còn 1 lỗi `set-state-in-effect` có từ trước. Chưa xem trên trình duyệt.

---

## Trang bộ thẻ Kanji: Bảng · Nhóm 20 chữ · Gia đình (27/11/2026)

- `/learn/decks/[id]` và `/admin/decks/[id]`: bộ Kanji bỏ chế độ "Thẻ", còn 3 chế độ (mặc định Bảng, nhớ ở localStorage `deck-view-kanji`); bộ từ vựng / ngữ pháp vẫn Thẻ|Bảng. Link `?card=` luôn mở dạng Bảng.
- `kanji-deck-views.tsx`: tải mọi thẻ khớp tìm kiếm / tag (100 thẻ mỗi lần, tuần tự); Nhóm 20 chữ dùng `KanjiGroups` (số nhóm theo `order` của thẻ); Gia đình hiện các gia đình có chữ trong bộ, chữ ngoài bộ để mờ, bấm vào mở `/learn/kanji/families?f=`. Chọn / phân trang ẩn ở 2 chế độ này.
- Đã chạy: tsc 2 file sạch (eslint còn 2 lỗi `set-state-in-effect` kiểu cũ); Chrome máy tính với bộ Kanji N2. Chưa xem điện thoại, chưa thử bộ Kanji cá nhân.

---

## Gia đình Kanji + flashcard theo gia đình (27/11/2026)

- `/learn/kanji/families` (tab "Gia đình"): lọc N5–N1, tìm chữ / Hán Việt, sắp xếp **A–Z Hán Việt** (mặc định) hoặc "Mặc định" (cấp dễ trước, gia đình lớn trước — thứ tự tự tính, không phải của trang mẫu). `?f=云` mở một gia đình.
- Dữ liệu `content/kanji-families.data.ts` (382 gia đình, 1702 chữ, dòng = thứ tự A–Z): **chép cách gom nhóm từ superhonki.com/kanji ngày 27/11/2026, chủ sản phẩm cho biết đã được cho phép** (nên lưu bằng chứng cho phép trước khi phát hành). Âm đọc / cấp lấy từ `kanjis` của app; 15 chữ app chưa có hiện mờ: 栗鞄斧雀鳩鴨猪頒烏炒狼龍冒蝶椀.
- API: `GET /kanji/families`; `GET /srs/queue/families?family=<thành phần|all>&mode=learn|review` — dùng thẻ của bộ Kanji hệ thống N5–N1 (tiến độ SRS chung), thứ tự theo gia đình, chung hạn mức thẻ Kanji mới/ngày. UI: `/learn/kanji/{study,review}?family=`, ô "Bộ thẻ" có mục gia đình; ẩn nút Đặt lại khi không phải một bộ thẻ thật.
- Đã chạy: vitest `src/srs src/content/kanji-families`, tsc file UI sạch, watcher API 0 lỗi; Chrome máy tính: danh sách A–Z, lọc N5, trang gia đình 云, học `family=云` và `all`. **Chưa kiểm:** điện thoại, chấm thẻ / ôn tập trong chế độ gia đình. ESLint còn 1 lỗi `react-hooks/refs` ở `study-session.tsx` (đoạn tự phát âm, không sửa ở việc này).

---

## Furigana ở `/admin/content` (27/11/2026)

- Bảng tab Ngữ pháp và Từ vựng (`components/admin/content-console.tsx`) vẽ `漢[かん]` bằng `JaMarkup` thay vì chữ thô; nút "Furigana: Bật/Tắt" trên bảng, nhớ ở localStorage `np.admin.showFurigana` (mặc định bật). Tắt thì ẩn cách đọc, giữ chỗ nên dòng không nhảy. Form sửa vẫn hiện markup gốc.
- Tab Đơn vị: ô nhập id giáo trình thay bằng `components/admin/textbook-select.tsx` (tìm không phân biệt dấu, phím ↑↓ Enter Esc); bảng hiện tên giáo trình. Bấm Sửa giờ điền sẵn giáo trình đang gắn.
- Đã chạy: tsc + eslint hai file này sạch. **Chưa xem trên trình duyệt** (phiên Chrome đăng nhập vai trò USER).

---

## Mặt thẻ flashcard Kanji và Ngữ pháp (27/11/2026)

- Kanji (`kanji-card-faces.tsx`): trước = chữ; sau = âm Hán Việt, on, kun (tách từ `card.reading`, tối đa 2 âm mỗi loại như lúc đồng bộ); không hiện nghĩa.
- Ngữ pháp (`grammar-card-faces.tsx`): trước = mẫu; sau = nghĩa, cách dùng, ví dụ kèm dịch. `GET /srs/queue` trả thêm `grammarDetail` đọc trực tiếp từ `grammarpoints` đã PUBLISHED.
- Markup `漢[かん]` / `{mẫu}` vẽ bằng `JaMarkup` (`furigana.tsx`), nút あ bật/tắt; dùng cả ở thẻ trong bộ, bài tập; bảng bộ thẻ hiện chữ trơn.
- Đã chạy: vitest `src/srs src/flashcards` 76 đạt, tsc file UI sạch, watcher API 0 lỗi; Chrome máy tính: mặt thẻ ngữ pháp N5 + nút あ, thẻ Kanji. Chưa xem điện thoại.
- Trang bộ thẻ (`deck-cards-manager.tsx`) cho bộ Ngữ pháp / Kanji: bỏ công cụ từ vựng, tìm kiếm cùng hàng với Thẻ/Bảng, Học trỏ `/learn/{grammar,kanji}/study`, quay về khu của mảng; bộ có `systemKey` chỉ đọc (kể cả admin). Bộ từ vựng giữ nguyên. Trang học Ngữ pháp / Kanji xếp bộ N5→N1 (mặc định N5), tiêu đề "Học Kanji mới".
- Khung "Từ AI đã tạo ví dụ nhưng chưa hiện trong thẻ" chỉ còn ở bộ từ vựng. Tab Bảng · Nhóm 20 chữ · Gia đình ở trang bộ Kanji: đã chuyển cho phiên "Phần gia đình kanji" (chưa xác nhận đã nhận).
- Đã xem Chrome máy tính: hai bộ N5, hai trang học; tsc sạch. Chưa xem điện thoại, trang admin, bộ cá nhân ngữ pháp/Kanji, trang bộ từ vựng.

---

## Đồ thị tiến độ theo từng phần Từ vựng · Ngữ pháp · Kanji (27/11/2026)

- `/learn/{vocab,grammar,kanji}` có khối đồ thị riêng ở đầu trang (`components/learn/pillar-progress.tsx`: `ProgressPanel compact` + `ReviewChart`, prop `pillar`); `/learn` vẫn là số gộp. Nhãn "từ / mẫu / chữ" lấy từ `PILLAR_NOUN`; ô giới hạn mới/ngày lưu `newCardsPerDayByPillar[pillar]`.
- Sửa lỗi: `GET /srs/stats` nhận `pillar` nhưng `masteryStats` bỏ qua. Giờ lọc thẻ, tiến độ, phiên học, heatmap và hạn mức theo mảng. Phiên học tính theo bộ thẻ: bộ trộn nhiều loại thẻ sẽ được đếm ở cả hai mảng.
- `SettingsDto.newCardsPerDayByPillar` giờ kiểm tra 1–500.
- Test: `srs.stats-pillar.spec.ts`.
- Sửa lỗi thẻ hệ thống bị nhân bản mỗi lần API khởi động (`system-decks.service.ts`): đồng bộ khớp theo `kanji` / `grammar` (thẻ cũ nhất), không theo `dedupeKey` (bị `FlashcardsService.onModuleInit` đổi). Test `system-decks.service.spec.ts`; vitest `src/flashcards src/srs` 74 đạt. Sau khi API khởi động lại 19:40: 0 thẻ mới, 2235 thẻ được cập nhật.
- Đã xoá 7268 bản trùng (chủ sản phẩm đồng ý); còn 2136 thẻ Kanji + 99 thẻ ngữ pháp hệ thống. Bản sao lưu EJSON: `/root/backups/flashcards-duplicates-20261127.json` (trên VPS, ngoài repo).

---

## Plan Khu Luyện thi JLPT hợp nhất (27/11/2026, đã lưu plan, chưa code)

- Đã chốt và lưu [plans/plan-exam-hub.md](./plans/plan-exam-hub.md) (liên kết chéo `plan-exam-by-source.md`, `ADR-exam-by-source.md`, `plan-three-pillars.md`; ticket `NP-411…414`):
  1. **Hợp nhất `/learn/exam` + `/learn/exams` thành 1 khu Luyện thi JLPT** tại `/learn/exams` (`/learn/exam` redirect sang `/learn/exams?mode=practice`), gắn với **Mức độ muốn thi (`targetLevel`: N5–N1)** đồng bộ giữa `use-exam-level.ts` (`jlpt-exam-level`) và `User.targetLevel` (`GET/PATCH /users/me`).
  2. **Thi thử có tính thời gian (`?mode=mock`):** gồm **Thi theo đề cố định** (giữ nguyên bản in) và **Thi đề xáo trộn** (chỉ lấy từ đề công khai `own | licensed` **cùng đúng 1 cấp `targetLevel` đã chọn**, lắp chuẩn `JLPT_STRUCTURE`, giữ nguyên cụm `stimulus`).
  3. **Luyện tập theo phần (`?mode=practice`):** không giới hạn giờ, chấm ngay từng câu (`POST /exams/attempts/:id/check`), chia **4 kỹ năng (`Từ vựng · Ngữ pháp · Đọc · Nghe`) → các dạng `問題` đúng của cấp đang chọn**, hỗ trợ làm lại câu sai.

---

## Cấu trúc đề N5–N1 theo bảng mới + thẻ trên Khu học tập (27/11/2026, commit `a25fa23`, gộp với học 3 trụ cột)

- Chủ sản phẩm đưa 5 bảng cấu trúc đề (Dungmori) và chốt dùng theo bảng. `jlpt-structure.ts` đổi: N1 文章の文法 4, 中文 8, 長文 3, 統合 2, 主張 3, 聴解 **60 phút**; N2 語形成 3, 文章の文法 4, 中文 8, 即時応答 11, 統合 3; N3 文章の文法 4. N4, N5 giữ nguyên.
- **Khác jlpt.jp** (ghi trong comment đầu file): N1 聴解 55 phút từ 12/2022; N2 聴解 即時応答 12 / 統合 4. Mục "Lệch cần xem" bên dưới đã được thay bằng quyết định theo bảng. Cột "thời gian làm bài" gợi ý và "mục tiêu" trong bảng **chưa đưa vào app**.
- Một nguồn: `LISTENING_LAYOUT` giờ sinh từ `JLPT_STRUCTURE`. Nhập đề: `listDrafts` trả `expectedCount` (`usualCountOf`, bỏ qua sách luyện tập); màn duyệt hiện "Đề N3 thường có 4 câu" khi lệch — chỉ nhắc, không chặn.
- `/learn`: thẻ "Cấu trúc đề thi" (`exam-structure-{slot,card}.tsx`) — chọn N5–N1, nhớ trên máy (`use-exam-level.ts`, localStorage `jlpt-exam-level`); `/learn/exams/structure` mở theo `?level=` rồi đến cấp đã nhớ, nút quay về Khu học tập. Sửa lỗi "blocking route" của trang này.
- Đã chạy: vitest `src/exams src/import src/ai` 471 đạt (1 skip), watcher tsc API 0 lỗi, tsc + eslint file UI sạch; Chrome Live (admin) máy tính: chọn N1, nhớ, mở chi tiết N1/N2; khung 375 px (iframe) thẻ không tràn ngang.
- **Chưa kiểm:** dòng "thường có N câu" trên màn duyệt (chưa mở bản nháp thật); chỉnh khoảng cách nút ở 375 px sau lần xem cuối.
- **Lưu ý:** API khởi động chậm (~5 phút từ "Starting Nest application" đến khi nghe :3000); trong lúc đó UI báo `fetch failed`. Next dev cũng tự khởi động lại khi gần hết bộ nhớ (`memory threshold` trong log ui, ~19:25); ngay sau đó trang tải chậm.

---

## Điều chỉnh plan học 3 trụ cột Từ vựng · Ngữ pháp · Kanji (27/11/2026)

- Chủ sản phẩm chốt điều chỉnh kiến trúc học cốt lõi thành **3 trụ cột đối xứng** trong [plans/plan-three-pillars.md](./plans/plan-three-pillars.md) (đồng bộ với `plan-complete-mvp.md`, `plan-kanji.md`, `TICKETS.md`, `NP-1013…1016`):
  1. `/learn` gom thành 3 cụm chính (**Từ vựng · Ngữ pháp · Kanji**), mỗi cụm có đủ: **Danh mục/Bộ thẻ + Flashcard học mới + Ôn tập FSRS + Bài tập** (cụm Luyện thi/Đề thi giữ riêng).
  2. Có sẵn **5 bộ thẻ mặc định N5–N1** cho Ngữ pháp và Kanji từ dữ liệu `PUBLISHED` (vẫn cho lưu/tạo bộ cá nhân).
  3. **Bài tập** ưu tiên thẻ vừa học hôm nay + đến hạn ôn SRS (`exercise-priority`), kèm nút chuyển sang **Luyện tự do theo cấp N5–N1**.
  4. **Tách kênh FSRS (`pillar`)**: tách hạn mức thẻ mới/ngày và bộ đếm đến hạn riêng cho `vocab`, `grammar`, `kanji`.

---

## Popup tiến độ thu nhỏ / phóng to (27/11/2026)

- `components/progress-popup.tsx`: `useMinimizedPopups` (localStorage `progress-popups-minimized`, đồng bộ giữa các tab), `MinimizeButton` (−), `MiniPopup` (viên tròn: ký hiệu + % + vạch tiến độ, bấm để phóng to).
- Áp cho cả 5 tracker (nhập đề, đọc PDF/kiểm tra file, Mazii, kiểm tra bộ thẻ, tạo ví dụ — thay nút ▲▼ cũ). Nhớ theo từng job, riêng "tạo ví dụ" nhớ chung một khoá.
- Khung nổi ở `app/layout.tsx`: rộng 22rem, `pointer-events-none` (chỉ thẻ / viên tròn nhận click) — popup mới thêm vào đây phải có `pointer-events-auto`.
- Đã chạy: tsc (file tracker + layout) sạch, eslint sạch; Chrome headless 1280 + 375 px với API giả, **chỉ popup nhập đề**: thu nhỏ, nhớ sau F5, phóng to, không lỗi console. 4 popup còn lại chưa bấm thử.

---

## NP-407: hình trong phần 聴解 + bỏ khung "File nghe" ở trang Nhập đề (27/11/2026)

- **Trang Nhập đề** (`exam-import-form.tsx`): bỏ khung "File nghe (聴解)" (tải/gắn theo ObjectId) — file nghe gắn ở màn duyệt, trên từng khối nghe. Route `PUT /api/exam-audio` và API attach vẫn còn (không còn UI dùng).
- **Hình của câu nghe** (phương án vẽ ở 課題理解/ポイント理解, tranh 発話表現): câu có `image` (id = sha256 PNG). `ExamImageService` (`EXAM_IMAGE_DIR`, mặc định `storage/exam-images`) cắt vùng từ ảnh trang (`pageImage`, @napi-rs/canvas) và lưu theo hash; `GET /exams/images/:id` (mọi người đã đăng nhập) + proxy UI `/api/exam-image/[id]`.
- **Tự lấy hình** (`import/pictures.ts`): với PDF có lớp chữ, pdfjs cho vị trí từng ảnh + nhãn `N番` + tiêu đề `問題 N`; ảnh gán cho nhãn gần nhất phía trên (cùng cột trước), chỉ trong phần trang của khối; bỏ ảnh phủ ≥ 60% trang (file scan). Nhãn phải đứng đầu dòng / sau nhãn khác (không lấy `かばん`, `1 番の自転車`). Chạy khi nhập (best effort, PDF ≤ 40 MB) và qua nút "Lấy hình từ PDF". Đo: N3 7/2022 → 問題1 1番, 5番 + 4 tranh 発話表現; N2 12-2025 → 問題1 2番.
- **Cắt tay** (file scan): dưới mỗi câu nghe có "Cắt hình"/"Bỏ hình" → ảnh trang mở ở chế độ kéo chọn vùng (`PagePreview` prop `crop`, Esc huỷ) → `POST drafts/:id/picture {question, page, rect}` / `{question, clear}`; `POST drafts/:id/pictures` = tự lấy. Có hình thì bỏ issue "N番: không đọc được phương án…" và (đủ hình) issue 発話表現 (`settlePictureIssues`).
- Xuất bản mang `image` sang câu hỏi; sit payload/kết quả có `image`; UI làm bài + kết quả hiện hình trên các nút; phương án chỉ nghe xếp một hàng. **Sửa lỗi:** câu nghe hoặc có hình không còn bị đảo thứ tự phương án (`keepsOptionOrder`), phần thi toàn câu nghe không đảo thứ tự câu.
- Test: `import/pictures.spec.ts`, `exam-image.service.spec.ts`, thêm vào `exam-import-listening.spec.ts`; vitest `src/exams src/import src/ai` 426 đạt; watcher tsc 0 lỗi; tsc riêng 7 file UI sạch; oxlint sạch; eslint chỉ còn lỗi cũ ở `exam-sitting.tsx` (setState trong effect, dòng 99/136/194 — có từ trước).
- **Chưa kiểm:** chưa bấm thử trên trình duyệt (tự lấy hình, kéo chọn vùng, xem hình khi làm bài).

---

## Plan đề thi theo nguồn, bỏ ngân hàng câu hỏi (27/11/2026, đã duyệt)

[plans/plan-exam-by-source.md](./plans/plan-exam-by-source.md): upload khai báo đề đầy đủ / theo phần / sách luyện tập, xuất bản tạo đề luôn. 3 quyết định ở §8 đã duyệt. Không làm NP-408.
- Giai đoạn 0: không có draft đã xuất bản, không có đề → không cần chuyển đổi.
- Giai đoạn 1.1 xong: `src/exams/assemble.ts` (`examKeyOf`, `partOf`, `assembleExam`) + spec; chưa chỗ nào gọi. `assembleExam` nhận draft đã quy về `{jobId, jobCreatedAt, blockIndex, mondai, section, questionIds, rights}`.
- Đã chạy: vitest `assemble` + `jlpt-structure` 24 đạt, oxlint sạch, watcher tsc 0 lỗi.
- Giai đoạn 1.2 xong (API): upload nhận `kind`/`setName`; `POST admin/import/:jobId/publish-exam {sitting}`; `PATCH admin/import/:jobId {setName?, sittings?:[{from,to}]}`; xuất bản khoá theo draft và tự dựng đề `DRAFT` (`exam-sync.service.ts`). Xoá lần nhập giữ draft đã xuất bản; không bỏ được draft đã xuất bản; job `practice` chưa xuất bản được.
- Đã chạy: vitest `src/exams src/import src/ai` đạt, tsc (watcher + 2 spec) 0 lỗi; thử `publishExam`/`publish` với MongoDB thật trên database tạm (đã xoá collection).
- **Chưa có tới 1.3/1.4:** UI chưa gửi `kind`/`setName`, chưa có nút "Xuất bản đề" / đổi tên kỳ → khối `sitting = unknown` chưa xuất bản được trên UI. Đề `reference` **chưa bị chặn** công khai; UI soạn đề cũ vẫn sửa được danh sách câu của đề nhập.
- Giai đoạn 1.3 xong (API): đề `reference` không công khai được, người học không thấy / không `start` được (admin sit được mọi đề để kiểm, kể cả nháp); đề nhập không sửa được danh sách câu, cấp độ, tổng giờ; `PATCH admin/exams/:id {sectionTimes:{<key>:phút}}` khoá giờ phần; `POST admin/exams/:id/questions` soạn câu trong đề soạn tay; `GET exams?kind=` trả `kind`, `parts`; `GET admin/exams` trả `kind`, `origin`, `rights`, `sections`, `warnings`. Phần "chưa chặn reference / sửa được danh sách câu" ở dòng 1.2 đã hết.
- Đã chạy: vitest `src/exams src/import src/ai` 470 đạt (1 skip), watcher tsc 0 lỗi, tsc 2 spec 0 lỗi; thử tạo / soạn câu / sửa giờ phần / quyền với MongoDB thật trên database tạm (đã xoá collection).
- Giai đoạn 1.4 xong (UI, 27/11): form nhập chọn loại + tên bộ đề; đổi tên kỳ (`exam-import-rename.tsx`); nút "Xuất bản đề" + cảnh báo; admin `exams-console` bỏ tab ngân hàng, thêm editor đề (`exam-admin-editor.tsx`); learn `exams-console` lọc đầy đủ / theo phần. Không còn chỗ nào gọi `admin/exam-questions`.
- Đã chạy: vitest `src/exams` 293 đạt; tsc API + UI sạch; oxlint API 0 lỗi; eslint các file UI sửa sạch (còn 1 cảnh báo `window.location.href` ở learn `exams-console.tsx`).
- Đã kiểm trên Chrome Live (`116.118.9.196:3001`, admin `admin@test.vn`, 27/11): `/learn/exams/structure` (bảng N5–N1), `/admin/exams/import` (3 nút loại đề + ô tên bộ đề, bỏ khung file nghe, 3 lần nhập gần đây), mở duyệt bản nháp `17.N2 12-2025`, `/admin/exams` (bỏ tab ngân hàng, có bộ lọc Tất cả/Đầy đủ/Theo phần/Soạn tay), `/learn/exams` (link Cấu trúc đề thi, tab Đề có sẵn/Đã làm/Thống kê). Chưa bấm xuất bản đề thật & chưa thử 375 px (do chưa có đề công khai).
- Giai đoạn 1.5 xong (tài liệu): NP-408 đóng (không làm), NP-409 thu hẹp, checklist P4-JLPT-06/07, `database.md`, `docs/adr/ADR-exam-by-source.md`.
- Đã bấm thử giao diện (Chrome headless, 375 + 1280 px, **API giả** qua trang tạm đã xoá): form nhập, đổi tên kỳ, xuất bản đề + cảnh báo, sửa giờ phần, mở đề soạn tay, lọc đề người học; không lỗi console, không tràn ngang. **Chưa thử** với đăng nhập admin + dữ liệu thật, chưa làm bài trên đề dựng ra.
- **Đã sửa:** điện thoại (<640 px) ảnh trang mở mặc định (57c20bd) làm CSS ẩn thanh đầu màn duyệt (mất "Thoát", "Danh sách"). Giờ dưới 640 px ảnh đóng mặc định, máy tính giữ mở (`exam-import-drafts.tsx`). Chrome headless 375 + 1280 px, API giả: đạt, 0 lỗi console; lint + tsc UI sạch.
- Việc tiếp: thử bằng dữ liệu thật, rồi giai đoạn 2 (sách luyện tập).

---

## Trang "Cấu trúc đề thi JLPT" N5–N1 (27/11/2026)

> Commit riêng theo yêu cầu, nhưng **phụ thuộc phần 聴解 chưa commit**: các dạng `listening-*` trong `mondai.ts` và `import/listening.ts` (`LISTENING_LAYOUT`, spec import). Chỉ biên dịch / chạy test được khi phần nghe được commit theo.

- **Dữ liệu (một nguồn):** `apps/api/src/exams/jlpt-structure.ts` → `JLPT_STRUCTURE` (N5…N1): phần thi (`language-reading` N1/N2, `language` + `grammar-reading` N3–N5, `listening`) với `titleJa/titleVi/timeMin`; mỗi phần các 大問 theo thứ tự in (`no` đánh lại từ 1 mỗi phần), `nameJa` (`MONDAI_NAME_JA`), `count` (小問数 目安), `options`, `section`; tổng phút/câu. Nguồn + ngày truy cập ghi trong comment đầu file.
- **Số liệu:** giờ theo jlpt.jp `testsections.html` (N1 110+55, N2 105+50, N3 30+70+40, N4 25+55+35, N5 20+40+30); số câu theo bảng Guidebook Executive Summary (`guidebook_s_e.pdf`), 聴解 N1 theo thông báo đổi từ 12/2022 (5/6/5/11/3). jlpt.jp đang **bảo trì** lúc làm (cả web.archive.org bị chặn) → đọc qua bản sao của công cụ tìm kiếm; 用法, 長文, 統合理解, 主張理解 suy từ dòng tổng phụ của bảng — **cần đối chiếu lại** với `jlpt.jp/guideline/pdf/n1.pdf … n5.pdf` khi site mở.
- **Lệch cần xem:** `import/listening.ts` `LISTENING_LAYOUT` để N2 即時応答 11 / 統合理解 3; bảng chính thức ghi **12 / 4** (thông báo 2022 chỉ đổi N1). Spec mới chỉ so **dạng** với `LISTENING_LAYOUT`, không so số câu.
- **API:** `GET /exams/structure` (mọi người đã đăng nhập) trong `exams.controller.ts`.
- **UI:** `/learn/exams/structure` (`app/learn/exams/structure/{page,gate}.tsx` — gate đọc API phía máy chủ; `components/learn/exam-structure.tsx`: tab N5…N1, tổng giờ/câu, mỗi phần một bảng 問題 / dạng (JP + nhãn Việt) / số câu / số phương án, nhóm 文字・語彙 / 文法 / 読解 trong phần gộp). `?level=N3` mở thẳng một cấp. Link từ `/learn/exams` ("Cấu trúc đề thi") và `/admin/exams` ("Cấu trúc đề N5–N1").
- Test: `src/exams/jlpt-structure.spec.ts` (thứ tự khớp `OFFICIAL_MONDAI` + dạng nghe khớp `LISTENING_LAYOUT`, tổng phụ khớp bảng chính thức, giờ); watcher tsc 0 lỗi, route đã map; oxlint sạch (2 cảnh báo cũ ở `exams.controller.ts`). Chưa mở trang trên trình duyệt.

---

## NP-407: đề N3 `Đề thi JLPT N3 7_2022.pdf` sai cấu trúc — đã sửa (27/11/2026)

Job `6b094fd9a0d5cd8d3789453c` (18 trang có lớp chữ, chia sẻ kèm watermark "Group / Yuuki Bùi / Tôi Yêu Ngoại ngữ" rải từng mảnh). Nguyên nhân:
1. **問題2–5 của 文字・語彙 dồn vào 問題1 (34 câu):** NFKC biến `問題 2＿＿＿の…` thành `問題 2___…`, `_` là ký tự chữ nên `\b` trong `MONDAI_HEADING` không khớp; `間題 3`/`間題 5` (gõ/đọc nhầm) cũng không khớp.
2. **Mỗi 問題 nghe thành 2 khối:** đề in tiêu đề `問題 1` riêng một dòng rồi `問題 1 では…` → một khối rỗng (bảng số câu tự sinh) + khối thật.
3. **Watermark dính vào câu:** `Tôi Yêu Ngo1 かど`, `1 栄養 i Ng2 資源`, `読む時間があGroupります` → luật không đọc được, ポイント理解 bị nhận thành 課題理解; dòng "Tài liệu được sưu tầm…" lọt vào bài.
4. **文章の文法 bị báo "AI bịa":** AI ghi ô trống `[19]` (prompt yêu cầu) còn lớp chữ in `19`.
5. Tên đề `unknown`: `2022 年 7 月` có dấu cách; `JLPT・N2・12/2025` là header lặp (noise) nên bị bỏ trước khi đọc tên.

Đã sửa: `MONDAI_HEADING` dùng `(?![0-9A-Za-z])`; `cleanLine` đổi `間題N` → `問題N`; tiêu đề `問題 N` trần + `問題 N …` cùng số → một khối; `clean.ts`: dòng tiếng Việt không có chữ Nhật là rác, `learnNoise` đếm cả dòng watermark tiếng Việt, `noiseFragments`/`stripNoiseFragments` gỡ mảnh watermark dính trong dòng (không gỡ khi là một phần của từ Latin; giữa hai chữ Nhật thì nối liền, trước số thì để một dấu cách); `presentInBlock` so số ô trống bỏ ngoặc (`[19]` = `19` = `(19)`); `normalizeInstruction` đọc `人れる/人る` thành `入れる/入る`; tên đề nhận `YYYY 年 M 月` có dấu cách và header `JLPT・Nx・M/YYYY` (kể cả khi là noise); `listening.ts` tách `1 番 2 番` cùng dòng, 発話表現 luôn cảnh báo cần hình.
- Đo lại trên trang đã lưu: N3 **17 khối** (文字・語彙 7/6/11/5/5 câu đọc bằng luật, 文法 3, 読解 4, 聴解 6/6/3/4/9), tên đề `2022-07`, không còn mảnh watermark. Không lệch đề khác: De_Chinh_Thuc vẫn 63 khối/6 đề/63 có đáp án; N2 12-2025 vẫn 19 khối, giờ tên `2025-12`.
- Test: thêm vào `clean.spec.ts`, `segment.spec.ts`, `listening.spec.ts`, `structure.spec.ts`; vitest `src/exams src/import src/ai` 402 đạt; watcher tsc 0 lỗi; oxlint sạch. Chưa chạy tsc riêng cho spec (RAM còn ~300 MB).
- **Cần làm:** xoá lần nhập N3 cũ rồi nhập lại (bản nháp cũ đã tách sai, không tự sửa được).

---

## NP-407 / NP-410: nhập phần 聴解 (nghe hiểu) + file nghe theo câu / cả phần (27/11/2026)

Trước: mọi khối nghe là `mondai: "listening"`, `structureBlock` bỏ qua → 0 câu (job `6b09400f0557200406493b91`, `17.N2 12-2025 _260410.pdf`: 5 khối nghe trống). Khoá đáp án của khối nghe còn bị khớp nhầm sang `問題N` của 文字・語彙 (cùng số).
- **Dạng mondai mới** (`mondai.ts`): `listening-task` 課題理解, `listening-point` ポイント理解, `listening-summary` 概要理解, `listening-utterance` 発話表現, `listening-quick` 即時応答, `listening-integrated` 統合理解 (`listening` cũ = chưa rõ dạng). `classifyListening` theo lời dẫn (cả kana N4/N5); `optionCountsOf`: quick/utterance = 3. `STIMULUS_KINDS` thêm `listening`.
- **`import/listening.ts`**: bảng 聴解 chính thức theo cấp (`LISTENING_LAYOUT`: dạng + số câu thường gặp); `listeningMondai` = lời dẫn trước, số 問題 sau (chỉ khi đang trong phần 聴解 — 問題 5 có 音声 của Migii không theo bảng). `parseListening` đọc bằng luật, không AI: mỗi `N番` một câu, phương án in sẵn nếu có, không in thì phương án `"1" "2" "3" ("4")`; `質問1/2` thành nhóm chung một bài `listening`; khối không in gì (概要理解/即時応答) tạo số câu theo khoá đáp án, không có thì theo bảng; nối lại lời dẫn bị xuống dòng; bỏ `メモ` và số trang. Issue: `N番` không đọc được phương án (thường là hình), thiếu `N番`, lệch số câu với khoá, 発話表現 cần hình.
- `segment.ts`: khối trong phần 聴解 không đi qua `PartTracker`/bảng đề viết. `keyForBlock` (tách khỏi `runJob`): khối nghe lấy lần xuất hiện **sau** các tờ đề viết, không đủ thì không có khoá.
- **Tự đọc lại** khi API khởi động (`rereadListening`): khối `listening` cũ đang mở, chưa có câu → phân dạng + đọc lại từ text đã lưu, xoá đáp án khớp nhầm. Đã chạy trên VPS: job trên giờ ra 課題理解 5 câu (2番 phương án là hình → `error`), ポイント理解 6, 概要理解 5, 即時応答 11, 統合理解 1番 + 2番 質問1/2.
- **File nghe**: draft có `audio` (file của khối — một 問題 hoặc cả phần nghe), câu có `parsed.questions[i].audio` (file riêng hoặc đoạn `startSec/endSec` của file khối). `POST /exams/admin/import/drafts/:id/audio {audio?, questions?, wholePart?}` (`setDraftAudio`: chỉ khối nghe đang mở, kiểm `assetId` có trong `exam_audio_assets`, `wholePart` gán file cho các khối nghe khác của cùng đề chưa có file). UI proxy `?audio=`. Xuất bản: file khối → một `exam_stimuli` kind `listening` có `audio` đặt trên các câu của khối; câu có clip riêng → `audio` của câu; hash câu nghe theo file+đề+dạng+vị trí (chữ "1番"/"1 2 3" giống nhau ở mọi đề). Sửa tay giữ clip theo prompt.
- UI: `exam-import-draft-audio.tsx` (trên tờ đề của khối nghe): tải/chọn file cho khối, ô "cả phần nghe", từng câu: file riêng hoặc đoạn từ–đến với nút ⏱ lấy thời điểm đang phát. Phương án chỉ nghe chỉ hiện số (duyệt + làm bài). Nhãn tiếng Việt cho 6 dạng trong `MONDAI_LABELS`.
- Test: `import/listening.spec.ts`, `exam-import-listening.spec.ts`, thêm 1 test `segment.spec.ts`; vitest `src/exams src/ai src/import` 395 đạt; watcher tsc 0 lỗi; tsc riêng (3 spec API, 5 file UI) + oxlint + eslint sạch.
- **Chưa kiểm:** chưa bấm thử trên trình duyệt (tải file, cắt đoạn, xuất bản, làm bài nghe); số câu mặc định của 概要理解/即時応答 theo bảng là ước lượng (N2: 5/11) — sửa trong "Chỉnh sửa" nếu đề khác; câu có phương án là hình chưa có cách gắn ảnh.

---

## NP-407: "Nhập file đáp án" theo cấu trúc đề ở Duyệt bản nháp đề (27/11/2026)

Nút "Nhập file đáp án" ở đầu trang duyệt mở một hộp thoại (`apps/ui/components/admin/exam-import-answer-file.tsx`). Trong đó có 4 bước:
1. Tải file mẫu.
2. Chọn hoặc dán file.
3. Xem trước so với đáp án đang có trên bàn duyệt.
4. Lưu.

Định dạng file nằm trong `src/exams/import/answer-file.ts`. Có hai dạng:
- **File mẫu CSV.** Mỗi câu một dòng `de,khoi,dang,cau,dap_an`. File có BOM để Excel đọc được 問題. Phân cách bằng `,` `;` hoặc tab, nên file Excel lưu theo locale VN vẫn đọc được. Tiêu đề cột nhận cả có dấu lẫn không dấu.
  - Dòng có `khoi` thì tìm khối theo `khoi` và bỏ qua `de` (Excel hay biến `2010-07` thành ngày).
  - Dòng không có `khoi` thì tìm theo `de` + `dang` + `cau` (số câu in trên đề).
  - Ô `dap_an` để trống thì bỏ qua.
- **Dạng gọn.** Mỗi đề mở bằng một dòng `[2010-07]` (hoặc `Đề …`). Sau đó mỗi 問題 một dòng như `問題1: 3 1 4 2` hoặc `31422`. Dấu `-` nghĩa là câu chưa biết.
  - Đáp án gán theo thứ tự câu của mọi khối cùng 問題 trong đề đó.
  - Số đáp án lệch với số câu thì bỏ cả dòng, không xô lệch đáp án.
  - Lần nhập chỉ có một đề thì không cần dòng tên đề.

API:
- `GET /exams/admin/import/:jobId/answer-file` trả `{fileName, csv}`, kèm đáp án đã lưu.
- `POST /exams/admin/import/:jobId/answer-file` nhận `{text, save?, overwrite?}`. Không có `save` thì chỉ khớp và trả `{matched, problems, given}`. Có `save` thì ghi `answers` của các khối còn mở. Câu trống nhận đáp án từ file; câu đã có đáp án chỉ bị thay khi có `overwrite`. Khối đã xuất bản hoặc đã loại không bị đụng tới và được báo trong `problems`.
- UI proxy: `?answerFile=<jobId>` cho cả GET và POST.

Phần xem trước tính trên đáp án đang có trên bàn duyệt:
- số câu sẽ điền;
- số câu trùng;
- các câu khác đáp án đang có, kèm ô tích "thay bằng đáp án trong file";
- các dòng lỗi, kèm số dòng.

Lưu xong thì đáp án được gộp vào bàn duyệt, và câu nào có đáp án từ file thì hết dấu "AI gợi ý chưa đối chiếu".

Kiểm tra:
- `import/answer-file.spec.ts` (9 test) và `exam-import-answer-file.spec.ts` (4 test). Vitest `src/exams` đạt 238 test.
- Watcher tsc báo 0 lỗi và route đã được map. Kiểm kiểu riêng các file UI và eslint UI đều sạch, oxlint sạch.

**Chưa kiểm:**
- Chưa thử trên trình duyệt với file thật mở và lưu bằng Excel.
- File CSV lưu kiểu "CSV" thường (ANSI/Shift-JIS) sẽ làm hỏng cột `dang`. Cột `khoi` vẫn đủ để tìm khối.

## NP-407: nút "Gợi ý đáp án" ở Duyệt bản nháp đề (27/11/2026)

Đứng ngay trước "Chỉnh sửa" trên đầu mỗi khối đang mở có câu hỏi. AI giải cả khối; **chỉ điền câu còn trống** (đáp án in sẵn không bị thay); không lưu gì cho tới khi xuất bản.
- API: `POST /exams/admin/import/drafts/:id/suggest` → `{ suggestions: {answer, why}[] }` (theo `no - 1`, `answer` 0 = không có). `ExamImportService.suggestAnswers`: chỉ khối `needs_review`/`error` có câu hỏi; `completeAny` thứ tự **task `grammar`**, purpose `exam-import`; không dịch vụ nào trả lời → 503, AI không cho đáp án nào → 422. Prompt/đọc kết quả trong `src/exams/import/suggest.ts` (giữ `<u>`, bỏ furigana; câu ★ giải thích đáp án = phương án ở ô ★). UI proxy: `POST /api/exam-import?suggest=<draftId>`.
- UI (`exam-import-draft-block.tsx`, state nâng lên `exam-import-drafts.tsx` → `suggestById`, giữ dấu khi đổi khối): thông báo "AI gợi ý N câu còn trống…", câu AI chọn khác đáp án đã có, câu AI không trả lời; dưới mỗi câu dòng "AI gợi ý: k — lý do". Câu AI điền mà chưa đối chiếu: ô phiếu đáp án viền đứt màu cam, header đếm "N câu AI gợi ý chưa đối chiếu"; chọn lại đáp án hoặc bấm "Đã đối chiếu" thì hết dấu. Xuất bản (một khối hoặc cả đề) hỏi lại nếu còn câu AI chưa đối chiếu. Lưu chỉnh sửa thì bỏ gợi ý cũ (câu hỏi có thể đã đổi).
- Test: `import/suggest.spec.ts` + `exam-import-suggest.spec.ts` (9 test); vitest `src/exams` 202 đạt; watcher tsc 0 lỗi (route đã map); tsc riêng 3 file UI + eslint UI sạch; oxlint chỉ cảnh báo cũ ở `route.ts:33`.
- **Chưa kiểm:** chưa bấm thử trên trình duyệt (cần đăng nhập admin) và chưa đo độ đúng của AI khi giải; tsc riêng cho 2 spec API chưa chạy (RAM).

---

## NP-407: nhập `De_Chinh_Thuc_N2.pdf` lỗi nhiều — đã sửa (27/11/2026)

File 115 trang scan, 6 đề (2010-07 … 2015-07), mỗi đề kèm trang đáp án riêng. Job `6b08e729c9600d28ac99dbb4` ra 147 khối, 94 lỗi. Nguyên nhân (đọc lại từ trang đã lưu trong DB, không gọi AI):
1. **Trang đáp án thành khối rác (~80/94 lỗi):** đầu trang là `2010年7月新日本語能力試験N2 答案` rồi `問題N` / hàng số câu / hàng đáp án, sang trang sau không có tiêu đề. `ANSWER_MARK` chỉ nhận dòng đúng chữ `答案`, `SHEET_HEADING` chỉ biết dạng `問題 7 12x3(36d)` → mỗi `問題N` của đáp án mở một khối, không đề nào có đáp án.
2. **21/115 trang bị AI từ chối** ("I cannot transcribe this page verbatim … copyright", HTTP 200, `gemini-4-neon-low`) và câu từ chối được **lưu làm nội dung trang**. Mất câu hỏi, mất cả tiêu đề đề 2012/2013/2014 → ngày trên trang đáp án của đề trước đặt nhầm tên cho đề sau.
3. **Ngày trong bài đọc thành đề mới:** `2010年6月28日`, `…2011年11月18日付朝刊` → đề giả 2010-06, 2011-11…, và các dòng sau đó tới `問題` kế tiếp bị bỏ (mất câu 55–59).
4. **Khối "ok" mà sai:** OCR ghi số câu dạng `[1]`, `(11).`, `11.` + `•`, `11.歴` + `1集`, `1) も`; luật đọc hàng phương án thành đề (khối 1: 2 câu rác thay vì 5), validate vẫn qua vì chữ có trong khối.

Đã sửa:
- `segment.ts`: nhận trang đáp án dạng trần (`bareKeyGroups`, trang nối tiếp không tiêu đề), đáp án gắn vào đề **đứng trước** nó; đề mất tiêu đề lấy tên từ đáp án; ngày có `日` không còn là nhãn đề; bỏ chân trang có số trang (`noiseKey`); N2 `問題7` (cùng lời dẫn với `問題4`) theo số → `grammar-form`.
- `rules.ts`: hiểu `[n]`/`【n】`/`(n)`/`(n).`/`n.`/`n)` + phương án `1)`, `•`, `1集`; bỏ khung `(問題例)`…`解答用紙`; prompt chứa số phương án hoặc phương án nuốt câu sau → trả `null` (sang AI).
- AI: `src/ai/ocr-refusal.ts` nhận câu từ chối; `ocrExamPageText` bỏ qua và hỏi dịch vụ của **nhà cung cấp khác** (cùng `provider.id|baseUrl` không hỏi lại), cả hai từ chối → `{ refused }`. Import: trang bị từ chối không lưu, không tính vào "5 trang liên tiếp → dừng", log ghi rõ trang nào; prompt OCR yêu cầu giữ số phương án 1–4 (không gạch đầu dòng).
- `structureBlock`: kết quả AI phải khớp số câu bảng đáp án (thử dịch vụ thứ 2 nếu lệch); khối sát trang chưa đọc được có issue `trang N: AI chưa đọc được…` (trừ khi số câu khớp đáp án). Job resume truyền `job.level` cho segment.
- Đo lại trên chính các trang đã lưu: **147 → 63 khối, đúng 6 đề, 63/63 khối có đáp án điền sẵn, 34 khối câu đơn đọc bằng luật khớp số câu**; còn lại (đọc hiểu, khối dính trang bị từ chối) đi AI.
- Test: vitest `src/exams src/ai src/import` 370 đạt (spec mới: `ocr-refusal.spec`, `exam-import-structure.spec`, thêm case trong `segment/rules/exam-import-retry/ai-complete-any`); watcher tsc 0 lỗi; tsc riêng các spec đổi đạt; oxlint không cảnh báo mới.
- **Chưa làm/chưa kiểm:** chưa nhập lại PDF thật (cần user: xoá job `6b08e729…` rồi nhập lại; OCR ~50 phút). Chưa biết Claude (`custom`, thứ tự ocr-exam 5) có chép được 21 trang Gemini từ chối không. Kiểm tra độ đúng của AI với khối đọc hiểu chưa đo được nếu không gọi AI.

---

## Bỏ "Góp ý & báo lỗi" (báo lỗi thẻ) — dùng Hộp thư phản hồi (26/11/2026)

User yêu cầu bỏ vì đã có Hộp thư phản hồi. Đã xoá: trang `/admin/reports` + `card-reports-console.tsx` + mục menu trong `admin-shell.tsx`; nút cờ "Báo lỗi thẻ" + `card-report-dialog.tsx` trong phiên ôn (`study-session.tsx`). Banner `?card=` ở `deck-cards-manager.tsx` đổi chữ trung tính. **Giữ nguyên**: API card-report backend + dữ liệu cũ (không còn UI gọi, có thể dọn sau); câu chữ "báo lỗi thẻ" trong `/privacy`, `/terms`, `legal-contact.tsx` chưa sửa. `.next/types/validator.ts` cũ còn trỏ `/admin/reports` → tsc báo lỗi đến khi build/dev lại.

**Cập nhật:** nút cờ "Báo lỗi thẻ" trên flashcard đã quay lại để test hộp thư — `components/learn/card-feedback-dialog.tsx` gửi `POST /api/feedback` (`source` translation/vocabulary, `targetId` = id thẻ, `context` = mặt trước — mặt sau), hiện cho mọi bộ thẻ. Báo lỗi vào **Hộp thư phản hồi** (`/admin/feedback`), không còn vào `card_reports`. Người học theo dõi ở **`/account/feedback`** (menu tài khoản → "Báo lỗi & góp ý"; `/account` hiện 3 mục mới nhất): lọc theo trạng thái, bấm mở xem ngữ cảnh + dòng thời gian xử lý + ghi chú admin. API `GET /feedback/me` giờ trả `history` (from/to/note/at, **không** lộ admin nào xử lý — `FeedbackService.shapeMine`, có test). Placeholder ghi chú admin báo "người gửi sẽ thấy". Chưa test khi đăng nhập thật. **Dẫn tới lỗi:** `FeedbackService.resolveTargets` (2 query/trang, có test) phân giải `targetId` → thẻ + bộ thẻ; `adminList`/`adminDetail` trả `target` ({cardId, front, deckId, deckTitle, shared}) — `FeedbackModule` đăng ký thêm model `Flashcard`/`FlashcardDeck` (chỉ đọc). Chi tiết hộp thư có nút **"Mở thẻ để sửa"** → `/admin/decks/{deckId}?card={cardId}` (mở sẵn form sửa); danh sách hiện chip "Thẻ X · bộ Y"; banner trong deck có link quay lại Hộp thư. Chưa kiểm với dữ liệu thật (truy vấn DB bị chặn).

---

## NP-1004…1012 — Học ngữ pháp theo nguồn Super Honki (27/11/2026)

**Phân loại + form sửa chi tiết (26/11, 19:30):** phần lớn nằm trong commit `2d9e8fc` (phiên khác commit giữa chừng); phần sửa sau đó (endpoint `browse`, DTO của form sửa, `editedAt`) nằm ở commit kế tiếp.
- Duyệt theo cấp độ (nhóm) / chủ đề / bối cảnh / giáo trình (bài) / tìm kiếm: `lib/grammar-catalog.ts` + `components/learn/grammar-explorer.tsx`, dùng chung `/learn/grammar` và `/admin/content/grammar-import`. API `GET (admin/)content/grammar/browse` — KHÔNG đặt tên đoạn đường dẫn là `index`, Next.js nuốt mất.
- Sửa ngữ pháp đầy đủ trường: `components/admin/grammar-editor.tsx` (cả ở `/admin/content` tab Ngữ pháp). Sửa nội dung đặt `editedAt`; importer bỏ qua bản ghi đó.
- Đã import lại: 630 mẫu có nhóm, 391 có lưu ý, 445 có mẫu so sánh; N5 vẫn PUBLISHED. Sao lưu: `data/grammar/backup-grammarpoints-20261126-2.ejson`.
- Chưa có: tên bài giáo trình (UI hiện "Bài n"); chưa thử màn hình điện thoại; chưa bấm publish hàng loạt trên UI.

**Trang reload liên tục (26/11, đã sửa):** `next dev` chạy lâu gửi HMR `type:"restart"` cho chunk entry ~2 lần/giây → trình duyệt tải lại mãi (mọi trang, kể cả `/`). `pm2 restart ui` là hết; nguyên nhân gốc trong Turbopack chưa rõ. Kiểm nhanh: mở WebSocket `ws://localhost:3001/_next/hmr?id=x` và đếm message `restart`. **Tái phát 30/11:** `/admin/import` tự tải lại ~1 lần/giây (~2.200 lần trong 50 phút). Mỗi lần tải log UI in `✓ Compiled in 2ms` dù không file nào đổi, và `hmrVersion` trong message `turbopack-connected` tăng 1. Dev server khởi động lại lúc 07:38 vẫn lặp tiếp, vì cache Turbopack trên đĩa (`apps/ui/.next/dev/cache`, ~900 MB) giữ lại trạng thái lỗi. Cách sửa: `pm2 stop ui && rm -rf apps/ui/.next/dev && pm2 start ui` (lần biên dịch đầu mất ~10 s). Sau đó `hmrVersion` = 0 và đứng yên. Đã tắt cache đĩa này trong `apps/ui/next.config.ts` (`experimental.turbopackFileSystemCacheForDev: false`, commit `5a1cd00`), nên giờ `pm2 restart ui` luôn khởi động sạch; đổi lại mỗi trang phải biên dịch lại ở lần mở đầu sau restart (~5–10 s). Nếu vẫn tái phát thì lỗi nằm trong bộ nhớ của Turbopack chứ không phải cache, và chỉ cần restart. Cùng lượt: `/learn/grammar/study` đưa `getSession` vào Suspense (hết lỗi Blocking Route). Còn thấy: màn học ngữ pháp mặc định chọn bộ thẻ đầu tiên nên admin chưa lưu mẫu nào sẽ thấy trống.

**Plan tổng thể MVP:** [plans/plan-complete-mvp.md](./plans/plan-complete-mvp.md) — lát dọc A (commit bảo vệ working tree) → B (grammar end-to-end) → C (P4 + NP-021) → D (verify P5 live) → E (production gate). Grammar ở đây là Slice B.

**Sửa lỗi chặn NP-1005…1010 (26/11, giờ máy chủ; chưa commit)** — các dòng cũ bên dưới về mapping/`--write` đã lỗi thời:
- Mapper đọc đúng `theme`/`ctx` (mảng) và `book` (`[[id,unit,order]]`), cấp độ viết hoa. Đã chạy lại import `--write`: 630 DRAFT, chủ đề 565, bối cảnh 630, giáo trình 506 (khớp nguồn). Bản sao lưu trước khi chạy: `apps/api/data/grammar/backup-grammarpoints-20261126.ejson`.
- `GET /content/grammar/:id` và `saveGrammar` chỉ nhận `PUBLISHED`. Admin list nhận `status` (`AdminContentQuery`), gateway admin content giờ chuyển query string.
- Bộ lọc học thẻ đã gắn vào URL queue. Chi tiết ngữ pháp: `components/learn/grammar-detail.tsx` (furigana `漢[かん]`, `{…}` tô đậm), console `/admin/content/grammar-import` bấm vào mẫu để xem.
- Đã chạy: vitest content+srs+flashcards 96 đạt, tsc API + UI sạch. **Chưa bấm thử trình duyệt.** Chưa chạy `grammar:catalog` (sẽ tạo unit PUBLISHED).
- **Đã publish 99 mẫu N5** theo yêu cầu user (26/11, cập nhật thẳng DB nên không có audit log); N4–N1 vẫn DRAFT. Kiểm qua API + gateway: N5 total 99, chi tiết 200, N4 0.
- Còn lại: `textbookId` dạng chuỗi gây 500; `kind=GRAMMAR` vượt hạn mức thẻ mới/ngày; dedupe thẻ theo nội dung; import ghi đè trường admin sửa; preview bị giới hạn body 400 KB; console chỉ hiện 100 mẫu; thẻ flashcard còn hiện markup thô; bộ lọc chủ đề UI thiếu nhãn.

Slice dọc đã dựng (tsc API + UI sạch, 3 test parser xanh, lint không lỗi mới):
- **ADR** `docs/adr/ADR-grammar-source.md`: provenance + import preview, KHÔNG chạy JS tải từ mạng, không publish nội dung Super Honki trước khi xác nhận quyền/attribution. Ticket `docs/issues/NP-1004…1012.md` + index `README.md`/`TICKETS.md` (P11, song song P11-1101… — coi grammar là feature riêng).
- **Schema** `content/schemas/grammar-point.schema.ts`: + `sourceProvider/sourceKey/sourceHash/…` (index unique thưa `(sourceProvider,sourceKey)`), `pattern, coreExplanation, forms[], explanations[], senses[] (n/label/explanation/examples), themeIds[], contextIds[], textbookRefs[] {textbookId,unitId,order}, compareWith[]`. Level giữ `string` (không enum) để không phá dữ liệu cũ.
- **Importer lõi** `content/grammar-source.ts` + spec: `parseRegisteredJson` chỉ nhận wrapper `SB.register({...})` (chống function/require), `mapSuperHonkiPattern` map `theme/ctx/book` (chuỗi `minna,1,1` → refs). **Chưa có**: loader Mongo + endpoint admin preview/commit + import 630 mẫu thật (chưa gọi API Super Honki).
- **API** `content`: `listGrammar` + theme/context/search; `grammarFacets()` (aggregate PUBLISHED); `saveGrammar` (flashcards) dùng `grammarBack` mới (meaning+core+forms+1 ví dụ).
- **UI** mới: `/learn/grammar` (browser: tab cấp + tìm + chủ đề), `/learn/grammar/[id]` (chi tiết + nút `SaveGrammarButton`), gateway `/api/grammar/[[...route]]` (public), gạch "Ngữ pháp" vào `/learn`.
- **NP-1004 được user cho phép crawl/lưu DB** (27/11/2026). Đã thêm `apps/api/scripts/import-grammar-superhonki.mjs` + script `grammar:import`; cache tại `apps/api/data/grammar/superhonki/` (gitignored). Dry-run đã crawl đủ **N5 99 + N4 94 + N3 143 + N2 149 + N1 145 = 630**. Lệnh ghi DB là `node apps/api/scripts/import-grammar-superhonki.mjs --write`; script upsert collection `grammarpoints`, DRAFT khi insert, giữ status cũ khi re-import. Đã sửa conflict `tags` (không còn ghi cả `$set` và `$setOnInsert`) và MongoDB parallel-array index (theme/context index tách riêng); cần build/restart API để Mongoose tạo index mới trước khi chạy lại import.
- **Còn làm (theo ticket):** NP-1006 cần chạy `--write` được cấp quyền + admin preview/commit; NP-1009/1010 UI flashcard học theo queue FSRS (hiện mới là xem/lưu, chưa có màn lật thẻ riêng cho ngữ pháp); NP-1011 bài tập; NP-1012 console admin + audit. Chưa đụng issue GitHub.
- **Bổ sung mẫu Minna còn thiếu (30/11):** đối chiếu DB với bản Super Honki trong cache (khớp 630/630 ở cấp, tên, nghĩa, bài, số ví dụ) và tên bài trên vnjpclub.com/minna-no-nihongo. `apps/api/scripts/seed-grammar-minna-gaps.mjs` (`--write`, chạy lại không ghi đè) đã thêm 8 mẫu DRAFT `sourceProvider: nihongopath` (bài 5, 24, 26, 33, 35, 42, 49) và gắn `n4-078` vào bài 26 (đặt `editedAt` nên importer bỏ qua bản ghi này; backup `apps/api/data/grammar/backup-minna-gaps-*.ejson`). Chờ chủ sản phẩm duyệt rồi publish; chưa xem trên trình duyệt. Đã sửa furigana thứ trong tuần `…曜日[…ようひ]` → `…ようび` ở 14 mẫu (7 PUBLISHED) và 2 flashcard ngữ pháp N5 (37 chỗ); 14 mẫu được đặt `editedAt` nên importer bỏ qua; backup `apps/api/data/grammar/backup-furigana-*.ejson`. File cache nguồn giữ nguyên. `出発日[しゅっぱつひ]` → `しゅっぱつび` ở `n3-095` (DRAFT) cũng đã sửa theo cùng cách.

---

## Popup Furigana + gạch chân từ PDF scan (26/11/2026, đã gộp main: d0c0e2a)

- **Popup Furigana** (`components/admin/furigana-popover.tsx`, thay `window.prompt`): hiện cạnh chữ đang chọn (điện thoại: đầu màn hình), tự điền cách đọc từ `POST /api/flashcards/reading` (kuromoji), chip gợi ý, xem trước, Enter lưu, Esc huỷ, "Bỏ furigana"; từ lẫn kana đặt cách đọc riêng trên chữ Hán (`rubyOverKanji`, có ô bỏ chọn). Chọn chữ: `pickFurigana()` trong `rich-input.tsx`. Đã chạy Chromium headless với API đọc giả (lưu, undo/redo, sửa, bỏ, Esc, 390px; trang tạm đã xoá).
- **Gạch chân của PDF scan**: trước đây prompt OCR không yêu cầu nên mất hết. Giờ `ocrExamPageText` yêu cầu `<u>…</u>`; `import/ocr-marks.ts` gỡ thẻ thành `Mark` (text vẫn thuần cho tách khối/AI), gắn lại như PDF chữ. Nút "Bổ sung furigana" (`backfillMarks`) với trang scan: đọc lại bằng AI **ở nền** (`markScans`, trả `scanning`), lưu mark theo trang, chỉ sửa bản nháp mở và trường chưa định dạng; tiến độ ở nhật ký lần nhập. API restart sẽ dừng việc nền — bấm lại.
- Vitest `src/exams` + `ai-complete-any` 182 đạt, tsc API + UI đạt. **Chưa thử OCR thật**: model có nhận ra gạch chân hay không phụ thuộc dịch vụ ở tab "Đọc PDF đề thi".
- **OOM khi biên dịch đã sửa (26/11/2026):** `nest start --watch` cần ~700 MB heap trở lên nhưng bị `NODE_OPTIONS=--max-old-space-size=700` (từ `.env`) giới hạn → exit 134, pm2 restart, `dist/main` cũ mồ côi giữ cổng 3000. Script `dev` của API giờ truyền `--max-old-space-size=1280` (cờ dòng lệnh thắng `NODE_OPTIONS`; API con vẫn 700). Đã dọn tiến trình mồ côi, thử 2 lần biên dịch lại: không sập, RSS đỉnh ~1 GB. Nếu `EADDRINUSE` lại xuất hiện: PPID của `dist/main` phải là tiến trình watch; nếu không thì `pm2 stop api`, kill `dist/main`, `pm2 start api`.

---

## `/admin/ai` thiết kế lại (26/11/2026)

Một cột: đầu trang gọn + nút "Thêm dịch vụ" mở form (tự mở khi chưa có dịch vụ); tab tác vụ chia 2 nhóm, tự xuống dòng (trước bị cắt); danh sách là chuỗi ưu tiên đánh số nối bằng đường dọc. Tải lỗi (vd. API đang restart → 500 `ECONNREFUSED`) hiện thông báo + "Thử lại", không còn báo "0 dịch vụ". Đã chụp Chromium headless dữ liệu giả (850, 1100, 360 px; sáng/tối; lỗi, rỗng) qua trang tạm đã xoá; chưa thử đăng nhập thật. tsc đạt; ESLint còn 4 lỗi `set-state-in-effect` cũ.

Kéo thả đổi thứ tự: `components/admin/use-drag-reorder.ts` (pointer events, không thêm thư viện), tay nắm trên mỗi dịch vụ; thả là lưu qua `services/reorder`, Esc huỷ, ▲▼ và phím mũi tên vẫn dùng được. Đã thử chuột + cảm ứng giả lập (CDP) trên Chromium headless, API giả; chưa thử máy thật.

---

## Admin: Hạn mức & gói + Hộp thư phản hồi làm lại UI (26/11/2026)

- **Hạn mức & gói** (`/admin/entitlements`): `entitlements-console.tsx` (khung: thống kê, thêm tính năng + gợi ý, tìm, toast) + `entitlement-card.tsx` (một tính năng). Mỗi gói một ô: **Số lượt / Vô hạn / Không cấp** — đúng ngữ nghĩa API: không có dòng gói = 403, `null` = vô hạn, số (kể cả 0) = giới hạn. UI cũ hiện "—" cho gói không có dòng và lưu khi rời ô (select hay hụt); giờ là bản nháp + nút Lưu/Huỷ, công tắc bật/tắt lưu ngay.
- **Xoá cấu hình**: `DELETE /admin/entitlements/features/:featureKey` (`@ContentAdmin`, audit `before`), `EntitlementsService.deleteFeature` (404 nếu không có); proxy UI thêm `DELETE`. Xoá xong tính năng **không còn bị giới hạn**; reservation/usage giữ nguyên.
- **Hộp thư phản hồi** (`/admin/feedback`): `feedback-console.tsx` (2 cột: danh sách + chi tiết; điện thoại mở chi tiết thay danh sách) + `feedback-detail.tsx` (đề xuất, lịch sử dạng timeline, ghi chú + đổi trạng thái). API: `adminList` trả thêm `counts` theo trạng thái (cùng bộ lọc nguồn — trước đây tab khác luôn 0); `adminDetail` populate `history.by` → tên/email admin thay vì id. Có "Tải thêm" (page), tìm trong trang đã tải.
- Đã chạy: tsc API + UI, eslint 4 file UI, vitest `src/entitlements` (26) + `src/feedback` (7, thêm 1 spec counts). Chụp Chromium headless 1280/390 với dữ liệu giả (trang preview tạm đã xoá). Đã `pm2 restart api` (route DELETE trả 401 khi chưa đăng nhập). Chưa thử với đăng nhập admin thật.

---

## Thứ tự model đọc PDF (26/11/2026)

`/admin/ai`: thêm 2 tab thứ tự `ocr-exam` (chép trang đề scan + tách khối) và `ocr-vocab` (PDF từ vựng scan), lưu ở `taskPriority`, chỉnh tay (benchmark không đụng); chưa chỉnh thì theo `priority`. Kiểu `OrderTask` (`ai-benchmark.ts`, UI `lib/ai-benchmark-score.ts`). Lịch sử gọi AI có mục đích `exam-import` ("Đọc đề thi từ file PDF"), lời gọi tách khối ghi `Tách khối n`. Model chỉ nhận chữ không còn bị khoá khi từ chối ảnh (cả đề lẫn từ vựng). Vitest `src/ai src/exams src/import`, typecheck API + UI đạt; ESLint `ai-services-console.tsx` còn 4 lỗi `set-state-in-effect` có từ trước. Chưa thử trên trình duyệt.

---

## NP-407: nhập sách drill và chịu lỗi AI (26/11/2026)

File `Drill_&_Drill_N2-Moji_Goi.pdf` (167 trang scan) nhập ra 27 khối, 18 lỗi: sách không có tiêu đề `問題`, và AI trả HTTP 503.

- `import/drill.ts`: `segmentBlocks` nhận sách drill (câu `【n】`, gần như không có `問題`): mỗi đợt `第N回`/câu dẫn một khối, dạng theo banner, đáp án `【n】正解x` ghép theo dạng + số câu (không chắc thì để trống). `rules.ts` nhận số câu 3 chữ số.
- `import/retry.ts`: không dịch vụ nào trả lời thì chờ 15/30/60/120/180 s rồi thử lại. Trang OCR hỏng không được lưu, đọc lại cuối lượt; 5 trang liên tiếp hỏng → job `error`. `completeAny` thử lần lượt các dịch vụ khi tách khối.
- OCR đề: Gemini trả text thường (trước bị ép JSON), prompt giữ `【n】`/`正解`/`第N回`; model chỉ nhận text (400 `content must be a string`) không còn bị khoá 1 giờ.
- Đã chạy: vitest `src/exams` + 3 spec AI (212 đạt, 1 skip), typecheck. `ai-antigravity-cli.spec` từng timeout 5 s một lần khi chạy cả `src/ai`, chạy lại đạt.
- **Chưa nhập lại file thật**: test dùng text tự viết theo bố cục sách; chưa biết OCR thật đọc banner/ngoặc/đáp án ra sao. Gạch chân từ được hỏi (漢字読み, 表記) không có ở bản OCR — người duyệt phải thêm.

---

## P5: kiểm chứng trên máy chủ (26/11/2026)

- Đạt: 148/151 route admin trả 403/401; khoá tài khoản; audit trước/sau (trạng thái, gói, hạn mức); phản hồi và lịch sử; quota 429, 403, đổi gói, sửa limit có hiệu lực ngay. Chi tiết trong `issues/NP-024, 025, 501…503`.
- Đã sửa: để trống limit (không giới hạn) bị 400 — `entitlements.controller.ts` + `entitlements.controller.spec.ts` (chưa commit lúc ghi mục này). 26 spec, typecheck, oxlint `src/entitlements/` đạt.
- Checklist: P5-FEEDBACK-01/02, P5-ADMIN-04 → `[x]`; NP-025, NP-503 `done`. Tổng 103/193. Mục này thay số liệu P5 ở phần đồng bộ 25/11.
- Còn: audit phản hồi thiếu trước/sau; 5 request song song ở lượt cuối đều 429; chưa thử đổi role `SUPER_ADMIN`, USER mở `/admin`, `/account`, lịch sử báo lỗi thẻ, reset kỳ, `ALLOW`. Chưa đụng issue GitHub.
- Bẫy: `pm2 restart api` / watch rebuild có thể để lại `node dist/main` mồ côi giữ :3000 (tiến trình mới thoát code 1) → kill rồi restart. Sửa code API sẽ giết job nhập PDF đang chạy.

---

## NP-407: bàn duyệt bản nháp đề (UI mới, 25/11/2026)

Giới hạn PDF nhập đề: **100 MB** (27/11/2026; trước 50 MB; nhập từ vựng vẫn 50 MB). Route UI `/api/exam-import` giờ **stream** body sang API (`duplex: "half"`) thay vì `arrayBuffer()`, Next không giữ thêm bản 100 MB; API vẫn giữ PDF trong RAM suốt job (multer memoryStorage). Đứt kết nối giữa chừng → 502 có thông báo. Chưa thử file lớn thật; RAM trống lúc sửa chỉ ~170 MB.

Sửa rò bộ nhớ khi OCR PDF scan (file 43 MB, 167 trang từng bị earlyoom tắt API ở trang 94): trang được render từ tài liệu đang mở (`renderPage`), canvas thu về 1×1 sau khi xuất PNG, `ProsePdf.close()` / `loadingTask.destroy()`. Đo với OCR giả: 167 trang đỉnh 446 MB RSS. Chưa nhập lại file thật với AI. `parsePdf` (nhập từ vựng) vẫn chưa destroy tài liệu sau khi đọc.

`/admin/exams/import/[id]/drafts` thiết kế lại: phủ toàn màn dưới header; danh sách khối bên trái, mỗi lần một khối hiển thị như tờ đề, ảnh trang PDF bên cạnh, phiếu đáp án ở đáy (phím 1–4, ↑↓, J/K, Ctrl+Enter). File: `exam-import-drafts.tsx` (khung + danh sách), `exam-import-draft-block.tsx` (một khối), `exam-import-draft-model.ts` (kiểu + helper); style `.exam-desk` trong `globals.css` (sửa CSS xong phải `pm2 restart ui`). ESLint + tsc UI sạch; chụp Chromium headless với dữ liệu giả (máy chủ không có font Nhật). Chưa thử với dữ liệu/đăng nhập thật: xuất bản, loại, lưu chỉnh sửa.

- Furigana: lưu dạng `<ruby=まね>真似</ruby>` (cạnh `<b><i><u>`); nút "Furigana" trong trình soạn (`editFurigana` ở `rich-input.tsx`); hiển thị qua `FormattedText`; `stripFormat` ở API (`mondai.ts`) và UI bỏ cả cách đọc. `PassageText` căn phải dòng nguồn cuối bài（…『…』…／…による）. Nhập PDF (có lớp text) **tự nhận** furigana (chữ kana cỡ ≤65% nằm trên kanji; được bỏ khỏi text trang) và gạch chân (nét ngang sát dưới dòng, bỏ viền bảng): `import/marks.ts`, đánh dấu lưu ở `exam_import_job_pages.marks`, gắn vào bản nháp sau bước kiểm (`withMarks`). Trang OCR không có. Lần nhập cũ: nút "Bổ sung furigana" ở bàn duyệt (`POST /exams/admin/import/:jobId/marks`, `backfillMarks`) — chỉ khối chưa xử lý, field chưa ai định dạng, đồng thời xoá dòng furigana rác trong text. Đã chạy cho job `6b064c846d629eaaa1a0b505` (258/469 khối; sao lưu trước đó: `apps/api/storage/exam-import/backup-drafts-<job>.ejson`, bị dọn sau 30 ngày). Thử 40 trang đầu `40 de thi n2`: 96 furigana, 118 gạch chân.

- Câu sắp xếp ★: đề lưu 4 ô `___ ___ _★_ ___`; `findStarSlots` đọc vị trí ★ từ nét kẻ trong PDF (không đủ đúng 4 ô → giữ nguyên ★ đơn, không đoán). `components/star-sentence.tsx` (bấm/kéo cụm vào ô, cụm ở ô ★ là đáp án) dùng ở bàn duyệt và `exam-sectioned.tsx`; `exam-sitting`/luyện tập chưa dùng. Đã bổ sung job `6b064c84…` (131/139 câu có ô; 8 câu cần sửa tay; sao lưu `backup2-drafts-*.ejson`). 5 câu star đã xuất bản trong ngân hàng không được cập nhật.
- Bàn duyệt trên điện thoại: bàn phủ cả header site dưới `lg`; mở ảnh trang thì chia đôi, nút “Mở rộng” cho ảnh chiếm cả vùng (phiếu đáp án vẫn còn), −/+ phóng 100–300%; <640px ẩn header bàn và tiêu đề khối khi đang xem ảnh. “Các lần nhập gần đây” thiết kế lại thành thẻ (`exam-import-recent.tsx`, tách khỏi `exam-import-form.tsx`): ô cấp độ, tên file, trạng thái tiếng Việt, ngày giờ, số trang, thanh khối ổn/lỗi, nút Duyệt bản nháp/Log/Xoá. Đã chụp thử 360×710 Chromium headless, dữ liệu giả; chưa thử trên máy thật. Badge “Issues” của Next dev trên các trang admin là lỗi `Date.now()` prerender có sẵn, chưa xử lý.
- Cỡ chữ: `<size=80|125|150>` — 4 nút "Cỡ chữ" trong trình soạn (`execCommand fontSize`). Đổi cỡ một phần bên trong đoạn đã đổi cỡ có furigana có thể làm chữ có furigana mất cỡ. Đã thử thêm/sửa/bỏ/undo trên Chromium headless (dữ liệu giả), spec `exam-import-update` 8/8.

---

## Đồng bộ trạng thái ticket (25/11/2026)

`docs/TICKETS.md`, `docs/issues/README.md` và frontmatter đã khớp nhau: NP-022 `done`; NP-407, NP-501/502/503 `partial` (chờ verify thật). Checklist P5-ADMIN-04, P4-JLPT-05, P4-JLPT-07 là `[~]` (đã code, chưa verify thật); P5-SEC-01 `[x]` và NP-504 `done` (151 route admin, 0 thiếu guard quyền). Tổng 100/193. Chưa đụng issue GitHub: #2, #6–#9 còn open dù ticket file đã `done`.

---

## P4 — NP-407: màn duyệt bản nháp đề (mới thêm)

Trước đây import PDF tạo `exam_import_drafts` nhưng UI không có chỗ xem → thêm:
- `apps/ui/app/admin/(panel)/exams/import/[id]/drafts/page.tsx` + `components/admin/exam-import-drafts.tsx`: xem khối 問題, text gốc, chọn đáp án, Xuất bản / Loại.
- `app/api/exam-import/route.ts`: gateway `?drafts=`, `?publish=`, `?discard=`.
- Link "Duyệt bản nháp" ở tracker (✎), trang log, và danh sách "Các lần nhập gần đây" trên `/admin/exams/import`.
- Một PDF nhiều đề: bản nháp nhóm theo `sitting`, lọc theo đề, nút "Xuất bản N khối đã đủ đáp án" (xuất bản tuần tự, dừng ở lỗi đầu tiên). Chưa có sửa nhãn đề; chưa ghép các câu cùng đề thành bài thi (NP-408/409).
- **Sửa pipeline theo file thật `40 de thi n2.pdf` (473 trang, 34 đề):** (1) `prose.ts` sắp dòng từ dưới lên → đảo ngược mọi trang → sửa y giảm dần; cap trang 300→600 + log cảnh báo khi cắt (`totalPages`); (2) nhãn đề `N2 - 4 …` dính vào dòng đầu trang nay nhận được và bị cắt khỏi nội dung, ngày `YYYY年M月` chỉ tính trên dòng ≤30 ký tự; (3) trang `N2-x 解答` (hàng số câu trên hàng đáp án, `問題 1 5x1(5d)`) không còn thành khối rác mà parse thành `sheetKeys[sitting]` → điền sẵn đáp án vào bản nháp theo đề + số 問題; (4) `q.no` luôn đánh lại theo vị trí 1..n. Thử cục bộ: 385 khối / 34 đề / 34 bảng đáp án (trước: 500 khối, 15 nhãn lẫn). Còn: một số 問題 chưa nhận dạng (`mondai` null do OCR sai chữ), phần `part` đọc theo header lặp mỗi trang.
- **Đọc bằng quy tắc (NP-407, theo yêu cầu "mỗi phần là 問題 <số> + yêu cầu"):** `import/mondai-table.ts` = bảng 大問 chính thức N1–N5 lấy từ jlpt.jp/guideline/pdf/n1..n5.pdf (N1 13 phần, N2 14, N3 5+7, N4 5+6, N5 4+6; N3–N5 có 2 tờ, số 問題 đánh lại từ 1 — `PartTracker` nhận ra tờ 2 khi số giảm). `segment.ts` dùng số 問題 để điền dạng khi lời dẫn không phân loại được và để phân biệt 語形成/文脈規定 (cùng lời dẫn); lệch nhau thì ghi `note`. `import/rules.ts` `parseByRules` đọc chính xác các dạng câu (kanji-reading, orthography, word-formation, context, paraphrase, usage, grammar-form, star-order): `N）câu` hoặc `N câu`, phương án `1 a 2 b`/`2.b`, bỏ khung ví dụ & chân trang. Service: quy tắc trước → nếu hợp lệ + khớp số câu trong bảng đáp án thì KHÔNG gọi AI (`parsedBy: "rules"`), không thì AI, AI hỏng thì giữ kết quả quy tắc kèm issues. `prose.ts` nhận trang 2 cột (tìm rãnh giữa, đọc cột trái rồi phải) và dùng bề rộng chữ thật. Thử trên `40 de thi n2`: 468 khối; 155 khối đọc bằng quy tắc khớp bảng đáp án, ~206 khối bài đọc cần AI, ~84 lệch số câu + 22 không đọc được (phần lớn do khối bị cắt ở ngắt trang) → rơi sang AI.
- File nghe: form ghi chú chỉ thêm sau khi duyệt xong (AudioLibrary vẫn ở cùng trang, chưa khoá cứng).
- **Chưa verify trình duyệt/DB thật** (chỉ tsc + eslint sạch).

---

## P5 — Admin, Feedback & Entitlements (tiến độ hiện tại)

**Trình tự đã duyệt (quota sau, cấu hình hoá):** NP-024 → NP-025 → NP-504 (SEC+ADR/DOC, làm sau) → quota engine NP-501/502/503 (100% cấu hình hoá theo Q-07: mỗi feature có bật/tắt + limit + chu kỳ + tz reset, sửa trong admin, không cần deploy).

### ✅ Commit 1 — NP-024 (P5-ADMIN-01/02/03): RBAC 403 + no-self-privilege + audit before/after

Đã commit. 487 tests xanh, TSC clean, lint clean.
| File | Nội dung |
|---|---|
| `src/users/admin-rbac.spec.ts` | **MỚI** — RBAC 403 (RolesGuard: USER→ADMIN route 403, ADMIN→SUPER route 403, pass-through) + no-self-privilege (self-promotion/demotion từ chối, ADMIN không chạm admin, SUPER_ADMIN mới đổi role được, role change revoke sessions) — 11 test |
| `src/logs/audit.interceptor.spec.ts` | **MỚI** — audit row mang `before`/`after`/`summary` khi có `attachAuditNote`; không có note → undefined; route không `@Roles` → không ghi; hành động thất bại ghi status — 4 test |
| `src/logs/audit-note.ts` | **MỚI** — `attachAuditNote(req, {before,after,summary})`: snapshot bị `scrub()` (redact secret) + cap 4000 char, gộp vào `request.auditNote`; `AuditRequest = Request & {user?, auditNote?}` |
| `src/logs/audit-log.schema.ts` | `AuditLog` +`before`/`after`/`summary` (Object, cap) |
| `src/logs/audit.interceptor.ts` | `record()` gộp `req.auditNote?.before/after/summary` vào bản ghi (1 hành động admin = 1 row who/what/before/after) |
| `src/users/admin-users.service.ts` | `setRole`: chặn `id===caller.sub` (tự đổi role) + chỉ `SUPER_ADMIN` mới đổi được (lớp service, trên cả `@Roles`); +`readFields(id, fields)` cho controller snapshot before/after |
| `src/users/admin-users.controller.ts` | 4 endpoint (password/status/role/revoke-sessions) gọi `attachAuditNote` với before/after + summary |
| `src/logs/logs.service.ts` | `listAudit` + CSV export trả về `before`/`after`/`summary` |
| `ui/components/admin/logs-console.tsx` | Tab "Thao tác admin" hiện `summary` + khối "Trước → Sau" |

**Bẫy P5 (đọc trước khi code tiếp):**
- `setRole` service: `@Roles("SUPER_ADMIN")` ở route + check `caller.role` + check `id===caller.sub` ở service → 3 lớp. Test service layer riêng (guard không chạy trong unit test).
- Interceptor `.record()` là fire-and-forget (`.catch(() => undefined)`) → test phải chờ flush (setTimeout 0) và mock `req.headers={}` (`clientIpv4` đọc `headers["x-client-ipv4"]`).
- Repo **double-quote** (committed code) nhưng `.prettierrc` ghi `singleQuote:true` và **không được enforce** (file committed fail `prettier --check`). Code mới theo double-quote để khớp. Đừng chạy `prettier --write` (sẽ đổi cả file sang single-quote, diff khổng lồ).
- VPS 4 GB RAM, không swap. Test full suite: `pnpm -C apps/api exec vitest run --no-file-parallelism`.

### ✅ Commit 2 — NP-025 (P5-FEEDBACK-01/02): phản hồi chung + trạng thái + lịch sử xử lý

Code + spec + UI đã có; còn verify API/trình duyệt thật.

| File | Nội dung |
|---|---|
| `src/feedback/schemas/user-feedback.schema.ts` | **MỚI** — `user_feedbacks`: `source` (vocabulary/grammar/transcript/translation/exam/general), `status` (OPEN→IN_PROGRESS→RESOLVED/REJECTED), `history[]` (from→to, by, note, at), index `{status,createdAt:-1}` |
| `src/feedback/feedback.service.ts` | `create` (anti-spam 30/ngày), `myList`, `adminList` (lọc status/source, phân trang), `adminSetStatus` (mỗi đổi trạng thái push 1 entry `history`), `adminDetail` (history đầy đủ) — 6 spec |
| `src/feedback/feedback.controller.ts` | `/feedback` POST + `/feedback/me` (learner) |
| `src/feedback/admin-feedback.controller.ts` | `/admin/feedback` GET/GET:id/PATCH:id, `@ContentAdmin()` |
| `src/flashcards/schemas/card-report.schema.ts` | `CardReport` +`history[]` — đổi trạng thái báo lỗi thẻ cũng ghi lịch sử |
| `src/flashcards/card-reports.service.ts` | `adminSetStatus(caller,id,status)` ghi history (thay findByIdAndUpdate); `adminList` trả `historyCount` |
| `src/users/account-deletion.service.ts` | Xoá `user_feedbacks` khi xoá tài khoản (+ count) |
| `ui/components/account/feedback-panel.tsx` | **MỚI** — panel gửi góp ý + danh sách góp ý của mình (trạng thái + lần xử lý) ở `/account` |
| `ui/components/admin/feedback-console.tsx` | **MỚI** — hộp thư admin `/admin/feedback`: lọc nguồn/trạng thái, đổi trạng thái có ghi chú, mở lịch sử xử lý (ai, từ→đến, khi nào, note) |
| `ui/app/api/feedback/[[...route]]/route.ts` + `ui/app/api/admin/feedback/[[...route]]/route.ts` | **MỚI** — gateway Next → API `/feedback*` (learner) và `/admin/feedback*` (admin) |

**CHƯA LÀM (việc agent kế tiếp, theo thứ tự):**
1. **Verify thật NP-024 + NP-025 + quota engine** (chạy được trên VPS là đóng): API `/admin/users` đổi role + `/admin/logs` kiểm before/after; API `/feedback` POST + `/admin/feedback` đổi trạng thái → kiểm `history`; trình duyệt `/account` (gửi góp ý), `/admin/feedback` (lọc + lịch sử), `/admin/reports` (báo lỗi thẻ, giờ có history). Quota: `/admin/entitlements` (tạo config `ai-sentence-grade`, FREE=3/THÁNG) → thử chấm câu ở `/learn` cho tới khi 429; đổi gói 1 user FREE→VIP ở bảng Người dùng → chấm lại không còn chặn.
2. ✅ **NP-504 (P5-SEC-01)**: đã rà least privilege toàn endpoint admin, gồm `admin/entitlements`; tất cả controller admin đều có `@ContentAdmin()`/`@Roles`, không phát hiện endpoint thiếu authorization check. Security review focused không có finding confidence ≥8/10. **Gốc P5-DOC-01 đã xong cùng commit quota** (ADR-entitlements.md + `database.md` §5b/§9).
3. ✅ **Quota engine NP-501/502/503** — xong (commit 3 bên dưới).

### ✅ Commit 3 — Quota engine (P5-QUOTA-01/03/04/05, P5-ADMIN-04): hạn mức theo gói, cấu hình hoá, audit

527 tests xanh, TSC clean (api + ui). Kiến trúc theo Q-07: mọi con số (limit theo gói, chu kỳ, múi giờ, chính sách vượt) nằm trong data (`feature_configs`), sửa trong admin có hiệu lực ngay, không deploy.

| File | Nội dung |
|---|---|
| `src/entitlements/schemas/feature-config.schema.ts` | **MỚI** — `feature_configs`: `featureKey` (unique), `enabled` (kill-switch), `limits[]` (≤3 gói FREE/PRO/VIP, `limit` = số lượt/kỳ, `null` = không giới hạn, không có row = gói đó KHÔNG có quyền), `period` (DAY/MONTH), `tz` (IANA), `overLimit` (BLOCK=429 / ALLOW=ghi nhận để tính phí P9). `limitForPlan` helper |
| `src/entitlements/schemas/quota-record.schema.ts` | **MỚI** — `quota_reservations` (user, featureKey, period, amount, state RESERVED→SETTLED/RELEASED, reason, index {user,featureKey,period,state}) + `usage_records` (bản ghi cuối theo kỳ, gắn `reservation`) |
| `src/entitlements/quota.service.ts` | **MỚI** — `checkAccess` (403 gói không có quyền / tính năng tắt), `reserve` (đặt trước slot, create-rồi-tái-kiểm tra; BLOCK vượt mức → xoá slot + 429, ALLOW → ghi `overLimit`), `settle` (idempotent, sinh `usage_record`), `release` (job thất bại/hủy, idempotent), `remaining`, `periodKey` (rìa kỳ theo tz IANA bằng Intl.DateTimeFormat cache; **khác SRS `localDayKey` — có chủ đích, SRS là lịch học, quota là chu kỳ tính phí**) |
| `src/entitlements/decorators.ts` | **MỚI** — `@RequireEntitlement(key)` (403 trục quyền) + `@Quota(key, amount?)` (trục đo đếm), metadata key export cho guard |
| `src/entitlements/guards.ts` | **MỚI** — `EntitlementGuard` (quyền gói) + `QuotaGuard` (đặt trước quota, treo `quotaBooking` lên request) + `QuotaInterceptor` (settle khi handler xong, release khi lỗi — **chờ hoàn tất trước khi response trả** để ledger nhất quán đúng §6.2). Operator (ADMIN/SUPER_ADMIN) miễn đo đếm. Không có row config → ungated (feature mới ship trước config) |
| `src/entitlements/entitlements.service.ts` + `.controller.ts` | **MỚI** — `/entitlements/me/remaining/:key` (learner) + `admin/entitlements`: list/upsert features, set plan user, usage theo kỳ — tất cả `@ContentAdmin()`, mutation có `attachAuditNote` before/after (P5-ADMIN-03). **Route admin nằm dưới `/admin/*` đúng quy ước repo; KHÔNG dùng NestJS `version`** |
| `src/entitlements/entitlements.module.ts` | **MỚI** — dynamic module, graceful-degrade như mọi module (không `MONGODB_URL` → module rỗng); đăng `APP_GUARD` (Entitlement→Quota, sau RolesGuard theo §4.3) + `APP_INTERCEPTOR` |
| `src/entitlements/quota.service.spec.ts` + `guards.spec.ts` | **MỚI** — 25 test: lifecycle reserve→settle/release (idempotent), BLOCK vs ALLOW, 0-limit, unlimited, rìa kỳ DAY/MONTH theo tz (giả lập thời gian), 403/429 theo gói, interceptor settle khi OK / release khi lỗi |
| `src/users/schemas/user.schema.ts` | `User` +`plan` enum (FREE/PRO/VIP, default FREE) — trục quyền học tập tách khỏi `role` (trục quản trị) |
| `src/users/admin-users.service.ts` | list users trả về `plan` |
| `src/flashcards/flashcards.controller.ts` | `@Post decks/:id/grade-sentence` +`@Quota("ai-sentence-grade")` (số lượt phân tích câu AI của §6.2) |
| `src/users/account-deletion.service.ts` | xoá luôn `quota_reservations` + `usage_records` khi xoá tài khoản (Luật BVDLCN 91/2025) |
| `ui/components/admin/entitlements-console.tsx` + page + gateway | **MỚI** — `/admin/entitlements`: tạo/sửa config theo feature (bật/tắt, 3 ô limit theo gói, chu kỳ, tz, chính sách vượt); nav admin-shell + item "Hạn mức & gói" |
| `ui/components/admin/users-console.tsx` | + cột "Gói" (select FREE/PRO/VIP → `PATCH /admin/entitlements/users/:id/plan`) |
| `ui/components/learn/quota-note.tsx` + `compose-drill.tsx` | **MỚI** — dòng "Bạn còn X lượt chấm câu AI trong kỳ này" dưới nút Chấm điểm; 429 → đổi message "đã dùng hết lượt" + refresh con số |
| `ui/app/api/entitlements/[[...route]]` + `admin/entitlements` gateway | **MỚI** — proxy learner + admin, token exchange server-side như các gateway khác |

**Bẫy quota (đọc trước khi code tiếp):**
- `QuotaService` inject model `User` (trục plan) — module phải `imports: [buildAuthModule()]`; models quota tự đăng qua `MongooseModule.forFeature`. Không import `buildUsersModule` (chuỗi vòng qua `user.schema` import `feature-config.schema`).
- Interceptor dùng `mergeMap` (settle) + `catchError`→`from().pipe(switchMap(throwError))` (release-rồi-propagate): `catchError` trả Promise<Observable> sẽ bị phát như **giá trị**, test `firstValueFrom` sẽ resolve thay vì reject.
- `TooManyRequestsException` **không tồn tại** trong `@nestjs/common@12` → `new HttpException({statusCode, error, message}, HttpStatus.TOO_MANY_REQUESTS)` (đúng pattern `rate-limit.guard.ts`).
- Spec: mock model phải trả **live reference** (đóng vai document mongoose) vì service mutate `doc.state` rồi `save()`; `.lean()`/`.exec()`/`aggregate(stages)` chain phải bắt chước đúng.
- Race reserve: create-rồi-tái-sums; 2 caller đồng thời cùng slot có thể cùng qua check một window (VPS single-node, negligible; BLOCK vẫn thu hồi slot thừa). Spec §6.2 yêu cầu test race — hiện chưa (chờ DB thật/multi-process).
- `user.schema.ts` import `PLANS` từ `entitlements/schemas` — schema-only, không vòng module (mới là import type+value của constant array).
- Chưa có migration/seed row config nào trên VPS: chưa bật config thì mọi thứ ungated (endpoint trả `gated:false`), nên deploy API trước khi tạo config trong admin là an toàn.


## 4. Lệnh chuẩn

- `pnpm -C apps/api test` · `pnpm -C apps/api lint` · `pnpm -C apps/api typecheck`
- Test 1 file: `pnpm -C apps/api exec vitest run <path>.spec.ts`
- Full suite (RAM): `pnpm -C apps/api exec vitest run --no-file-parallelism`
- Probe nhanh (không qua test harness): `cd apps/api && npx tsx /tmp/probe.mts`
- Commit rồi cập nhật file này (mục 2/3) **cùng commit**.

---

# (archive) NP-407 — exam import

**NP-407** — Nhập PDF đề JLPT → draft có người duyệt (plan `docs/plans/plan-jlpt-question-bank.md`, giai đoạn 2).
Yêu cầu cốt lõi (plan §6/§11): làm sạch text → tách khối theo 問題 → AI **cấu trúc hoá từng khối nhưng KHÔNG BAO GIỜ đoán đáp án** (chặn nội dung bịa) → parser bảng đáp án → collection `exam_import_drafts` → màn admin duyệt/sửa/xuất bản → chống trùng chéo nguồn bằng `contentHash`. Câu nhập mặc định `rights: reference` (Q-12). Xử lý từng trang, RSS < 500 MB (VPS 4 GB, không swap).

Giai đoạn **đã xong trước** (đừng làm lại):
- NP-406 (GĐ1) commit `dbabe4b`: `mondai.ts` (mã dạng + `contentHashOf` + `optionCountsOf`), `exam_stimuli`, chấm theo phần.
- SRS NP-114/115/116 (commit trước đó) — không liên quan NP-407.

## 2. Trạng thái code (commit `d439ed9` "NP-407 GĐ2b")

**ĐÃ COMMIT — pipeline deterministic + orchestrate + publish, typecheck sạch, 118 tests xanh, lint clean:**

| File | Nội dung | Trạng thái |
|---|---|---|
| `src/exams/import/clean.ts` | NFKC + loại noise theo tần suất (≥30% trang **và** ≥2 trang), ghép câu CJK bị cắt, `cleanAnswerLine` (giữ ①②③④, NFKC gấp ①→1 làm hỏng key) | ✅ |
| `src/exams/import/segment.ts` | `segmentBlocks(pages)→{blocks, answerKey}`: tách theo heading `問題` (sau NFKC: `I/7/ 1:`), sitting (ngày chính thức / `EXAM ID` / `N3-1`), part (文字・語彙/文法/読解/聴解), section `答案/解答` tách riêng | ✅ |
| `src/exams/import/structure.ts` | `structurePrompt` + `validateParsed` (chặn bịa: mọi chuỗi AI trả về phải là substring NFKC của khối) + `parseAiJson` | ✅ |
| `src/exams/import/answer-key.ts` | compact (`4x1 (4点)` + `1① 2④`) + broken grid + `splitCompactKey` (tách key nhiều 問題) + `keyMarker/blockMarker` (line key ↔ block theo marker); slot đọc không ra → `null` (KHÔNG đoán) | ✅ |
| `src/exams/import/prose.ts` | đọc PDF prose (text layer theo dòng, CJK không space) + render→OCR khi không có text layer (tái dùng `renderPdfPage`, **KHÔNG đụng `parsePdf`**) | ✅ |
| `src/exams/exam-import.service.ts` | `startJob` (guard 1 job/user) → đọc từng trang checkpoint (`exam_import_job_pages`, tuần tự cho RAM) → segment → mỗi block: `structurePrompt`+`AiExampleService.complete`(`purpose:"exam-import"`, temp 0, **KHÔNG đoán đáp án**)→`parseAiJson`→`validateParsed`→ ghi draft. `publish`: mọi câu ≥1, upsert stimuli+questions idempotent theo `contentHash` (`dedupeKey:"imp:"+hash`), `verified:true`, rights theo draft. `discard`, resume theo `blockIndex` | ✅ (chưa spec) |
| `src/exams/schemas/import-draft.schema.ts` | `exam_import_drafts` (`answers:number[]`, `0`=chưa biết — Mongoose `[Number]` drop null; `blockIndex` idempotent) | ✅ |
| `src/exams/schemas/import-job.schema.ts` | `exam_import_jobs` + `exam_import_job_pages` checkpoint | ✅ |
| `src/exams/mondai.ts` | marker toàn cục `音声`→listening, `全体の内容を考えて`→text-grammar, cross-family fall-through, marker `(1)から(2)` | ✅ |
| `ai-example.service.ts` +`ocrExamPageText` (OCR trang đề → text); `ai-call-log.schema.ts` +purpose `"exam-import"` | ✅ |
| `__fixtures__/` 3 layout thật (official_collection/migii/combined_n3) — **chỉ đặt layout, không nội dung đề thật (repo public, §8.1)** | ✅ |

**Cập nhật GĐ2c (commit sau `0a7fdeb`):** module + route import đã nối (`exam-import.controller.ts`: POST/GET list/GET :jobId/GET :jobId/log/POST :jobId/cancel/GET drafts/publish/discard). Job có `phase`, `log` (cap 400), trạng thái `cancelled`; restart giữa lúc đọc → `error` ("tải PDF lên lại", PDF không lưu). UI: `components/admin/exam-import-tracker.tsx` (mount ở layout, polling, Hủy, Nhật ký) + gateway `app/api/exam-import/route.ts`. Đã thử `De_Chinh_Thuc_N3.pdf` (95 trang, ~30 s/trang). Lưu ý: 3 trang đầu đều ra 1439 ký tự — kiểm tra xem có phải nhiễu lặp. Chưa có form upload/màn duyệt draft trên UI. `pm2 restart api` có thể kẹt EADDRINUSE do tiến trình mồ côi trên :3000 — kill rồi restart.

**Âm thanh nghe (NP-410) + form upload:** `exam_audio_assets` (file lưu đĩa `EXAM_AUDIO_DIR`, mặc định `apps/api/storage/exam-audio`, tên = sha256; sniff magic bytes mp3/m4a/ogg, ≤ 40 MB). Câu hỏi và `exam_stimuli` có trường `audio {assetId,startSec?,endSec?}` (một file dài cắt theo đoạn cho từng câu, hoặc mỗi câu một file); sit payload trả `audio` trên câu và nhóm; UI phát qua `/api/exam-audio/:id#t=start,end` (gateway chuyển Range). API: `POST/GET exams/admin/audio`, `PUT exams/admin/audio/attach/:question|stimulus/:id`, `GET exams/audio/:id`. Trang admin `/admin/exams/import` (`exam-import-form.tsx`): upload PDF + thư viện file nghe + gắn đoạn theo ID. Chưa có: tự khớp tên file ↔ số câu, gắn từ màn duyệt draft (listening draft chưa có câu để gắn), spec cho `exam-audio.service`.

**CHƯA LÀM (đây là việc của agent kế tiếp, theo thứ tự):**
1. **Đăng ký module**: `src/exams/exams.module.ts` hiện mới có `ExerciseQuestion`+`ExamStimulus`. Cần thêm `forFeature` 3 schema import (`ExamImportJob`, `ExamImportJobPage`, `ExamImportDraft`) + provider `ExamImportService` + import `buildAiModule()` (AI service đang inject vào `ExamImportService` nhưng module chưa export/import nó → **service chưa chạy được trên DI**). Xem pattern: `import.import.module.ts` (module dynamic, graceful-degrade khi không có `MONGODB_URL`).
2. **Routes**: `src/exams/exams.controller.ts` chưa có route nào cho import/draft. Cần (guard `@ContentAdmin()`): `POST exams/admin/import` (multipart, multer memory ~30 MB — copy `withUploadLimits()` từ `import/import.controller.ts:80`), `GET …/import/:jobId` (jobProgress), `GET …/import-drafts?jobId&status` (listDrafts), `PATCH …/import-drafts/:id`, `POST …/import-drafts/:id/publish`, `POST …/import-drafts/:id/discard`.
3. **Specs còn thiếu**: `exam-import.service.spec.ts` (mock `AiExampleService` + models: publish 2 lần → 1 bản ghi; 2 nguồn trùng → 1; block `error` không chặn job), và spec cho `prose.ts`. 4 spec deterministic (clean/segment/structure/answer-key) **đã có, 46 tests**.
4. **UI**: chưa có. Cần `apps/ui/app/admin/(panel)/exams/import/` (upload+level+rights; list draft theo status; form sửa 2 cột text-gốc↔parsed; nút Xuất bản/Bỏ; chặn publish khi còn câu thiếu đáp án) + Next.js API gateway — **đọc kỹ `apps/ui/app/api/admin/import/` trước để copy pattern**.
5. **Docs**: `database.md` (+3 collection), checklist P4-JLPT-05 → `[x]`, ticket NP-407 + TICKETS, đo RSS (1 PDF ~50 MB).

## 3. Bẫy đã biết (đọc kỹ trước khi code)

- **NFKC gấp ký tự đặc biệt**: `Ⅰ→I`, `①→1`, `１→1` (đã verify bằng node). Regex match heading phải chạy trên text SAU NFKC. Trong **answer region KHÔNG NFKC** (`cleanAnswerLine` chỉ trim + nửa-width digits, giữ ①②③④) — vì `1①` (câu 1 đáp ①) sẽ thành `11` nếu NFKC.
- `AiExampleService`: `complete`/`ocrVocabPage`/`ocrExamPageText` **public**; `call`/`callRaw`/`pace` **private**. Lấy service: `AiServicesService.available()[0]` → `ai.complete(svc, prompt, {temperature:0, purpose:"exam-import"})`.
- pdfjs: import bằng `await import("pdfjs-dist/legacy/build/pdf.mjs")`; text layer = `page.getTextContent()` (fragments `it.str` + `it.transform[4/5]`); scan → `renderPdfPage` (`MAX_OCR_PAGES=300`).
- `ExerciseQuestion.contentHash` = `contentHashOf(prompt, options)` (sha1 NFKC), unique sparse; import dùng `dedupeKey="imp:"+hash`. Stimulus dedup theo `contentHash` riêng.
- **Quota token 5h của user chạm 100% (429, reset window ~07:54)** — làm nhỏ, commit sớm, HANDOFF mới sau mỗi commit.
- VPS 4 GB RAM không swap: không song song OCR, không giữ nhiều PNG.

## 4. Lệnh chuẩn

- `pnpm -C apps/api test` · `pnpm -C apps/api lint` · `pnpm -C apps/api typecheck`
- Test 1 file: `pnpm -C apps/api exec vitest run <path>.spec.ts`
- Probe nhanh (không qua test harness): `cd apps/api && npx tsx /tmp/probe.mts`
- Commit rồi cập nhật file này (mục 2/3) **cùng commit**.

### NP-407 — cập nhật đọc bằng quy tắc (941f1ec+)
- N1/N2: dạng 問題 từ nhóm đọc (文章の文法 → 情報検索) lấy theo SỐ 問題 (instruction giống nhau không phân biệt được).
- Quy tắc mới: `parseCloze` (文章の文法: 1 bài cloze `[50]`…, đáp án `50)1 … 2 … 3 … 4 …`), `parseReading` (bài đọc + `55)câu hỏi` / `1 … 4 …`; số câu liên tục; chú thích cuối → `notes`; 統合理解 vẫn để AI).
- Dòng yêu cầu bị ngắt được nối lại; 問題1 không in chữ "問題1" → tự mở khối (`UNLABELLED_FIRST`).
- Đã sửa: bảng đáp án 問題1 (１ … ２ … ３ | ４ …) bị `findGutter` nhận nhầm là 2 cột → đuôi đáp án dồn xuống cuối. Dấu hiệu nhận bảng: số đáp án bên phải NỐI TIẾP bên trái ở ≥3 hàng (2 cột thật thì mỗi cột bắt đầu lại từ １).

### NP-407 — sửa tay bản nháp
- API `POST /exams/admin/import/drafts/:id/update` (`updateDraft`): thay `parsed` bằng bản sửa tay (kiểm hình dạng: kind, đủ 4 phương án, stimulusKey tồn tại, giới hạn kích thước; KHÔNG đối chiếu text gốc), đánh lại `no`/`groupOrder`, `answers` theo vị trí mới, `parsedBy="manual"`, status → needs_review (cả khối `error` điền tay được). Chỉ khối chưa xuất bản/loại.
- UI: nút "✎ Chỉnh sửa" mỗi khối → `components/admin/exam-import-draft-editor.tsx` (trang bài đọc gõ trực tiếp, hoàn tác/làm lại, chèn `[n]`, sửa đề/đáp án, chọn đáp án đúng, thêm/xoá/đổi chỗ câu và bài). Chỉ lưu văn bản thuần (màn học cũng hiển thị thuần) — chưa có in đậm/gạch chân.
- Gateway: `POST /api/exam-import?update=<id>`.

### NP-407 — số câu in trên đề + ảnh trang bên cạnh
- `ParsedQuestion.printedNo` = số IN trên đề (55, 56…; cloze 50–54); `no` vẫn là VỊ TRÍ trong khối (khoá của `answers`). Quy tắc (sentence/cloze/reading) điền `printedNo`; AI: lấy `q.no` AI trả trước khi đánh lại vị trí. Sửa tay có ô "Câu <số>"; publish ghi `ExerciseQuestion.printedNo` (chỉ để hiển thị — màn học chưa dùng).
- Ảnh trang: `startJob` lưu PDF vào `EXAM_IMPORT_DIR` (mặc định `apps/api/storage/exam-import/<jobId>.pdf`, gitignored; dọn file >30 ngày khi khởi động). Draft có `pageFrom/pageTo`. `GET /exams/admin/import/:jobId/pages/:n` render PNG bằng `renderPdfPage` (tuần tự, cache `<jobId>-p<n>.png`). Gateway `GET /api/exam-import?page=<jobId>&n=`. UI: `exam-import-page-preview.tsx` — cạnh trình sửa (luôn hiện khi sửa) hoặc nút "🖼 Xem ảnh trang". Job cũ (trước thay đổi này) không có PDF → báo "nhập lại để xem ảnh".

- Xoá lần nhập: POST /exams/admin/import/:jobId/delete (xoá job, trang, mọi bản nháp, PDF + ảnh; câu đã xuất bản giữ nguyên; job đang chạy phải hủy trước). UI: nút "Xoá" ở "Các lần nhập gần đây".

- Số câu liền mạch trong một đề: `fillPrintedNos` điền số còn thiếu từ câu trước (qua các khối cùng sitting) khi liệt kê bản nháp và khi xuất bản.

- Ô chọn file ở `/admin/exams/import` (PDF + file nghe): nút "Choose File" ẩn sau khi đã chọn (`file:hidden`). ESLint file sạch; chưa xem trình duyệt, chưa chạy tsc.

- Định dạng chữ: bản nháp lưu `<b>` `<i>` `<u>` trong chuỗi (editor `admin/rich-input.tsx`, hiển thị `components/rich-text.tsx` — không chèn HTML); sửa được cả yêu cầu đề (`instruction`). `contentHashOf` bỏ qua thẻ.

- UI học tập: bỏ banner `PillarHero` ở trang Từ vựng; `NewPerDay` (số thẻ mới/ngày) của Kanji nằm cùng dòng tiêu đề "Tra cứu chữ Hán" trong `kanji-browser.tsx`. Thêm trang `/learn/stats`, `admin/icon-button.tsx`. Chưa xem trình duyệt, chưa chạy tsc.
- UI học tập (tiếp): lưới Kanji cột cố định (5/6/10/12, chia hết 60); `NewPerDay` của Từ vựng nằm cạnh "Tạo bộ thẻ", của Ngữ pháp qua prop `toolbar` của `GrammarExplorer`; bộ thẻ mỗi bộ 1 hàng. Chưa xem trình duyệt, chưa chạy tsc.

- Bộ thẻ ngữ pháp (admin): `shared-decks-console` có 3 cách xem "Theo JLPT / Theo sách / Theo chủ đề". Bộ chủ đề = 1 bộ/chủ đề quản lý được (`theme:gp:<slug>`, mọi cấp độ) do `SystemDecksService.syncGrammarThemeDecks`; `ContentService` gọi lại khi thêm/đổi tên/xoá chủ đề (ContentModule import FlashcardsModule). Bộ `group:gp:*` cũ còn trong DB, UI ẩn qua `isCatalogDeck`. Tiến độ học mồ côi chưa dọn. Chưa xem trình duyệt.

- Lịch sử gọi AI + Dịch vụ AI: purpose mới `exam-suggest` (gợi ý đáp án khối), `exam-explain` (giải thích), `shadowing-eval` (chấm shadowing) — cũng là 3 OrderTask có thứ tự ưu tiên riêng (tab "Đọc file PDF" / "Shadowing"). Giải thích cả đề có thẻ tiến độ nổi trong `exam-import-tracker.tsx`; prompt giải thích chi tiết theo loại câu (bài đọc / ngữ pháp / từ vựng), định dạng `✔ 2) …` + `• Nhãn: …`, hiển thị bằng `components/explain-view.tsx`. Màn kết quả đề thi (`exam-sitting.tsx`) có bảng số câu cố định bên trái (viền xanh/đỏ), bài đọc hiện trên câu đầu của bài, nút lên đầu trang; bảng số câu khi làm bài (`exam-sectioned.tsx`) cố định dưới thanh menu. Chưa xem trình duyệt.
