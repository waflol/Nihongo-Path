# Kế hoạch UI — P8: AI Kaiwa (`P8-UI-01`)

> **Ticket:** [NP-804](../issues/NP-804.md) · **Liên quan:** [NP-802](../issues/NP-802.md), [NP-803](../issues/NP-803.md)  
> **Phạm vi:** `apps/ui/app/learn/kaiwa/*`, `apps/ui/components/kaiwa/*`, `apps/ui/lib/kaiwa/*`  
> **Nguyên tắc:** Tuân thủ design tokens hiện tại (`apps/ui/app/themes/theme.css` — Indigo `#4f46e5`, nền sáng `#f9fafb`, border `#e5e7eb`, Preline/Tailwind). Có thể dựng trước UI với **mock adapter** để không bị chặn bởi `NP-801` (Q-04), sau đó nối API thật khi `NP-802`/`NP-803` hoàn tất.

---

## 1. Mục tiêu & Trải nghiệm cốt lõi

1. **Giao tiếp tự nhiên như người:** Hỗ trợ hai chế độ linh hoạt — **Video Call 1-1** (mặc định, cảm giác gọi điện với Sensei bản xứ) và **Chat văn bản** — cho phép chuyển qua lại ngay trong phiên.
2. **Chế độ Ẩn script (`hideScript`):** Luyện nghe – phản xạ thật bằng cách ẩn toàn bộ phụ đề & transcript; hỗ trợ **"Xem tạm câu vừa rồi"** khi nghe không kịp.
3. **Phản hồi sau lượt nói:** Góp ý diễn đạt tự nhiên hơn bằng tiếng Việt nhẹ nhàng (không khẳng định tuyệt đối), kèm lưu từ vựng vào SRS.
4. **An toàn mạng & Quota:** Hiển thị rõ quota phút/tháng, xử lý `loading / empty / error / timeout / quota_exceeded` không làm treo phiên.

---

## 2. Ảnh mockup tham chiếu (đã duyệt)

| Màn hình / Chế độ | File preview |
|---|---|
| Lobby chọn chủ đề, JLPT, quota & lịch sử | [lobby-scenarios.jpg](./kaiwa-ui-preview/lobby-scenarios.jpg) |
| Video Call — Immersive 1-on-1 (chế độ chính) | [video-immersive.jpg](./kaiwa-ui-preview/video-immersive.jpg) |
| Video Call — Khi bật **Ẩn script** | [video-hide-script.jpg](./kaiwa-ui-preview/video-hide-script.jpg) |
| Video Call — Split Studio (Video + Transcript) | [video-split-studio.jpg](./kaiwa-ui-preview/video-split-studio.jpg) |
| Chat — Split Studio (2 cột: Chat + Phản hồi) | [chat-split-studio.jpg](./kaiwa-ui-preview/chat-split-studio.jpg) |
| Chat — Focused Inline (1 cột + Sidebar) | [chat-focused-inline.jpg](./kaiwa-ui-preview/chat-focused-inline.jpg) |
| Tổng kết & Chấm điểm sau phiên (IELTS × JLPT + Replay) | [summary-report.png](./kaiwa-ui-preview/summary-report.png) |

---

## 3. Đặc tả từng màn hình

### 3.1. Lobby (`/learn/kaiwa`)
- **Thẻ nổi bật — Gọi tự do hằng ngày (Daily Companion):** 1 chạm gọi Video Call ngay không cần chọn kịch bản. Dùng kiến trúc **Memory + Persona** (không train model riêng): nạp `user_kaiwa_memory` + khung giờ (sáng/trưa/tối) + tóm tắt phiên trước để Sensei mở lời tự nhiên như bạn thân. Kèm nút **"Ký ức của Sensei"** (`KaiwaMemoryModal`) để người dùng xem, thêm thói quen hoặc xóa ký ức đã lưu.
- **Header & Quota Card:** Tiêu đề *"AI Kaiwa — Luyện hội thoại tiếng Nhật"* + thẻ quota tháng (`usedMinutes / limitMinutes phút còn lại`, progress bar Indigo).
- **Bộ lọc:**
  - Cấp độ JLPT: `Tất cả`, `N5`, `N4`, `N3`, `N2`, `N1`.
  - Nhóm tình huống: `Đời sống`, `Công việc`, `Du lịch`, `Tự do` (không hard-code, đọc từ config/API).
- **Lưới kịch bản (Scenario Grid):** Mỗi thẻ gồm icon, tiêu đề JP + VN, badge JLPT, thời lượng dự kiến (`~5 phút`), và nút **Bắt đầu** (cho chọn nhanh *Video Call* hoặc *Chat*).
- **Phiên gần đây (Recent Sessions):** Danh sách/bảng gọn với chủ đề, ngày, số lượt nói, nút **Tiếp tục** hoặc **Xem lại**.

