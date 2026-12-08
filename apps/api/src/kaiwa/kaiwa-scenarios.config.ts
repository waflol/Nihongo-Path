export interface KaiwaScenarioConfig {
  id: string;
  titleJa: string;
  titleVi: string;
  description: string;
  level: "N5" | "N4" | "N3" | "N2" | "N1";
  category: "daily" | "work" | "travel" | "free";
  estimatedMinutes: number;
  isDailyCompanion?: boolean;
  senseiName: string;
  senseiRole: string;
  settingLabel: string;
  openingTurn: {
    ja: string;
    furigana: string;
    vi: string;
  };
  hintChips: string[];
}

export const KAIWA_SCENARIOS: KaiwaScenarioConfig[] = [
  {
    id: "daily-companion",
    titleJa: "毎日のフリートーク",
    titleVi: "Gọi tự do hằng ngày",
    description: "Sensei nhớ thói quen và trò chuyện tự nhiên theo khung giờ sáng/trưa/tối.",
    level: "N4",
    category: "free",
    estimatedMinutes: 5,
    isDailyCompanion: true,
    senseiName: "Aoi Sensei",
    senseiRole: "Bạn đồng hành AI",
    settingLabel: "Phòng khách Tokyo",
    openingTurn: {
      ja: "おはよう！今日も仕事？朝ごはんもう食べた？",
      furigana: "おはよう！きょうもしごと？あさごはんもうたべた？",
      vi: "Chào buổi sáng! Hôm nay bạn đi làm chứ? Ăn sáng chưa?",
    },
    hintChips: [
      "うん、これから仕事に行くよ。",
      "まだ食べてないんだ。コーヒーだけ飲んだよ。",
    ],
  },
  {
    id: "cafe-order",
    titleJa: "カフェで注文",
    titleVi: "Đặt món ở quán cà phê",
    description: "Gọi đồ uống, chọn dùng tại quán hay mang đi và thanh toán lịch sự.",
    level: "N4",
    category: "daily",
    estimatedMinutes: 5,
    senseiName: "Hina Sensei",
    senseiRole: "Nhân viên quán cà phê",
    settingLabel: "Quán cà phê Tokyo",
    openingTurn: {
      ja: "いらっしゃいませ！ご注文はお決まりですか？",
      furigana: "いらっしゃいませ！ごちゅうもんはおきまりですか？",
      vi: "Xin chào quý khách! Quý khách đã chọn được món chưa ạ?",
    },
    hintChips: [
      "ホットコーヒーを一つお願いします。",
      "店内でいただきます。",
      "クレジットカードで払えますか？",
    ],
  },
  {
    id: "konbini-shopping",
    titleJa: "コンビニで買い物",
    titleVi: "Mua đồ tại Konbini",
    description: "Hâm nóng đồ ăn, lấy túi ni-lông và thanh toán bằng thẻ IC.",
    level: "N5",
    category: "daily",
    estimatedMinutes: 4,
    senseiName: "Kenji Sensei",
    senseiRole: "Nhân viên cửa hàng tiện lợi",
    settingLabel: "Konbini Shibuya",
    openingTurn: {
      ja: "いらっしゃいませ！お弁当は温めますか？",
      furigana: "いらっしゃいませ！おべんとうはあたためますか？",
      vi: "Xin chào! Quý khách có muốn hâm nóng hộp cơm không ạ?",
    },
    hintChips: [
      "はい、お願いします。",
      "いいえ、大丈夫です。",
    ],
  },
  {
    id: "it-interview",
    titleJa: "ITエンジニア面接",
    titleVi: "Phỏng vấn việc làm IT",
    description: "Giới thiệu bản thân, kinh nghiệm dự án và lý do ứng tuyển bằng Keigo.",
    level: "N3",
    category: "work",
    estimatedMinutes: 8,
    senseiName: "Takahashi Sensei",
    senseiRole: "Tech Lead phỏng vấn",
    settingLabel: "Văn phòng Roppongi",
    openingTurn: {
      ja: "本日はお時間ありがとうございます。まず自己紹介をお願いします。",
      furigana: "ほんじつはおじかんありがとうございます。まずじこしょうかいをおねがいします。",
      vi: "Cảm ơn bạn đã dành thời gian hôm nay. Trước tiên, mời bạn giới thiệu bản thân.",
    },
    hintChips: [
      "よろしくお願いいたします。バックエンドエンジニアとして3年働いています。",
    ],
  },
  {
    id: "tokyo-directions",
    titleJa: "東京駅で道案内",
    titleVi: "Hỏi đường ở ga Tokyo",
    description: "Hỏi đường ra cửa soát vé, chuyển tuyến Shinkansen và thời gian đi bộ.",
    level: "N4",
    category: "travel",
    estimatedMinutes: 5,
    senseiName: "Yuki Sensei",
    senseiRole: "Nhân viên nhà ga",
    settingLabel: "Ga Tokyo",
    openingTurn: {
      ja: "何かお探しですか？",
      furigana: "なにかおさがしですか？",
      vi: "Bạn đang tìm đường đi đâu ạ?",
    },
    hintChips: [
      "すみません、新幹線の乗り場はどこですか？",
    ],
  },
  {
    id: "clinic-visit",
    titleJa: "病院で症状を説明",
    titleVi: "Mô tả triệu chứng khi khám bệnh",
    description: "Nói về triệu chứng sốt, ho, dị ứng thuốc với bác sĩ.",
    level: "N2",
    category: "daily",
    estimatedMinutes: 7,
    senseiName: "Sato Sensei",
    senseiRole: "Bác sĩ nội khoa",
    settingLabel: "Phòng khám Shinjuku",
    openingTurn: {
      ja: "今日はどうされましたか？いつ頃から症状がありますか？",
      furigana: "きょうはどうされましたか？いつごろからしょうじょうがありますか？",
      vi: "Hôm nay bạn thấy trong người thế nào? Triệu chứng bắt đầu từ khi nào?",
    },
    hintChips: [
      "昨日の夜から熱があって、喉も痛いです。",
    ],
  },
];
