# Thiết kế lại luồng Luyện nói Shadowing (`?mode=practice`)

## 1. Vấn đề của logic cũ
- Khi bấm **Ghi âm**, hệ thống gọi `stopSample()` làm **dừng video/audio mẫu**, biến chế độ Shadowing thành *Listen & Repeat* thủ công.
- Người học phải bấm quá nhiều bước rời rạc: `Nghe mẫu` → `Ghi âm` → `Dừng ghi` → `Chấm điểm AI` → `Tiếp`.
- Không tự động dừng ghi âm theo thời lượng câu đang học.

## 2. Hai chế độ luyện nói rõ ràng
1. **Nói đuổi (`shadowing`) — Mặc định**:
   - Bấm 1 nút (**Bắt đầu Shadowing** / `Enter`): mở micro (`echoCancellation`, `noiseSuppression`, `autoGainControl`) **đồng thời** phát video/audio từ `startMs` đến `endMs`.
   - Khi video kết thúc ở `endMs`, micro **thu thêm `+1.0s` đuôi câu** (`phase = "tail"`) rồi tự động dừng.
2. **Nghe rồi lặp (`repeating`)**:
   - Bấm 1 nút (**Nghe & Lặp lại** / `Enter`): phát câu mẫu trước (`phase = "listening"`).
   - Khi câu mẫu kết thúc, micro tự động bật (`phase = "recording"`) và tự động dừng sau `clamp(turnDuration * 1.35, 4s, 30s)`.

## 3. Tự động hóa & Giao diện
- **Tự chấm AI (`autoEvaluate`, mặc định Bật)**: Ngay khi micro dừng, tự động gọi `POST /api/shadowing/lessons/:id/practice/evaluate` và mở tab **Chấm điểm AI**.
- **Hiển thị trạng thái trực tiếp (`phase` badge)**: Báo rõ đang *Shadowing theo video*, *Thu nốt đuôi câu (+1s)*, hoặc *Đang nghe mẫu, chuẩn bị lặp lại*.
- **Gợi ý tai nghe**: Nhắc người học đeo tai nghe để tránh tiếng video lọt vào micro khi Shadowing.

---

## 4. Lộ trình nâng cấp UI/UX Flagship (Shadowing & Cộng đồng)
- **Giai đoạn 1 (Đã triển khai)**:
  - **Cộng đồng (`/community`)**: Hero `FeaturedLesson` có 2 nút hành động trực tiếp (**Nghe theo** & **Shadowing ngay**); bổ sung bộ lọc 1 chạm theo **Thời lượng** (`< 1 phút`, `1–3 phút`, `> 3 phút`) cạnh Trình độ & Chủ đề.
  - **Shadowing Studio (`?mode=practice`)**: Dải từ tương tác được tô màu theo kết quả chấm AI (`ok` / `pitch` / `error`), bấm trực tiếp vào từ để xem chi tiết nhấn nhá và lỗi sai.
- **Giai đoạn 2 (Tiếp theo)**: Real-time Web Audio Waveform & Pitch Tracker khi đang thu âm; bấm từng từ để nghe lặp lại đúng 0.8s của từ đó.
- **Giai đoạn 3**: Thử thách tuần (Weekly Shadowing Challenge) và Bộ sưu tập lộ trình (Curated Playlists).