### 3.2. Video Call (`/learn/kaiwa/[sessionId]?mode=video`)
- **Layout chính:** Khung sân khấu tối (`#111827`) kiểu FaceTime/Meet + drawer **Transcript & Góp ý** đóng/mở bên phải (trên desktop rộng có thể bung thành Split Studio).
- **Thanh trạng thái trên (Glass Bar):**
  - Trái: Badge kịch bản + cấp độ (vd `N4 · Quán cà phê Tokyo`), timer cuộc gọi (`● 03:24`).
  - Phải: Quota còn lại (`18 phút còn lại`), nút chuyển chế độ (`Video Call | Chat`), nút bật/tắt **Ẩn script**, nút mở **Transcript & Góp ý**.
- **Khung Video AI Sensei:**
  - Hiển thị avatar/video Sensei theo bối cảnh kịch bản + vòng sóng âm trạng thái (*Sensei đang nói / đang lắng nghe / đang suy nghĩ*).
  - Khung **PiP camera người dùng** (`Bạn`) ở góc dưới phải (bật/tắt được).
  - Phụ đề tiếng Nhật + Furigana ở đáy video + nút bật/tắt dịch tiếng Việt.
- **Chế độ Ẩn script (`hideScript = true`):**
  - Nút `Ẩn script` (`EyeOff`) sáng màu Indigo nổi bật trên cả thanh trạng thái trên và thanh điều khiển đáy.
  - Khi bật: **ẩn toàn bộ phụ đề trên video** và **ẩn/đóng cột Transcript**. Thay vào đó chỉ hiện thanh sóng âm tối giản (*"Sensei đang nói..."*) + nút **"Xem tạm câu vừa rồi"** (peek 1 lượt gần nhất trong ~5 giây hoặc đóng thủ công).
- **Thanh điều khiển đáy (Control Dock):**
  - Mic (tự động nhận giọng / nhấn giữ để nói), Camera toggle, **Ẩn script** toggle, Furigana toggle, **Gợi ý trả lời** (hiện 2–3 chip câu mẫu khi bí), và nút đỏ **Kết thúc cuộc gọi**.

### 3.3. Chat (`/learn/kaiwa/[sessionId]?mode=chat`)
- **Cột trái (65% trên desktop):** Luồng hội thoại giữa AI Sensei và người học. Mỗi tin nhắn AI có nút phát audio, Furigana toggle. Khi bật **Ẩn script**, nội dung chữ tin nhắn AI được làm mờ (`blur`), click vào từng tin nhắn để hiện đối chiếu.
- **Cột phải (35%, sticky trên desktop / drawer trên mobile):** Panel **Phản hồi sau lượt**:
  - So sánh câu người dùng vừa nói/nhắn vs. cách diễn đạt tự nhiên hơn.
  - Giải thích ngắn gọn bằng tiếng Việt (giọng điệu gợi ý, không khẳng định tuyệt đối).
  - Chip từ vựng đáng chú ý kèm nút **Lưu vào SRS**.

---

### 3.4. Báo cáo & Chấm điểm sau phiên (`/learn/kaiwa/[sessionId]/summary`)
Khi bấm **Kết thúc cuộc gọi** (hoặc xem lại từ *Phiên gần đây*), chuyển sang màn hình tổng kết gồm 3 phần:
1. **Chấm điểm theo cấp độ JLPT (tiêu chí tương tự IELTS Speaking):**
   - Hiển thị điểm tổng (thang `0–9.0` hoặc `0–100` quy đổi theo level JLPT mục tiêu) + nhận xét tổng quan.
   - Bảng/biểu đồ 4 tiêu chí:
     - **Độ trôi chảy & mạch lạc** *(Fluency & Coherence)*
     - **Từ vựng** *(Lexical Resource)*
     - **Ngữ pháp & độ chính xác** *(Grammatical Range & Accuracy)*
     - **Phát âm & ngữ điệu** *(Pronunciation & Intonation)*
2. **Phân tích lỗi sai chi tiết:**
   - Danh sách các điểm chưa tự nhiên trong phiên: câu gốc của người học vs. câu tự nhiên hơn, gắn thẻ loại lỗi (`Ngữ pháp` / `Từ vựng` / `Ngữ điệu`), giải thích tiếng Việt ngắn gọn.
   - **Lưu & liên kết SRS theo đúng loại:**
     - **Từ vựng / Cụm từ gợi ý:** chip `+ Lưu từ vào SRS` → lưu vào hàng đợi ôn Từ vựng (`/learn/vocab/review`, gắn tag `AI Kaiwa` hoặc gom vào deck riêng trong `/learn/decks`).
     - **Điểm ngữ pháp tương ứng:** chip `Ngữ pháp: <mẫu câu>` → mở thẳng bài học tương ứng tại `/learn/grammar/[id]` (nếu có trong kho) và/hoặc `+ Ôn SRS` đưa vào hàng đợi `/learn/grammar/review`.
