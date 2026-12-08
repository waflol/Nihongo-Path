# ADR-vocab-source — Nguồn từ vựng theo giáo trình và chuyên ngành

> **Trạng thái:** Accepted cho việc nhập `DRAFT`; **publish chưa được duyệt** (chờ quyền từ tác giả nguồn).
> **Phạm vi:** NP-122. Cùng nguồn và cùng nguyên tắc với [ADR-grammar-source](./ADR-grammar-source.md).

## Quyết định

Từ vựng của Super Goi (superhonki.com/goi) theo **giáo trình** (Minna no Nihongo, Mimikara Oboeru N3/N2/N1) và **chuyên ngành** được nhập thành **bộ thẻ chung** (`FlashcardDeck` `shared`, `pillar: "vocab"`), mỗi bài / Unit / ngành một bộ.

- **Dùng lại flashcard + FSRS hiện có**, không dùng lớp `textbooks` / `units` / `vocabularies` (hiện 0 bản ghi và chưa có giao diện học). Không tạo hệ thống tiến độ thứ hai.
- `systemKey` ổn định: `book:<sách>:<bài>` và `industry:<id>`. Thẻ mang tag `goi:<id nguồn>`, `origin: "import"`.
- Bản ghi nhập vào luôn `DRAFT`; publish là thao tác riêng (`--publish` hoặc admin). Chạy lại chỉ thêm phần thiếu, không ghi đè bộ và thẻ đã tồn tại (kể cả admin đã sửa).
- Từ lặp giữa các bài là các thẻ riêng; trong cùng một bài thì gộp theo `dedupeKey`.
- Ví dụ lưu dạng văn bản thuần (đã bỏ markup furigana) vì quiz và shadowing dùng thẳng `sentence`.

## An toàn importer

- Chỉ đọc các lời gọi `MD.register({...})` / `MD.registerBooks({...})` bằng JSON; mọi thứ ngoài chú thích và khoảng trắng đều bị từ chối. Không thực thi JavaScript tải về.
- Giới hạn 4 MB mỗi file, timeout 60 giây; cache ở `apps/api/data/goi/` (gitignore).
- Bài trỏ tới từ chưa tải được là lỗi, không tạo bài bị cắt ngắn âm thầm.
- User-Agent là tên chung (`vocabulary-importer`), không kèm tên dự án.

## Bản quyền

Nghĩa tiếng Việt, cụm từ và ví dụ do Minh Dokkai biên soạn (© 2026 Minh Dokkai); không thấy giấy phép dùng lại. [legal-vietnam-and-terms.md](../legal-vietnam-and-terms.md) §2 yêu cầu nội dung công khai tự biên soạn. Vì vậy: giữ `DRAFT` đến khi có sự đồng ý của tác giả, và mô tả mỗi bộ ghi nguồn "Super Goi (Minh Dokkai)".

## Hậu quả

- Một bộ nhập sai có thể sửa ở `/admin/decks` mà không đụng nguồn; nhập lại không phá bản sửa.
- Có thể đổi nguồn mà không đổi API hay giao diện học.
- Mỗi bài là một bộ nên danh sách bộ thẻ dài thêm 105 mục: giao diện gom chúng vào mục thu gọn và API xếp chúng sau các bộ khác.
- Dữ liệu tăng vài MB; cần để ý hạn mức dung lượng của cụm Atlas.
