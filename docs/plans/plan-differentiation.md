# Plan tạo khác biệt: Cầu Hán Việt · Bài thử công khai · Video vừa sức

> Lập 01/12/2026. Chủ sản phẩm đã duyệt 3 ý tưởng (01/12/2026). Chưa viết code. Ticket: `NP-1201`…`NP-1208`.
> Số liệu ở §2 đo ngày 01/12/2026 từ API công khai `GET /kanji` trên máy dev.

## 1. Mục tiêu

| Ý | Người học nhận được | Đo thành công (sau khi phát hành) |
|---|---|---|
| A. Cầu Hán Việt | Đoán được âm on và nghĩa từ vốn Hán Việt | Tỷ lệ đúng trong bài luyện tăng giữa lượt đầu và các lượt sau |
| B. Bài thử công khai | Thấy ngay lợi thế của mình, không cần đăng nhập | Số lượt làm xong, số lượt bấm đăng ký |
| C. Video vừa sức | Biết video nào hợp trình độ, lưu từ kèm ngữ cảnh | Số thẻ lưu từ video, tỷ lệ quay lại bài |

Chưa có mốc số cụ thể vì chưa có người dùng thật để lấy mức nền.

## 2. Số liệu đã đo

2.136 chữ; 2.130 chữ có cả âm Hán Việt và âm on. 489 chữ có nhiều âm Hán Việt, 580 chữ có nhiều âm on.
Phép đo: lấy âm Hán Việt **đầu tiên** (bỏ dấu thanh, giữ dấu mũ/móc), kiểm âm on **đầu tiên** trong dữ liệu.
**Mức nền** = tỷ lệ của *mọi* chữ cũng thoả điều kiện đó. Quy tắc chỉ có giá trị khi cao hơn mức nền nhiều.

| Hán Việt | Âm on thường gặp | Số chữ | Đúng (âm đầu) | Mức nền |
|---|---|---:|---:|---:|
| đuôi -n | kết thúc ん | 340 | 100% | 21% |
| đuôi -m | kết thúc ん | 100 | 99% | 21% |
| đuôi -ng | kết thúc う / い | 252 | 99% | 40% |
| đuôi -nh | kết thúc い / う | 118 | 98% | 40% |
| đuôi -t | kết thúc つ / ち | 113 | 96% | 6% |
| đuôi -c | kết thúc く | 157 | 96% | 9% |
| đuôi -ch | kết thúc き / く | 70 | 97% | 13% |
| đuôi -p | kết thúc う / つ (đo gộp) | 50 | 96% | 31% |
| đầu k, c, qu | hàng か/が | 289 | 99% | 26% |
| đầu ng(h) | hàng か/が | 60 | 100% | 26% |
| đầu h | hàng か/が | 165 | 93% | 26% |
| đầu gi | hàng か/が | 37 | 95% | 26% |
| đầu b | hàng は/ば | 107 | 99% | 13% |
| đầu ph | hàng は/ば | 115 | 98% | 13% |
| đầu m | hàng ま/ば | 80 | 99% | 7% |
| đầu l | hàng ら | 117 | 98% | 5% |
| đầu đ | hàng た/だ | 147 | 97% | 13% |
| đầu tr | hàng た/さ | 102 | 100% | 42% |
| đầu th | hàng さ/た | 187 | 98% | 42% |
| đầu t | hàng さ/ざ | 262 | 95% | 29% |
| đầu n | hàng な/だ | 34 | 79% | 4% |

Giới hạn cần nói rõ với người học:

- Quy tắc cho biết **một phần** âm (âm đầu hoặc âm cuối), không cho ra cả âm.
- `-ng`, `th`, `tr` có mức nền cao nên ít giúp hơn con số "đúng" gợi ra.
- Ví dụ ngoại lệ: 不 (bất → ふ), 糸 (mịch → し), 右 (hữu → う), 式 (thức → しき).

**Từ ghép:** các chữ đang kèm 5.747 từ chỉ gồm Kanji, nhưng **chỉ 68 từ có nghĩa tiếng Việt và không từ nào có cấp độ**.
Vì vậy phần từ ghép và bài thử công khai cần một bộ từ được soạn và duyệt riêng (`NP-1203`).

## 3. Thiết kế

### A. Cầu Hán Việt (`NP-1201`…`NP-1203`)

- `packages/shared/hanviet-rules`: bảng quy tắc + hàm khớp thuần, export như `./srs`.
- `GET /kanji/sound-rules` (công khai): mỗi quy tắc kèm số chữ, tỷ lệ đúng, mức nền, ví dụ, ngoại lệ. **Tính từ DB**,
  cache trong bộ nhớ, để con số luôn khớp dữ liệu. Không hard-code bảng ở §2 vào UI.
