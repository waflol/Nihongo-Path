# Plan — Shadowing theo bài học có câu (tham khảo Corodomo)

> **Ngày lập:** 30/11/2026. **Trạng thái:** Tôi đã duyệt và đưa `NP-703`, `NP-704`, `NP-708`, `NP-709` vào MVP (30/11/2026,
> [plan-complete-mvp.md](./plan-complete-mvp.md) §2 mục 8). Đã chốt `Q-S1`…`Q-S5` (video tự đăng + YouTube embed, phụ đề YouTube + AI generate, chấm phát âm hướng AI, chỉ giữ 1 audio gần nhất trên máy + cho tải về + không lưu server, hạn mức theo gói). `NP-705`→`NP-706` làm tiếp ngay sau khi chốt benchmark AI; `NP-707` đóng `wontfix`.
> **Thay cho:** cụm task P7-SHADOW cũ gộp trong một ticket NP-703. Plan này tách thành `NP-703`…`NP-709`.
> **Liên kết:** spec §4.6, §4.8, §8, §10 · [OPEN_QUESTIONS](../OPEN_QUESTIONS.md) Q-04, Q-07, Q-22, Q-23, Q-24 ·
> [ADR-entitlements](../adr/ADR-entitlements.md) (hạn mức NP-501…503) · NP-604 (chính tả, P6) · NP-701 (tokenizer).

---

## 1. Corodomo làm Shadowing thế nào (khảo sát 30/11/2026)

Đã xem bằng tài khoản đăng nhập sẵn của Tôi, trên một bài tiếng Nhật 10 phút, 146 câu. **Không ghi âm thử**, nên
phần chấm điểm dưới đây đọc từ giao diện và mã phía trình duyệt, chưa thấy kết quả chấm thật.

**Một bài học = một video + danh sách câu có mốc thời gian (JP + bản dịch).** Trên cùng một trang có 4 chế độ
(đổi bằng `?t=` trên URL): *Shadowing* (xem kèm phụ đề), *Phát âm* (luyện từng câu, ghi âm, chấm),
*Luyện nghe* (chép chính tả), *Bài tập* (quiz do AI tạo).

| Phần | Corodomo có gì |
|---|---|
| Kho bài | Lọc theo ngôn ngữ, trình độ (N5–N1), mục tiêu, chủ đề; mục "Tiếp tục học"; người học tự thêm video bằng link YouTube / tải lên, chọn ngôn ngữ video và phụ đề; phụ đề gắn nhãn "do Corodomo kiểm duyệt" |
| Chế độ xem (Shadowing) | Phụ đề dưới video có furigana và gạch chân từng từ (bấm để tra), bản dịch ngay dưới; danh sách câu bên phải, mỗi câu có nút phát, tự cuộn tới câu đang phát, tìm trong phụ đề, tải phụ đề, **lặp A–B**; mở lại bài thì hỏi "tiếp tục từ 02:00?" |
| Cài đặt khi xem | Bật/tắt bản dịch, furigana, romaji, gạch chân từ; cỡ chữ; **tự dừng sau mỗi câu**; tự dừng video khi tra từ; ẩn video; tự cuộn; âm báo đúng/sai |
| Chế độ Phát âm | Thanh số câu 1…N; **số câu mỗi lượt 1–5**; thẻ "câu hiện tại" có nút Âm thanh, **Ẩn chữ**, Cách đọc (kana + romaji), Bản dịch; ba nút **Phát lại · Kiểm tra phát âm · Tiếp**; bảng 4 điểm **Độ chính xác · Độ trôi chảy · Độ hoàn thiện · Điểm trung bình**; tiến độ "Đã hoàn thành x/146"; tốc độ 0.5×–2×; ẩn video |
| Phím tắt | Enter ghi/dừng ghi · Space phát/tạm dừng · Alt+R phát lại · Shift+→/← câu sau/trước · Esc ẩn/hiện video · `?` bảng phím tắt |
| Chấm điểm (đọc từ mã) | Azure Speech Pronunciation Assessment (câu mẫu làm đối chiếu, chấm tới từng từ, lỗi từng từ: đọc sai / bỏ sót / thừa). Nhận dạng realtime qua WebSocket, có chữ tạm khi đang nói. Giới hạn số giây mỗi lần ghi, trừ hạn mức AI theo giây, hết hạn mức thì mời nâng gói. Điểm tô xanh/vàng/đỏ |
| Dữ liệu giọng nói | Có endpoint gửi từng lượt ghi âm vào một "speech dataset". **Không làm theo** khi chưa có đồng ý riêng (xem §4.5) |
| AI Coaching | Quy trình 5 bước mỗi ngày: **Nghe** (chưa nhìn chữ) → **Hiểu** (đọc script + bản dịch, đánh dấu chỗ nghe chưa ra) → **Đọc đè** (đọc cùng lúc với audio) → **Shadowing** (tắt chữ, nói trễ nửa nhịp) → **Nộp** (ghi lần cuối). Coach chấm từng câu, chỉ chỗ đọc sai / bỏ sót, nhận xét bằng lời |
| Gói | Free có 1 giờ AI/tháng, chấm phát âm dùng được ở Free trong hạn mức đó; Plus 30 giờ, Pro 100 giờ |

