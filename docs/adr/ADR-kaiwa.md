# ADR-kaiwa: Kiến trúc AI Kaiwa & Quản lý chi phí

- **Trạng thái:** Accepted
- **Ngày:** 2026-12-02
- **Phạm vi:** P8 (`NP-801`, `NP-802`, `NP-803`, `NP-804`)

## 1. Quyết định Provider & Daily Companion
- **Không tự train/host model AI riêng.** Sử dụng các model nền tảng (Gemini Live / OpenAI Realtime hoặc fallback nội bộ khi chưa cấu hình API key) qua lớp `KaiwaAiService`.
- **Daily Companion (Gọi tự do hằng ngày):** Dùng kiến trúc **Memory + Persona** (`kaiwa_memories` + tóm tắt phiên + ngữ cảnh khung giờ sáng/trưa/tối) thay vì fine-tune model theo từng người dùng.

## 2. Timeout, Fallback & Đo chi phí
- Mọi lượt gọi provider được bọc `Promise.race` với timeout mặc định `15_000ms` (`KAIWA_PROVIDER_TIMEOUT`).
- Khi provider timeout hoặc lỗi, hệ thống trả về câu phản hồi fallback an toàn và giữ nguyên toàn bộ lịch sử phiên (`T-P8-02`).
- Mỗi phiên ghi nhận `estimatedCostUsd` và `provider` trên `kaiwa_sessions`.

## 3. Entitlement & Quota
- `POST /kaiwa/sessions` và `POST /kaiwa/sessions/:id/turns` gắn `@RequireEntitlement("kaiwa")` (403 khi gói không có quyền) và `@Quota("kaiwa", 1)` (429 khi hết quota phút/tháng).

## 4. Giọng nói & Avatar biểu cảm khi Video Call
- **Mặc định (Zero-cost / Instant):** Dùng Web Speech API (`ja-JP` TTS + STT tại `apps/ui/lib/kaiwa/speech.ts`) kết hợp Avatar biểu cảm đồng bộ trạng thái *đang nói / đang lắng nghe / đang suy nghĩ* trong `KaiwaVideoStage`.
- **Nâng cấp Photorealistic Realtime (Pluggable):** Kiến trúc sẵn sàng cắm thêm **Gemini Live / OpenAI Realtime Audio** + **WebRTC Talking-Head Avatar** (Simli, HeyGen Interactive Avatar, Tavus hoặc TalkingHead 3D) qua cấu hình `NEXT_PUBLIC_KAIWA_AVATAR_PROVIDER`.
