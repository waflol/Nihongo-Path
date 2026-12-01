#!/usr/bin/env node
/**
 * Minna no Nihongo points that the Super Honki import does not cover, written
 * for this project. New records are DRAFT; an existing record is never
 * overwritten, so admin edits survive a re-run.
 *
 * Dry run: node scripts/seed-grammar-minna-gaps.mjs
 * Write DB: node scripts/seed-grammar-minna-gaps.mjs --write
 */
import { config as loadDotenv } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { GrammarPointSchema } from "../dist/content/schemas/grammar-point.schema.js";

loadDotenv();
const write = process.argv.includes("--write");

/** `sibling` is the imported point whose level-view group the new one joins. */
const POINTS = [
  {
    key: "np-n5-001", level: "N5", unit: "5", order: 4, sibling: "n5-023",
    label: "人[ひと]と（いっしょに）～ます",
    meaning: "Làm ~ cùng với ai",
    core: "「と」 đứng sau người cùng thực hiện hành động.",
    forms: ["人 ＋ と（いっしょに） ＋ 動詞"],
    explanation: "Có thể thêm 「いっしょに」 để nhấn mạnh ý cùng nhau. Hỏi người đi cùng dùng 「だれと」. Làm một mình thì nói 「一人[ひとり]で」, không dùng 「と」.",
    examples: [
      ["友達[ともだち]{と}学校[がっこう]へ行[い]きます。", "Tôi đến trường cùng bạn."],
      ["家族[かぞく]{と}日本[にほん]へ来[き]ました。", "Tôi đã đến Nhật cùng gia đình."],
      ["だれ{と}帰[かえ]りますか。……一人[ひとり]で帰[かえ]ります。", "Bạn về với ai? … Tôi về một mình."],
    ],
  },
  {
    key: "np-n5-002", level: "N5", unit: "5", order: 5, sibling: "n5-023",
    label: "いつ～ますか",
    meaning: "Khi nào ~?",
    core: "「いつ」 là từ để hỏi thời điểm.",
    forms: ["いつ ＋ 動詞ますか"],
    explanation: "Sau 「いつ」 không thêm trợ từ 「に」. Khi muốn hỏi giờ cụ thể thì dùng 「何時[なんじ]に」.",
    examples: [
      ["{いつ}日本[にほん]へ来[き]ましたか。……3月25日[さんがつにじゅうごにち]に来[き]ました。", "Bạn đến Nhật khi nào? … Tôi đến ngày 25 tháng 3."],
      ["{いつ}広島[ひろしま]へ行[い]きますか。……来週[らいしゅう]行[い]きます。", "Khi nào bạn đi Hiroshima? … Tuần sau tôi đi."],
      ["誕生日[たんじょうび]は{いつ}ですか。", "Sinh nhật bạn là khi nào?"],
    ],
  },
  {
    key: "np-n5-003", level: "N5", unit: "24", order: 4, sibling: "n5-086", themes: ["cho-nhan"],
    label: "～をくれます",
    meaning: "(Ai đó) cho / tặng tôi ~",
    core: "「くれます」 dùng khi người khác đưa đồ cho mình hoặc cho người phía mình.",
    forms: ["人（cho） は／が ＋ （わたしに） ＋ 物 を ＋ くれます"],
    explanation: "Chủ ngữ là người cho. 「わたしに」 thường được lược bỏ. Người nhận cũng có thể là người nhà của mình. Khi mình là người nhận thì không dùng 「あげます」.",
    examples: [
      ["佐藤[さとう]さんはわたしにチョコレートを{くれました}。", "Chị Sato đã cho tôi sô-cô-la."],
      ["これは母[はは]が{くれた}時計[とけい]です。", "Đây là chiếc đồng hồ mẹ cho tôi."],
      ["田中[たなか]さんは妹[いもうと]にお菓子[かし]を{くれました}。", "Anh Tanaka đã cho em gái tôi bánh kẹo."],
    ],
  },
  {
    key: "np-n4-001", level: "N4", unit: "26", order: 4, sibling: "n4-002", compare: [["np-n4-003", "～ばいいですか"]],
    label: "～たらいいですか",
    meaning: "Nên ~ thế nào? / ~ thì được ạ?",
    core: "Hỏi xin lời khuyên hoặc chỉ dẫn về việc nên làm.",
    forms: ["疑問詞 ＋ 動詞た形 ＋ らいいですか"],
    explanation: "Đi cùng từ để hỏi như 「どう」「どこで」「何[なに]を」. Thường nêu hoàn cảnh trước bằng 「～んですが」.",
    examples: [
      ["日本語[にほんご]が上手[じょうず]になりたいんですが、どう{したらいいですか}。", "Tôi muốn giỏi tiếng Nhật, nên làm thế nào ạ?"],
      ["ごみはどこに出[だ]し{たらいいですか}。", "Tôi nên mang rác ra chỗ nào ạ?"],
      ["切符[きっぷ]はどこで買[か]っ{たらいいですか}。", "Vé thì mua ở đâu ạ?"],
    ],
  },
  {
    key: "np-n4-002", level: "N4", unit: "33", order: 3, sibling: "n4-025",
    label: "～と伝[つた]えていただけませんか",
    meaning: "Anh/chị nhắn giúp rằng ~ được không ạ?",
    core: "Nhờ người khác chuyển lời một cách lịch sự.",
    forms: ["人 に ＋ 普通形 ＋ と伝[つた]えていただけませんか"],
    explanation: "Nội dung cần nhắn đứng trước 「と」 ở thể thường; danh từ và tính từ な giữ 「だ」. Với người thân thiết có thể nói 「～と伝[つた]えてください」.",
    examples: [
      ["田中[たなか]さんに会議[かいぎ]は3時[さんじ]からだ{と伝[つた]えていただけませんか}。", "Anh nhắn giúp với anh Tanaka là cuộc họp bắt đầu từ 3 giờ được không ạ?"],
      ["山田[やまだ]さんに少[すこ]し遅[おく]れる{と伝[つた]えていただけませんか}。", "Chị nhắn giúp với anh Yamada là tôi đến muộn một chút được không ạ?"],
      ["母[はは]に今晩[こんばん]は食事[しょくじ]が要[い]らない{と伝[つた]えてください}。", "Nhắn với mẹ giúp tôi là tối nay tôi không ăn cơm."],
    ],
  },
  {
    key: "np-n4-003", level: "N4", unit: "35", order: 4, sibling: "n4-029", themes: ["dieu-kien"], compare: [["np-n4-001", "～たらいいですか"]],
    label: "～ばいいですか",
    meaning: "Nên ~ thế nào? / Cần ~ thì được ạ?",
    core: "Dùng thể điều kiện ば để hỏi cách làm hoặc xin chỉ dẫn.",
    forms: ["疑問詞 ＋ 動詞条件形（～ば） ＋ いいですか"],
    explanation: "Ý nghĩa gần như 「～たらいいですか」. Trả lời thường dùng 「～ばいいです」 hoặc 「～てください」.",
    examples: [
      ["電気[でんき]がつかないんですが、どう{すればいいですか}。", "Đèn không sáng, tôi nên làm thế nào ạ?"],
      ["空港[くうこう]へ行[い]くには、どのバスに乗[の]れ{ばいいですか}。", "Để đến sân bay thì tôi nên đi xe buýt nào?"],
      ["何時[なんじ]までに来[く]れ{ばいいですか}。", "Tôi cần đến trước mấy giờ ạ?"],
    ],
  },
  {
    key: "np-n4-004", level: "N4", unit: "42", order: 3, sibling: "n4-047",
    label: "数量[すうりょう]＋は／も",
    meaning: "ít nhất cũng ~ (は) / những ~, tới ~ (も)",
    core: "「は」 sau số lượng chỉ mức tối thiểu ước chừng; 「も」 cho thấy người nói thấy số lượng đó là nhiều.",
    forms: ["数量詞 ＋ は", "数量詞 ＋ も"],
    explanation: "Cùng một con số, chọn 「は」 hay 「も」 tuỳ cách người nói đánh giá: 「は」 là ít nhất chừng đó, 「も」 là nhiều đến thế.",
    examples: [
      ["結婚式[けっこんしき]には10万円[じゅうまんえん]{は}かかります。", "Đám cưới tốn ít nhất cũng 100.000 yên."],
      ["部屋[へや]を借[か]りるのに30万円[さんじゅうまんえん]{も}要[い]りました。", "Để thuê phòng tôi đã cần tới 300.000 yên."],
      ["この本[ほん]を読[よ]むのに1週間[いっしゅうかん]{は}かかります。", "Đọc cuốn sách này mất ít nhất một tuần."],
    ],
  },
  {
    key: "np-n4-005", level: "N4", unit: "49", order: 3, sibling: "n4-067", contexts: ["hoi-thoai", "cong-ty"], compare: [["n4-067", "お／ご～になります"]],
    label: "～れます／～られます（尊敬[そんけい]）",
    meaning: "Cách nói tôn kính hành động của người trên",
    core: "Động từ chia giống thể bị động nhưng dùng để tôn trọng người thực hiện hành động.",
    forms: [
      "I：書[か]きます → 書[か]かれます",
      "II：出[で]かけます → 出[で]かけられます",
      "III：します → されます、来[き]ます → 来[こ]られます",
    ],
    explanation: "Mức tôn kính nhẹ hơn 「お～になります」. Phân biệt với thể bị động nhờ ngữ cảnh và trợ từ: chủ ngữ là người được tôn kính, tân ngữ vẫn dùng 「を」.",
    examples: [
      ["部長[ぶちょう]は何時[なんじ]に戻[もど]ら{れます}か。", "Trưởng phòng mấy giờ quay lại ạ?"],
      ["社長[しゃちょう]は先週[せんしゅう]アメリカへ出張[しゅっちょう]さ{れました}。", "Giám đốc đã đi công tác Mỹ tuần trước."],
      ["先生[せんせい]はもう帰[かえ]ら{れました}。", "Thầy đã về rồi ạ."],
    ],
  },
];