## 2. Điều chỉnh so với plan cũ

1. **Shadowing không còn phải chờ P6.** Plan cũ cho `P7-SHADOW-01` phụ thuộc `P6-UI-02` (trình xem transcript), tức là
   chờ cả P6 (storage, worker, STT — Q-04, Q-05, Q-11). Corodomo cho thấy thứ cần thiết chỉ là **bài học có danh sách
   câu kèm mốc thời gian**. Bản mới để admin tự soạn câu hoặc nhập file phụ đề SRT/VTT, nên làm được ngay.
   Khi P6 xong, transcript do STT tạo chỉ là một nguồn nữa để sinh câu cho bài shadowing.
2. **Chấm điểm chỉ cần câu mẫu + giọng người học**, không cần audio gốc. Vì vậy nguồn nào cũng chấm được, kể cả
   YouTube nhúng (không tải audio YouTube về).
3. **Tách một ticket lớn thành 5 ticket.** Ba ticket đầu (bài học, nghe theo, luyện từng câu có ghi âm nghe lại trên máy)
   **không bị chặn** bởi quyết định nào. Chỉ phần gửi giọng nói lên server để chấm và phần lưu bản ghi chờ Q-04/Q-24.
4. **Bổ sung những gì plan cũ thiếu:** chế độ luyện từng câu, số câu mỗi lượt, ẩn chữ, tốc độ, lặp A–B, tự dừng
   sau mỗi câu, tiếp tục từ vị trí cũ, phím tắt, tiến độ theo câu, gợi ý 5 bước, ghi âm rồi tự nghe lại để so.
5. **Mở rộng MVP theo quyết định `Q-S1`…`Q-S5` (30/11/2026):**
   - **Q-S1:** Bật cả **video tự đăng** (`video`/`audio` upload cho admin & bài cá nhân `private` của người học) và **YouTube embed** (IFrame Player API chính thức) ngay trong MVP (`NP-708`).
   - **Q-S2:** Tự lấy **phụ đề có sẵn từ YouTube** (kèm dịch AI nếu thiếu) và **tự sinh phụ đề + bản dịch bằng AI** cho video/audio tự đăng (`NP-709`).
   - **Q-S3:** Chấm phát âm đi theo **hướng AI** (Gemini Multimodal Audio / Whisper STT + đối chiếu mora + LLM nhận xét tiếng Việt) qua interface `SpeechEvaluator` + benchmark `NP-705`.
   - **Q-S4:** **Không lưu bản ghi âm người học trên server.** Chỉ giữ 1 bản ghi gần nhất trên trình duyệt trong lúc luyện, cho phép tải về máy, thoát phiên thì xoá (`NP-704`, `NP-706`; đóng `NP-707`).
   - **Q-S5:** Mọi tính năng tốn tài nguyên áp **hạn mức theo gói** (`FREE` / `PRO` / `VIP`) qua `EntitlementsModule`.
6. **Chưa làm** (ghi rõ để không bị kéo vào): quiz/tóm tắt AI, coach hằng ngày, chấm realtime qua WebSocket, thu thập dữ liệu giọng nói.