3. **Ghi âm cuộc hội thoại & Transcript dạng tin nhắn:**
   - **Audio Player tổng:** Play/Pause, thanh tua (seekbar), tốc độ `0.8x / 1.0x / 1.25x`.
   - **Transcript dạng bong bóng tin nhắn:** Sensei bên trái, Người học bên phải; click vào từng bong bóng để phát đúng đoạn ghi âm (`startMs–endMs`) tương ứng; đánh dấu nhẹ các bong bóng có góp ý lỗi sai; hỗ trợ bật/tắt Furigana & dịch tiếng Việt.

---

## 4. Kiến trúc file & Hợp đồng dữ liệu (`apps/ui/`)

```text
apps/ui/
├── app/learn/kaiwa/
│   ├── page.tsx                  # Lobby chọn kịch bản, Daily Companion & phiên gần đây
│   └── [sessionId]/
│       ├── page.tsx              # Workspace hội thoại (video | chat)
│       └── summary/page.tsx      # Báo cáo chấm điểm, phân tích lỗi & replay ghi âm
├── components/kaiwa/
│   ├── KaiwaLobby.tsx
│   ├── KaiwaMemoryModal.tsx      # Xem / thêm / xóa ký ức thói quen hằng ngày
│   ├── KaiwaVideoStage.tsx       # Video Sensei, PiP, sóng âm, phụ đề / Ẩn script + Xem tạm
│   ├── KaiwaCallControls.tsx     # Control dock (Mic, Cam, Ẩn script, Gợi ý, Kết thúc)
│   ├── KaiwaChatPanel.tsx        # Luồng chat + blur khi Ẩn script
│   ├── KaiwaFeedbackPanel.tsx    # Phản hồi sau lượt + Lưu SRS
│   ├── KaiwaSummaryReport.tsx    # Điểm 4 tiêu chí kiểu IELTS theo JLPT + phân tích lỗi
│   ├── KaiwaReplayTranscript.tsx # Audio player + Transcript dạng bong bóng tin nhắn
│   ├── KaiwaQuotaBadge.tsx       # Hiển thị phút/tháng + cảnh báo gần/hết quota
│   └── KaiwaErrorBanner.tsx      # Trạng thái lỗi / timeout / mất mạng + nút Thử lại
└── lib/kaiwa/
    ├── types.ts                  # Scenario, Session, Turn, UserKaiwaMemory, KaiwaScoreBreakdown, MistakeAnalysis, RecordedTurn
    └── client.ts                 # Mock adapter + interface sẵn sàng nối API NP-802/803
```

---

## 5. Trạng thái bắt buộc (`P8-UI-01` & `T-P8-01..02`)

| Trạng thái | Hành vi UI |
|---|---|
| `loading` | Skeleton ở Lobby; trạng thái *"Đang kết nối Sensei..."* hoặc *"Sensei đang suy nghĩ..."* trong phiên. |
| `empty` | Thông báo rõ khi chưa có phiên gần đây hoặc không có kịch bản khớp bộ lọc JLPT/chủ đề. |
| `error` / `timeout` | Khi provider lỗi hoặc mất mạng: hiển thị `KaiwaErrorBanner` với nút **Thử lại**, **không treo** hay mất lịch sử lượt đã nói. |
| `quota_exceeded` | Khi hết phút/tháng: khóa nút bắt đầu phiên mới, hiển thị thông báo rõ ràng + link sang `/pricing`. |

---

## 6. Kiểm thử & Nghiệm thu

- `pnpm --filter ui typecheck`
- `pnpm --filter ui lint`
- `pnpm --filter ui build`
- Kiểm tra thủ công trên trình duyệt (desktop & mobile):
  1. Lọc JLPT/chủ đề ở Lobby, xem quota, mở phiên mới ở chế độ Video Call.
  2. Bật/tắt **Ẩn script** trên Video Call → phụ đề & transcript ẩn sạch; bấm **Xem tạm câu vừa rồi** → hiện 1 lượt rồi ẩn lại.
  3. Chuyển sang chế độ **Chat** → thấy phản hồi sau lượt & nút lưu SRS.
  4. Giả lập lỗi mạng/timeout và hết quota → UI hiển thị đúng banner, không treo.
