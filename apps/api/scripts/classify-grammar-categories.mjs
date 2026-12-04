#!/usr/bin/env node
/**
 * Fill themeIds / contextIds on grammar points that have none (the ones imported from
 * jlptvietnam / tiengnhatdongian / vnjpclub), by keyword rules over the meaning + explanation
 * text. Points that already have categories are never touched; ids are the slugs of
 * `grammar_categories`. Heuristic — admins fix the odd one in the editor.
 *
 * Dry run: node scripts/classify-grammar-categories.mjs
 * Write DB: node scripts/classify-grammar-categories.mjs --write
 */
import { config as loadDotenv } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

loadDotenv();
const write = process.argv.includes("--write");
const PROVIDERS = ["jlptvietnam", "tiengnhatdongian", "vnjpclub"];

/** Whole-word match over Vietnamese text (plain \b does not know accented letters). */
const W = (words) => new RegExp(`(?<![\\p{L}])(?:${words})(?![\\p{L}])`, "u");

/** [theme slug, regex over the lower-cased meaning line] — every hit counts, first two kept. */
const THEMES = [
  ["cho-nhan", W("tặng|biếu|nhận được|cho tôi|cho mình|làm .{1,12} cho (?:tôi|mình|ai)")],
  ["the-thai", W("bị động|sai khiến|bị bắt|bắt (?:ai )?làm|cho phép")],
  ["suy-doan", W("có lẽ|chắc (?:chắn )?là|hình như|nghe nói|dường như|có vẻ|hẳn là|e rằng|có khả năng|được cho là|người ta")],
  ["dieu-kien", W("nếu|giả sử|một khi|hễ|miễn là|trong trường hợp|trừ khi|chừng nào|nếu như")],
  ["nghich-tiep", W("mặc dù|tuy|dù|nhưng|thế mà|vậy mà|cho dù|ngược lại|trái lại|dẫu|mặc cho")],
  ["nguyen-nhan", W("vì|bởi vì|do|tại|nhờ|lý do|chính vì|nguyên nhân")],
  ["ket-qua", W("kết quả|kết cục|rốt cuộc|cuối cùng|dẫn đến|sau cùng|hóa ra")],
  ["muc-dich", W("để|nhằm|mục đích|dành cho|dành riêng|phương tiện")],
  ["so-sanh", W("so với|hơn|không bằng|giống như|tương tự|trái ngược|như là|cứ như")],
  ["thoi-gian", W("khi|lúc|sau khi|trước khi|vừa mới|ngay khi|trong khi|trong lúc|suốt|kể từ|đang|sắp|mỗi lần|thỉnh thoảng|luôn luôn|đã từng|lần đầu|ngay lập tức|sau đó|trước|hồi")],
  ["kha-nang", W("có thể|không thể|khả năng|phải (?!không)|cần phải|không được|cấm|bắt buộc|đành phải|buộc phải|không cần")],
  ["y-chi", W("định|dự định|quyết định|muốn|hãy cùng|đề nghị|mời|xin hãy|rủ|quyết tâm")],
  ["cam-xuc", W("thật là|vui|buồn|tiếc|sợ|lo lắng|xúc động|thương|hối|không chịu nổi|vô cùng|cảm giác|cảm thấy")],
  ["nhan-manh", W("nhấn mạnh|ngay cả|thậm chí|đến cả|tuyệt đối|hoàn toàn|cực kỳ|đến mức|quá|chính là|chỉ có")],
  ["liet-ke", W("liệt kê|nào là|ví dụ|chẳng hạn|vân vân|hoặc là|hay là|và những")],
  ["bo-sung", W("không chỉ|hơn nữa|thêm vào|ngoài ra|đồng thời|vừa|bên cạnh|song song|lại còn|không những")],
  ["bat-chap", W("bất chấp|mặc kệ|phớt lờ|không màng|không bận tâm|bất kể")],
  ["chu-de", W("nói đến|nhắc đến|về việc|liên quan|đối với|xoay quanh|đề tài|chủ đề")],
  ["danh-gia", W("đánh giá|nhận xét|đáng|xứng|đáng giá|thật đáng|không đáng|nói chung|khen|chê")],
  ["pham-vi", W("phạm vi|giới hạn|trong khoảng|tối đa|tối thiểu|ít nhất|nhiều nhất|từ .{1,12} đến|khoảng|chừng|trong vòng")],
  ["can-cu", W("căn cứ|dựa vào|dựa trên|theo như|theo|tiêu chuẩn|xét từ|xét theo|nhìn từ|tùy theo|tùy vào|tùy thuộc|ứng với|tương ứng")],
  ["trang-thai", W("trạng thái|dáng vẻ|khuynh hướng|xu hướng|trở nên|trở thành|dần dần|ngày càng|trông|tình trạng|toàn là|đầy|giả vờ|tỏ vẻ")],
];