## 3. Nguồn bài, quyền sử dụng & phạm vi hiển thị (spec §8, Q-S1)

| Nguồn (`source.kind`) | Phát bằng | Phạm vi & điều kiện dùng |
|---|---|---|
| `tts` | `speechSynthesis` của trình duyệt (`lib/japanese-speech.ts`) | Có sẵn. Câu từ thẻ flashcard / bài chỉ có văn bản, không cần mốc thời gian |
| `audio` | `<audio>` + cắt theo `startMs`/`endMs` | Có sẵn (admin `own`/`licensed` hoặc bài cá nhân `private` của người học). Lưu sha256 trên ổ đĩa local (`AudioRef`) |
| `video` | `<video>` + cắt theo `startMs`/`endMs` | **MVP (`NP-708`, Q-S1).** Hỗ trợ `mp4`/`webm` do admin (`public`, `own`/`licensed`) hoặc người học tự đăng (`private`, cam kết có quyền sử dụng). Lưu ngoài MongoDB, stream HTTP Range có kiểm quyền |
| `youtube` | IFrame Player API chính thức (`seekTo`, `getCurrentTime`) | **MVP (`NP-708`, Q-S1).** Chỉ nhúng theo `youtubeId` (`^[A-Za-z0-9_-]{11}$`), không tải/cắt/lưu cache audio hay video YouTube. Lưu `youtubeId`, `attribution`, `rights: "embed"`, `checkedAt` |

Mọi bài lưu `rights` (`own` / `licensed` / `embed` / `reference`), `attribution` và `visibility` (`public` | `private`, kèm `ownerUserId?`).
- Bài `public` do admin xuất bản (không được là `reference`).
- Bài `private` do người học tự thêm (video tự đăng hoặc link YouTube cá nhân): chỉ chính chủ sở hữu xem/sửa/xoá được; khi xoá bài hoặc xoá tài khoản thì xoá luôn file media đi kèm.

## 4. Thiết kế

### 4.1. Dữ liệu (cập nhật `docs/database.md` khi code — P7-DOC-01)

- **`shadowing_lessons`**: `title`, `level` (N5–N1), `tags[]`, `visibility` (`public` | `private`), `ownerUserId?`, `source { kind: tts | audio | video | youtube, assetId?, youtubeId?, attribution, rights, checkedAt }`,
  `durationMs?`, `status` (`draft` / `published`), `subtitleJob?` (trạng thái tạo phụ đề AI nếu đang chạy), `createdBy`, `schemaVersion`, và
  `segments[] { idx, startMs?, endMs?, text, reading?, translation? }` nhúng trong bài (giới hạn ~400 câu/bài).
  Bài `tts` không có `startMs`/`endMs`.
- **`shadowing_progress`** (một dòng mỗi người × bài, unique `(userId, lessonId)`): `lastPositionMs`, `lastSegmentIdx`,
  `segments[] { idx, practicedAt, attempts, bestScore? }`, `completedCount`.
- **`shadowing_attempts`** (chỉ khi có chấm điểm): `userId`, `lessonId`, `fromIdx`, `toIdx`,
  `scores { overall, accuracy, fluency, completeness, prosody? }`,
  `words[] { text, errorType: none | mispronunciation | omission | insertion, accuracy, note? }`, `tipVi?`,
  `provider`, `model`, `audioMs`, `createdAt`. **Không lưu `audioKey` hay `audioExpiresAt`** (Q-S4: không lưu audio người học trên server).

### 4.2. Tạo bài học & Phụ đề (Admin `/admin/shadowing` & Người học `/learn/shadowing`)