- `/learn/kanji/sounds`: danh sách quy tắc → luyện "đoán trước, lật sau" (trắc nghiệm 4 đáp án). Chi tiết chữ hiện quy tắc áp dụng.
- Bản đầu **không ghi vào SRS** (luyện tự do, tiến độ lưu trên máy). Gắn FSRS chỉ khi có người dùng cần.
- Từ ghép: mỗi từ có nhãn `same` (cùng nghĩa), `near` (gần nghĩa), `false` (cùng gốc Hán, khác nghĩa: 勉強 "miễn cưỡng" ≠ học).
  AI chỉ soạn nháp, người duyệt rồi mới hiện.

### B. Bài thử công khai (`NP-1204`, `NP-1205`)

- Trang `/thu-han-viet`, ngoài `/learn` nên `proxy.ts` không chặn. Khoảng 20 câu, 3 phút.
- Câu lấy từ bộ đã duyệt, phân tầng theo độ khó. Ước lượng = tỷ lệ đúng đã trừ đoán mò, `(p − 0,25) / 0,75`, chặn ở 0,
  nhân với cỡ bộ từ. Luôn hiện **khoảng** (không một con số) và ghi rõ "trong bộ N từ của Nihongo Path".
- Không tài khoản, không lưu câu trả lời theo người; chỉ đếm tổng (bắt đầu, làm xong, bấm đăng ký). Có rate limit.
- Thẻ kết quả để chia sẻ: ảnh OG theo khoảng điểm, không chứa thông tin cá nhân.

### C. Video vừa sức (`NP-1206`…`NP-1208`)

Đã có: tách câu thành từ bấm được (`chunkTokens`), thẻ từ điển (`WordCard`), chép lời YouTube bằng AI, hạn mức.
Chưa có: nút lưu từ, tỷ lệ từ đã biết, gợi ý bài.

- **Lưu từ:** nút trong `WordCard` → thẻ trong bộ cá nhân, kèm câu, `lessonId`, số câu. Thẻ có link phát lại đúng câu.
  Không tải hay cắt media YouTube (giữ Q-S1).
- **% từ đã biết:** lưu `lemmas[]` trên bài lúc soạn (kèm script bù cho bài cũ) để danh sách không phải chạy kuromoji
  (VPS 4 GB). Mẫu số: lemma `kind = "word"`, bỏ trợ từ và ký hiệu. "Đã biết" (đề xuất): có thẻ đã ôn ít nhất một lần và
  lần gần nhất không phải "Quên". Ghi rõ là ước lượng: từ viết kana/Kanji khác nhau có thể không khớp.
- **Gợi ý:** ưu tiên bài có tỷ lệ 80–95%. Ngưỡng là giả thuyết ban đầu, để hằng số cấu hình được.

## 4. Thứ tự và phụ thuộc

| Đợt | Ticket | Chặn bởi |
|---|---|---|
| 1 | NP-1201 → NP-1202 | — |
| 2 | NP-1203 → NP-1204 → NP-1205 | NP-1203 cần người duyệt từ |
| 3 | NP-1206, NP-1207 → NP-1208 | Code Shadowing hiện tại được commit và đóng NP-703/704 |

Đợt 3 có thể đảo lên trước đợt 2 nếu việc duyệt từ chậm.

## 5. Chờ chủ sản phẩm quyết định

| Mã | Câu hỏi | Đề xuất | Chặn |
|---|---|---|---|
| D-1 | Ai duyệt bộ từ ghép, và đợt đầu bao nhiêu từ? | Bạn duyệt; 300 từ | NP-1203 |
| D-2 | Bài thử công khai chạy trên link ngrok hiện tại hay chờ domain (Q-09)? | Code trước, quảng bá khi có domain | NP-1205 |
| D-3 | Được lưu nghĩa lấy từ Mazii vào thẻ của người học không? Chưa rà điều khoản của Mazii | Chưa rõ quyền thì chỉ điền sẵn nghĩa từ dữ liệu của app, còn lại người học tự nhập | NP-1206 |

## 6. Rủi ro

- Dữ liệu âm on/Hán Việt có chỗ sai sẽ thành "ngoại lệ" giả → rà danh sách ngoại lệ trước khi phát hành NP-1202.
- Từ gốc JMdict là CC BY-SA → ghi nguồn khi hiển thị.
- Endpoint công khai mới → rate limit, chỉ đọc, payload nhỏ.

## 7. Ngoài phạm vi

Ý 4 (sổ lỗi cá nhân), ý 5 (đếm ngược JLPT), ý 6 (lớp học): chưa duyệt, chưa lập ticket.