/** Context: only explicit style words in the explanation; otherwise the level decides. */
const CONTEXTS = [
  ["van-hoc", W("văn chương|văn học|cổ văn|tiểu thuyết|cổ điển")],
  ["bao-chi", W("báo chí|tin tức|bản tin|phóng sự|thông cáo")],
  ["van-ban", W("văn viết|trang trọng|luận văn|bài luận|bình luận|cứng nhắc|văn bản|văn phong")],
  ["hoi-thoai", W("văn nói|thân mật|hội thoại|suồng sã|khẩu ngữ|giao tiếp hàng ngày")],
];

if (!process.env.MONGODB_URL) throw new Error("MONGODB_URL is not set");
await mongoose.connect(process.env.MONGODB_URL, { autoIndex: false });
try {
  const db = mongoose.connection;
  const cats = new Set((await db.collection("grammar_categories").find({}).toArray()).map((c) => c.slug ?? String(c._id)));
  const col = db.collection("grammarpoints");
  const docs = await col
    .find({ sourceProvider: { $in: PROVIDERS }, "themeIds.0": { $exists: false }, "contextIds.0": { $exists: false } })
    .project({ label: 1, meaning: 1, explanations: 1, coreExplanation: 1, level: 1, sourceProvider: 1, themeIds: 1, contextIds: 1 })
    .toArray();

  const plan = docs.map((d) => {
    const text = `${(d.explanations ?? []).join(" ")} ${d.coreExplanation ?? ""}`.toLowerCase();
    const head = `${d.meaning ?? ""}`.toLowerCase();
    // Theme: the short meaning line only (explanations are too chatty for keyword rules). Max 2.
    const themes = [];
    for (const [id, re] of THEMES) if (re.test(head) && !themes.includes(id) && cats.has(id)) themes.push(id);
    const contexts = [];
    for (const [id, re] of CONTEXTS) if (re.test(text) && cats.has(id)) contexts.push(id);
    const lvl = d.level ?? "";
    if (lvl === "N5" || lvl === "N4") contexts.splice(0, contexts.length, "hoi-thoai");
    else if (!contexts.length) contexts.push(lvl === "N3" ? "hoi-thoai" : "van-ban");
    // Written-style context never sits next to a spoken one for N2/N1 defaults.
    return { _id: d._id, label: d.label, level: lvl, themeIds: themes.slice(0, 2), contextIds: contexts.slice(0, 2) };
  });

  const tally = (key) => plan.flatMap((p) => p[key]).reduce((m, id) => ((m[id] = (m[id] ?? 0) + 1), m), {});
  console.log(`${plan.length} points without categories; ${plan.filter((p) => !p.themeIds.length).length} get no theme.`);
  console.log("themes", JSON.stringify(tally("themeIds")));
  console.log("contexts", JSON.stringify(tally("contextIds")));
  if (!write) {
    for (const p of plan.slice(0, 40)) console.log(p.level, p.label, "→", p.themeIds.join(","), "|", p.contextIds.join(","));
    console.log("Dry run; add --write to persist.");
  } else {
    const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "grammar");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `backup-categories-${Date.now()}.json`), JSON.stringify(plan.map((p) => ({ _id: p._id, themeIds: [], contextIds: [] }))));
    let n = 0;
    for (const p of plan) {
      const r = await col.updateOne({ _id: p._id, "themeIds.0": { $exists: false }, "contextIds.0": { $exists: false } }, { $set: { themeIds: p.themeIds, contextIds: p.contextIds } });
      n += r.modifiedCount;
    }
    console.log(`Updated ${n} points.`);
  }
} finally {
  await mongoose.disconnect();
}