- **Admin (`/admin/shadowing`):** Tạo bài `public`: chọn nguồn (`tts` / `audio` / `video` / `youtube`), nhập câu bằng tay **hoặc** dán/tải SRT/VTT **hoặc** lấy phụ đề YouTube / tự sinh bằng AI (`NP-709`) → xem trước bảng câu → gợi ý cách đọc (`ReadingService` / kuromoji) → lưu nháp → xuất bản. Mọi thao tác có audit (P5-ADMIN-03).
- **Người học (`+ Thêm video luyện tập` trên `/learn/shadowing`):** Tạo bài `private` cá nhân (kiểm hạn mức gói `shadowing-private-lessons`):
  1. Dán link **YouTube** (`NP-708`): tự lấy track phụ đề tiếng Nhật có sẵn (ưu tiên manual `ja`, sau đó auto `ja`), gộp mảnh thành câu ≤ 300 ký tự, dịch tiếng Việt qua `AiServicesService` nếu thiếu (`NP-709`). Nếu video không có phụ đề tiếng Nhật, báo rõ để người học dán SRT/VTT (không tải audio YouTube).
  2. Tải lên **video/audio** tự đăng (`NP-708`): kiểm MIME (`mp4`/`webm`/`mp3`/`m4a`/`ogg`/`wav`), giới hạn dung lượng/thời lượng (mặc định MVP ≤ 100 MB / ≤ 20 phút). Chọn tự sinh phụ đề & dịch bằng AI (`SpeechTranscriber` + `ReadingService` + `AiServicesService`, chạy nền kèm `ProgressPopup`, tính hạn mức `shadowing-subtitles`) hoặc dán SRT/VTT.
- Kiểm tra khi lưu: mốc thời gian tăng dần, không chồng nhau, câu không rỗng; báo lỗi theo số dòng.

### 4.3. Người học — danh sách và chế độ Nghe theo

- `/learn/shadowing`: lọc theo cấp (mặc định `targetLevel` của NP-411) và chủ đề; tách rõ mục **"Bài của tôi"** (`private`) và kho công khai; mục "Tiếp tục học"; mục "Câu ví dụ từ thẻ của tôi" (bài `tts` sinh tự động).
- `/learn/shadowing/[id]?mode=listen`: trình phát (`<audio>`, `<video>`, hoặc YouTube IFrame Player) + nút **Ẩn/Hiện video (`Esc`)** + câu hiện tại (`SentenceFurigana`) + bản dịch; danh sách câu bấm để nhảy,
  tự cuộn; lặp một câu N lần; lặp A–B; tự dừng sau mỗi câu; tốc độ 0.5×–1.5×; bật/tắt furigana / romaji / bản dịch;
  mở lại thì hỏi có tiếp tục từ vị trí cũ không (`shadowing_progress.lastPositionMs`).
- Cách lặp đúng một câu với `<audio>` / `<video>`: theo dõi `timeupdate` + `requestAnimationFrame` gần `endMs`, tua về `startMs`. Với YouTube IFrame: poll `getCurrentTime()` khi đang phát. Nghiệm thu: lệch không quá ~150 ms (`T-P7-11`, `T-P7-16`).

### 4.4. Người học — chế độ Luyện từng câu & vòng đời audio ghi âm (Q-S4)

- `/learn/shadowing/[id]?mode=practice`: thanh số câu; số câu mỗi lượt 1–5; công tắc **Ẩn chữ / Cách đọc / Bản dịch**;
  ba nút **Phát lại · Ghi âm · Tiếp**; dải gợi ý 5 bước Nghe → Hiểu → Đọc đè → Shadowing → Ghi âm (chỉ gợi ý, không bắt buộc);
  tiến độ "x / N câu" lưu vào `shadowing_progress`.
- Phím tắt giống Corodomo (Enter, Space, Alt+R, Shift+←/→, Esc, `?`), bỏ qua khi đang gõ trong ô nhập.
- **Ghi âm & vòng đời audio (Q-S4):**
  - `MediaRecorder` → blob URL cục bộ trên trình duyệt, phát lại cạnh audio mẫu để tự so; tối đa 30 giây mỗi lượt.
  - **Chỉ giữ duy nhất 1 bản ghi âm gần nhất** trong phiên luyện tập: khi ghi lượt mới hoặc chuyển câu mới và ghi lại, `URL.revokeObjectURL` giải phóng bản cũ ngay.
  - Có nút **"Tải bản ghi về máy"** (`download`) để người học tự lưu bản ghi gần nhất nếu muốn.
  - **Thoát trang luyện tập / đóng tab:** giải phóng và xoá sạch blob audio. Không có file audio nào được lưu lại trên trình duyệt hay trên server sau khi kết thúc luyện tập.