/** Imported points that belong to a lesson but arrived without the textbook link. */
const LINKS = [{ key: "n4-078", unit: "26", order: 3 }];

if (!process.env.MONGODB_URL) throw new Error("MONGODB_URL is not set");
await mongoose.connect(process.env.MONGODB_URL, { autoIndex: false });
try {
  const Grammar = mongoose.model("GrammarPoint", GrammarPointSchema, "grammarpoints");

  const records = [];
  for (const p of POINTS) {
    const sibling = await Grammar.findOne({ sourceProvider: "superhonki", sourceKey: p.sibling }).lean();
    if (!sibling) throw new Error(`Missing sibling ${p.sibling}`);
    const examples = p.examples.map(([sentence, translation]) => ({ sentence, translation }));
    const record = {
      sourceProvider: "nihongopath",
      sourceKey: p.key,
      label: p.label,
      pattern: p.label,
      meaning: p.meaning,
      coreExplanation: p.core,
      forms: p.forms,
      explanations: [p.explanation],
      senses: [{ no: 1, examples }],
      examples,
      compareWith: (p.compare ?? []).map(([grammarId, label]) => ({ grammarId, label })),
      level: p.level,
      groupNo: sibling.groupNo,
      groupJa: sibling.groupJa,
      groupVi: sibling.groupVi,
      themeIds: p.themes ?? [],
      contextIds: p.contexts ?? ["hoi-thoai"],
      textbookRefs: [{ textbookId: "minna", unitId: p.unit, order: p.order }],
      sortOrder: Number(sibling.sortOrder ?? 0),
      lang: "vi",
      status: "DRAFT",
    };
    await new Grammar(record).validate();
    records.push(record);
  }

  const links = [];
  for (const link of LINKS) {
    const doc = await Grammar.findOne({ sourceProvider: "superhonki", sourceKey: link.key }).lean();
    if (!doc) throw new Error(`Missing grammar point ${link.key}`);
    if (!doc.textbookRefs?.some((r) => r.textbookId === "minna")) links.push({ ...link, doc });
  }

  console.log(`Validated ${records.length} new points; ${links.length} lesson links to add.`);
  if (!write) {
    console.log("Dry run; add --write to persist.");
  } else {
    if (links.length) {
      const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "grammar");
      mkdirSync(dir, { recursive: true });
      const file = join(dir, `backup-minna-gaps-${Date.now()}.ejson`);
      writeFileSync(file, mongoose.mongo.BSON.EJSON.stringify(links.map((l) => l.doc), { relaxed: false }));
      console.log(`Backed up linked points to ${file}`);
    }
    let inserted = 0;
    for (const record of records) {
      const result = await Grammar.updateOne(
        { sourceProvider: record.sourceProvider, sourceKey: record.sourceKey },
        { $setOnInsert: record },
        { upsert: true },
      );
      inserted += result.upsertedCount;
    }
    for (const link of links) {
      // editedAt keeps a later import from removing the link again.
      await Grammar.updateOne(
        { _id: link.doc._id },
        { $push: { textbookRefs: { textbookId: "minna", unitId: link.unit, order: link.order } }, $set: { editedAt: new Date() } },
      );
    }
    console.log(`Inserted ${inserted} DRAFT points; linked ${links.length}.`);
  }
} finally {
  await mongoose.disconnect();
}