- Điện thoại: nút ghi lớn ở đáy, danh sách câu là sheet kéo lên.

### 4.5. Chấm phát âm bằng AI (Q-S3), đồng ý (Q-S4), hạn mức theo gói (Q-S5)

- **Interface `SpeechEvaluator.evaluate({ audio, mime, referenceText, reading?, lang: "ja-JP" })`** → `{ overall, accuracy, fluency, completeness, prosody?, words[], tipVi? }`, có adapter giả cho dev/test.
- **Lựa chọn công nghệ chấm phát âm (`Q-S3` — khuynh hướng dùng AI):**
  1. **Phương án 1 (Khuyên dùng — AI Multimodal trực tiếp, Gemini Audio):** Gửi trực tiếp buffer audio ngắn + câu mẫu qua `AiServicesService` (Gemini 2.5/3.x Flash đã có trong catalog) với JSON Schema chặt để chấm 4 điểm, chỉ lỗi từng từ và viết **nhận xét tiếng Việt tự nhiên** (trường âm `ー`, âm ngắt `っ`, âm mũi `ん`, trợ từ). Không cần thêm tài khoản/SDK ngoài.
  2. **Phương án 2 (STT Whisper + Đối chiếu Mora tất định + LLM Coach):** Dùng Whisper (`groq`/`openai`) chép lời ra kana → so khớp chuỗi mora tất định (Levenshtein trên mora để bắt lỗi `omission`/`insertion`/`mispronunciation` không ảo giác) → tính điểm minh bạch + LLM góp ý tiếng Việt.
  3. **Phương án 3 (Đối chứng benchmark — Azure Pronunciation Assessment):** Dùng làm mốc tham chiếu trong benchmark `NP-705` (nếu cần chấm âm vị cấp phoneme).
  - Cả (1) và (2) được triển khai trong `NP-705` và benchmark trên bộ câu N5–N1 người Việt đọc để chốt mặc định trong `ADR-speech-eval.md`.
- **Luồng chấm điểm (RAM-only, Q-S4):** Trình duyệt ghi xong → `POST /shadowing/attempts` (multipart, ≤ 30 s, kiểm MIME) → API **chỉ giữ audio trong RAM** trong lúc gọi AI chấm, nhận điểm xong **giải phóng buffer ngay lập tức** (không ghi đĩa, không lưu object storage) → lưu điểm vào `shadowing_attempts` → trả kết quả.
- **Hạn mức theo gói (Q-S5):** Dùng `EntitlementsModule` + `QuotaService` (cấu hình trên `/admin/entitlements` cho `FREE` / `PRO` / `VIP`, `overLimit: BLOCK` → 429 mời nâng gói):
  - `shadowing-score`: theo **giây audio** chấm phát âm AI (reserve → settle theo giây thật → release khi provider lỗi/timeout).
  - `shadowing-subtitles`: theo **giây/phút media** hoặc lượt tạo phụ đề/dịch AI (`NP-709`).
  - `shadowing-private-lessons`: giới hạn số bài video/YouTube cá nhân theo gói (`NP-708`).
- **Hiển thị & Consent (Q-S4):** 4 điểm + câu mẫu tô màu theo lỗi từng từ + góp ý tiếng Việt; luôn kèm dòng *"Điểm do AI chấm, chỉ để tham khảo"* (spec §4.8, `T-P7-08`). Hộp thoại consent trước lần chấm đầu nêu rõ: audio chỉ xử lý tức thời trên RAM để chấm rồi xoá ngay, không lưu trên server, không dùng làm dữ liệu huấn luyện. Lưu phiên bản và thời điểm đồng ý trên user; rút lại được ở `/account`.
- **Xoá tài khoản:** xoá `shadowing_progress`, `shadowing_attempts`, bài `private` của người dùng và các file video/audio tự đăng của họ (`account-deletion.service.ts`).

## 5. Đã có trong working tree (chưa commit, 30/11/2026)

- `apps/ui/app/learn/shadowing/page.tsx` + `components/learn/shadowing-practice.tsx`: lấy câu ví dụ từ tối đa 8 bộ thẻ
  từ vựng, đọc bằng giọng Nhật của trình duyệt, nút "Câu tiếp theo"; chưa ghi âm, chưa lưu gì.
- `apps/ui/lib/japanese-speech.ts`: chọn giọng ja tốt nhất, đọc phần kana trong ngoặc thay cho kanji.
- Ô "声 Shadowing" trên `/learn` đã trỏ tới `/learn/shadowing`.

Bản v0 này được giữ làm nguồn `tts` "Câu ví dụ từ thẻ của tôi" trong NP-703, không bỏ đi.

**Cập nhật 30/11 (NP-703):** logic v0 đã chuyển sang `components/learn/shadowing-cards.tsx` (bài `tts` sinh trong trình duyệt,
mở ở `/learn/shadowing/cards` bằng cùng trình phát Nghe theo); `shadowing-practice.tsx` không còn dùng.

## 6. Ticket

| Ticket | Nội dung | Checklist | Chặn bởi |
|---|---|---|---|
| [NP-703](../issues/NP-703.md) | Bài shadowing (schema, admin soạn/nhập SRT-VTT, API) + chế độ Nghe theo (`tts`/`audio`) | P7-SHADOW-05, P7-SHADOW-01 | — |
| [NP-704](../issues/NP-704.md) | Chế độ Luyện từng câu + ghi âm gần nhất trên máy + tải về + tiến độ theo câu | P7-SHADOW-06, P7-SHADOW-02 | NP-703 |
| [NP-708](../issues/NP-708.md) | Nguồn video MVP: YouTube IFrame + tải lên video/audio (admin & bài cá nhân) + hạn mức gói | P7-SHADOW-09 | NP-703 |
| [NP-709](../issues/NP-709.md) | Phụ đề tự động: lấy caption YouTube + AI STT sinh câu & dịch tiếng Việt + hạn mức gói | P7-SHADOW-10 | NP-708 |
| [NP-705](../issues/NP-705.md) | Interface `SpeechEvaluator` + adapter giả + adapter AI (Gemini Audio / Whisper+Mora) + benchmark + ADR | P7-SHADOW-08, P7-SHADOW-03 | — (Tôi duyệt ADR sau benchmark, Q-04) |
| [NP-706](../issues/NP-706.md) | Chấm điểm AI trong chế độ luyện: consent, RAM-only (Q-S4), 4 điểm + lỗi từ, hạn mức theo gói (Q-S5) | P7-SHADOW-07 | NP-704, NP-705 |
| ~~[NP-707](../issues/NP-707.md)~~ | ~~Lưu bản ghi trên server, retention~~ — **đóng `wontfix` (30/11/2026, Q-S4)** | ~~P7-SHADOW-04, P7-SEC-01~~ | — |

Thứ tự đề xuất: hoàn tất verify `NP-703` / `NP-704` → `NP-708` → `NP-709` (hoàn thiện MVP Shadowing) → `NP-705` (adapter AI + benchmark) → `NP-706`. Chế độ chép chính tả trên cùng bài học thuộc NP-604 (P6-UI-03), dùng lại `shadowing_lessons` khi tới lượt.

## 7. Test case thêm

| ID | Nội dung |
|---|---|
| T-P7-11 | Lặp một câu đúng `startMs`/`endMs` (lệch ≤ ~150 ms), lặp A–B đúng hai mốc |
| T-P7-12 | Nhập SRT/VTT lỗi (mốc chồng nhau, giảm dần, câu rỗng) bị từ chối, báo đúng số dòng |
| T-P7-13 | Hết hạn mức chấm → bị chặn 429 rõ ràng; provider lỗi/timeout → hạn mức được hoàn |
| T-P7-14 | Xoá tài khoản xoá tiến độ, lượt chấm, bài `private` và file video/audio tự đăng của người đó |
| T-P7-15 | Ghi âm ở chế độ luyện (chưa bật chấm) không gửi request nào chứa audio |
| T-P7-16 | YouTube IFrame: phát/lặp đúng mốc câu, không tải file video/audio YouTube về server |
| T-P7-17 | Bài `private` và media tự đăng của User A không lộ cho User B (403/404) |
| T-P7-18 | Ghi âm Q-S4: chỉ giữ 1 bản gần nhất, tải về máy được, rời trang luyện tập giải phóng blob |
