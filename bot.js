const { chromium } = require('playwright-extra');
const stealth = require('puppeteer-extra-plugin-stealth')();
chromium.use(stealth);

// ==========================================
// 1. 天気位置データ（地方・都道府県・座標）
// ==========================================

const WEATHER_REGIONS = {
  '北海道': ['札幌市', '稚内市', '福島町', '陸別町', 'えりも町', '中標津町'],
  '東北': ['青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県'],
  '関東': ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県'],
  '中部': ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県'],
  '近畿': ['三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県'],
  '中国': ['鳥取県', '島根県', '岡山県', '広島県', '山口県'],
  '四国': ['徳島県', '香川県', '愛媛県', '高知県'],
  '九州': ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県'],
  '沖縄': ['沖縄県']
};

const PREF_CAPITALS = {
  '青森県': '青森市', '岩手県': '盛岡市', '宮城県': '仙台市', '秋田県': '秋田市', '山形県': '山形市', '福島県': '福島市',
  '茨城県': '水戸市', '栃木県': '宇都宮市', '群馬県': '前橋市', '埼玉県': 'さいたま市', '千葉県': '千葉市', '東京都': '新宿区', '神奈川県': '横浜市',
  '新潟県': '新潟市', '富山県': '富山市', '石川県': '金沢市', '福井県': '福井市', '山梨県': '甲府市', '長野県': '長野市', '岐阜県': '岐阜市', '静岡県': '静岡市', '愛知県': '名古屋市',
  '三重県': '津市', '滋賀県': '大津市', '京都府': '京都市', '大阪府': '大阪市', '兵庫県': '神戸市', '奈良県': '奈良市', '和歌山県': '和歌山市',
  '鳥取県': '鳥取市', '島根県': '松江市', '岡山県': '岡山市', '広島県': '広島市', '山口県': '山口市',
  '徳島県': '徳島市', '香川県': '高松市', '愛媛県': '松山市', '高知県': '高知市',
  '福岡県': '福岡市', '佐賀県': '佐賀市', '長崎県': '長崎市', '熊本県': '熊本市', '大分県': '大分市', '宮崎県': '宮崎市', '鹿児島県': '鹿児島市', '沖縄県': '那覇市'
};

const WEATHER_LOCATIONS = {
  '札幌市': { label: '北海道 札幌市', lat: 43.0642, lon: 141.3469 },
  '稚内市': { label: '北海道 稚内市', lat: 45.4156, lon: 141.6731 },
  '福島町': { label: '北海道 福島町', lat: 41.4819, lon: 140.2519 },
  '陸別町': { label: '北海道 陸別町', lat: 43.4678, lon: 143.7431 },
  'えりも町': { label: '北海道 えりも町', lat: 42.0167, lon: 143.1500 },
  '中標津町': { label: '北海道 中標津町', lat: 43.5539, lon: 144.9711 },
  '青森県': { label: '青森県（青森市）', lat: 40.8244, lon: 140.7400 },
  '青森市': { label: '青森県 青森市', lat: 40.8244, lon: 140.7400 },
  '岩手県': { label: '岩手県（盛岡市）', lat: 39.7036, lon: 141.1525 },
  '盛岡市': { label: '岩手県 盛岡市', lat: 39.7036, lon: 141.1525 },
  '宮城県': { label: '宮城県（仙台市）', lat: 38.2689, lon: 140.8719 },
  '仙台市': { label: '宮城県 仙台市', lat: 38.2689, lon: 140.8719 },
  '秋田県': { label: '秋田県（秋田市）', lat: 39.7186, lon: 140.1025 },
  '秋田市': { label: '秋田県 秋田市', lat: 39.7186, lon: 140.1025 },
  '山形県': { label: '山形県（山形市）', lat: 38.2406, lon: 140.3633 },
  '山形市': { label: '山形県 山形市', lat: 38.2406, lon: 140.3633 },
  '福島県': { label: '福島県（福島市）', lat: 37.7500, lon: 140.4678 },
  '福島市': { label: '福島県 福島市', lat: 37.7500, lon: 140.4678 },
  '茨城県': { label: '茨城県（水戸市）', lat: 36.3414, lon: 140.4467 },
  '水戸市': { label: '茨城県 水戸市', lat: 36.3414, lon: 140.4467 },
  '栃木県': { label: '栃木県（宇都宮市）', lat: 36.5658, lon: 139.8836 },
  '宇都宮市': { label: '栃木県 宇都宮市', lat: 36.5658, lon: 139.8836 },
  '群馬県': { label: '群馬県（前橋市）', lat: 36.3911, lon: 139.0608 },
  '前橋市': { label: '群馬県 前橋市', lat: 36.3911, lon: 139.0608 },
  '埼玉県': { label: '埼玉県（さいたま市）', lat: 35.8569, lon: 139.6489 },
  'さいたま市': { label: '埼玉県 さいたま市', lat: 35.8569, lon: 139.6489 },
  '千葉県': { label: '千葉県（千葉市）', lat: 35.6047, lon: 140.1233 },
  '千葉市': { label: '千葉県 千葉市', lat: 35.6047, lon: 140.1233 },
  '東京都': { label: '東京都（新宿区）', lat: 35.6895, lon: 139.6917 },
  '新宿区': { label: '東京都 新宿区', lat: 35.6895, lon: 139.6917 },
  '神奈川県': { label: '神奈川県（横浜市）', lat: 35.4478, lon: 139.6425 },
  '横浜市': { label: '神奈川県 横浜市', lat: 35.4478, lon: 139.6425 },
  '新潟県': { label: '新潟県（新潟市）', lat: 37.9022, lon: 139.0236 },
  '新潟市': { label: '新潟県 新潟市', lat: 37.9022, lon: 139.0236 },
  '富山県': { label: '富山県（富山市）', lat: 36.6953, lon: 137.2114 },
  '富山市': { label: '富山県 富山市', lat: 36.6953, lon: 137.2114 },
  '石川県': { label: '石川県（金沢市）', lat: 36.5944, lon: 136.6256 },
  '金沢市': { label: '石川県 金沢市', lat: 36.5944, lon: 136.6256 },
  '福井県': { label: '福井県（福井市）', lat: 36.0653, lon: 136.2219 },
  '福井市': { label: '福井県 福井市', lat: 36.0653, lon: 136.2219 },
  '山梨県': { label: '山梨県（甲府市）', lat: 35.6639, lon: 138.5683 },
  '甲府市': { label: '山梨県 甲府市', lat: 35.6639, lon: 138.5683 },
  '長野県': { label: '長野県（長野市）', lat: 36.6514, lon: 138.1811 },
  '長野市': { label: '長野県 長野市', lat: 36.6514, lon: 138.1811 },
  '岐阜県': { label: '岐阜県（岐阜市）', lat: 35.3911, lon: 136.7222 },
  '岐阜市': { label: '岐阜県 岐阜市', lat: 35.3911, lon: 136.7222 },
  '静岡県': { label: '静岡県（静岡市）', lat: 34.9769, lon: 138.3831 },
  '静岡市': { label: '静岡県 静岡市', lat: 34.9769, lon: 138.3831 },
  '愛知県': { label: '愛知県（名古屋市）', lat: 35.1803, lon: 136.9067 },
  '名古屋市': { label: '愛知県 名古屋市', lat: 35.1803, lon: 136.9067 },
  '三重県': { label: '三重県（津市）', lat: 34.7303, lon: 136.5086 },
  '津市': { label: '三重県 津市', lat: 34.7303, lon: 136.5086 },
  '滋賀県': { label: '滋賀県（大津市）', lat: 35.0044, lon: 135.8683 },
  '大津市': { label: '滋賀県 大津市', lat: 35.0044, lon: 135.8683 },
  '京都府': { label: '京都府（京都市）', lat: 35.0214, lon: 135.7556 },
  '京都市': { label: '京都府 京都市', lat: 35.0214, lon: 135.7556 },
  '大阪府': { label: '大阪府（大阪市）', lat: 34.6864, lon: 135.5200 },
  '大阪市': { label: '大阪府 大阪市', lat: 34.6864, lon: 135.5200 },
  '兵庫県': { label: '兵庫県（神戸市）', lat: 34.6914, lon: 135.1831 },
  '神戸市': { label: '兵庫県 神戸市', lat: 34.6914, lon: 135.1831 },
  '奈良県': { label: '奈良県（奈良市）', lat: 34.6853, lon: 135.8328 },
  '奈良市': { label: '奈良県 奈良市', lat: 34.6853, lon: 135.8328 },
  '和歌山県': { label: '和歌山県（和歌山市）', lat: 34.2261, lon: 135.1675 },
  '和歌山市': { label: '和歌山県 和歌山市', lat: 34.2261, lon: 135.1675 },
  '鳥取県': { label: '鳥取県（鳥取市）', lat: 35.5036, lon: 134.2383 },
  '鳥取市': { label: '鳥取県 鳥取市', lat: 35.5036, lon: 134.2383 },
  '島根県': { label: '島根県（松江市）', lat: 35.4722, lon: 133.0506 },
  '松江市': { label: '島根県 松江市', lat: 35.4722, lon: 133.0506 },
  '岡山県': { label: '岡山県（岡山市）', lat: 34.6617, lon: 133.9350 },
  '岡山市': { label: '岡山県 岡山市', lat: 34.6617, lon: 133.9350 },
  '広島県': { label: '広島県（広島市）', lat: 34.3964, lon: 132.4594 },
  '広島市': { label: '広島県 広島市', lat: 34.3964, lon: 132.4594 },
  '山口県': { label: '山口県（山口市）', lat: 34.1858, lon: 131.4714 },
  '山口市': { label: '山口県 山口市', lat: 34.1858, lon: 131.4714 },
  '徳島県': { label: '徳島県（徳島市）', lat: 34.0658, lon: 134.5594 },
  '徳島市': { label: '徳島県 徳島市', lat: 34.0658, lon: 134.5594 },
  '香川県': { label: '香川県（高松市）', lat: 34.3403, lon: 134.0433 },
  '高松市': { label: '香川県 高松市', lat: 34.3403, lon: 134.0433 },
  '愛媛県': { label: '愛媛県（松山市）', lat: 33.8417, lon: 132.7661 },
  '松山市': { label: '愛媛県 松山市', lat: 33.8417, lon: 132.7661 },
  '高知県': { label: '高知県（高知市）', lat: 33.5597, lon: 133.5311 },
  '高知市': { label: '高知県 高知市', lat: 33.5597, lon: 133.5311 },
  '福岡県': { label: '福岡県（福岡市）', lat: 33.6064, lon: 130.4181 },
  '福岡市': { label: '福岡県 福岡市', lat: 33.6064, lon: 130.4181 },
  '佐賀県': { label: '佐賀県（佐賀市）', lat: 33.2494, lon: 130.2989 },
  '佐賀市': { label: '佐賀県 佐賀市', lat: 33.2494, lon: 130.2989 },
  '長崎県': { label: '長崎県（長崎市）', lat: 32.7447, lon: 129.8736 },
  '長崎市': { label: '長崎県 長崎市', lat: 32.7447, lon: 129.8736 },
  '熊本県': { label: '熊本県（熊本市）', lat: 32.7897, lon: 130.7417 },
  '熊本市': { label: '熊本県 熊本市', lat: 32.7897, lon: 130.7417 },
  '大分県': { label: '大分県（大分市）', lat: 33.2381, lon: 131.6125 },
  '大分市': { label: '大分県 大分市', lat: 33.2381, lon: 131.6125 },
  '宮崎県': { label: '宮崎県（宮崎市）', lat: 31.9111, lon: 131.4239 },
  '宮崎市': { label: '宮崎県 宮崎市', lat: 31.9111, lon: 131.4239 },
  '鹿児島県': { label: '鹿児島県（鹿児島市）', lat: 31.5603, lon: 130.5581 },
  '鹿児島市': { label: '鹿児島県 鹿児島市', lat: 31.5603, lon: 130.5581 },
  '沖縄県': { label: '沖縄県（那覇市）', lat: 26.2125, lon: 127.6811 },
  '那覇市': { label: '沖縄県 那覇市', lat: 26.2125, lon: 127.6811 }
};

// ここでわける（第1弾終了）
// ==========================================
// 2. てとくじデータ（全12パターン・確率配分パターンB）
// ==========================================

const TETOKUJI_LIST = [
  {
    weight: 0.3,
    text: '【隠れ超大吉】Oミノを回し続けたら溶けてIミノの形になってるかも\nあなたをミノで例えると？「溶けるOミノ」'
  },
  {
    weight: 2.3,
    text: '【隠れ大吉】途中でPCが取れるかも・・・！\nあなたをミノで例えると？「7ミノぜんぶ」'
  },
  {
    weight: 5.4,
    text: '【超特大吉】TSDとTSTがたくさん、大火力を出せるかも\nあなたをミノで例えると「Tミノ」'
  },
  {
    weight: 9.0,
    text: '【超大吉】Iミノがテンポ良くたくさん来て中火力を出せるかも？\nあなたをミノで例えると「Iミノ」'
  },
  {
    weight: 12.0,
    text: '【大吉】ちょうどいいところに2マスの平らな地形があるかも\nあなたをミノで例えると？「Oミノ」'
  },
  {
    weight: 14.0,
    text: '【中吉】Zミノが2~3連続（ホールド含む）でめちゃ高い4列ができるかも\nあなたをミノで例えると「Zミノ」'
  },
  {
    weight: 21.0,
    text: '【吉】ちょうど6combo以上ができる4列ができてるかも\nあなたをミノで例えると？「Sミノ」'
  },
  {
    weight: 11.0,
    text: '【小吉】あと1ピースで高さ4マスの穴ができたらIミノがちょうどくるかも\nあなたをミノで例えると？「Jミノ」'
  },
  {
    weight: 10.0,
    text: '【未吉】ホールドに来てほしいミノがたくさん来て火力を出せるかも\nあなたをミノで例えると？「Lミノ」'
  },
  {
    weight: 7.0,
    text: '【凶】SミノとZミノが連続で来てどこに置けばいいのかわからなくなっちゃう\nあなたをミノで例えると?「うねうね正反対なミノ」\n一言アドバイス:Tミノが埋まる地形を作っていれば綺麗にできるかも'
  },
  {
    weight: 5.0,
    text: '【大凶】ピンチな状態でミスってゲームオーバーになるかも・・・?\nあなたをミノで例えると?「急ぎすぎなテトリミノ」\n一言アドバイス:慎重にスピードを下げて掘ろう'
  },
  {
    weight: 3.0,
    text: '【極大凶】地形がぐちゃぐちゃになってゲームオーバーになるかも・・・\nあなたをミノで例えると?「想定していない場所へ進むIミノ」\n一言アドバイス:運も実力のうち'
  }
];

// ここでわける（第2弾終了）
// ==========================================
// 3. 絵文字プール全種類拡大（約1,800種）
// ==========================================

const EMOJI_POOL = (() => {
  const ranges = [
    [0x2600, 0x26FF],
    [0x2700, 0x27BF],
    [0x1F300, 0x1F5FF],
    [0x1F600, 0x1F64F],
    [0x1F680, 0x1F6FF],
    [0x1F7E0, 0x1F7EB],
    [0x1F900, 0x1F9FF],
    [0x1FA70, 0x1FAFF]
  ];
  const validEmojiRegex = /\p{Extended_Pictographic}/u;
  const list = [];

  for (const [start, end] of ranges) {
    for (let cp = start; cp <= end; cp++) {
      const ch = String.fromCodePoint(cp);
      if (validEmojiRegex.test(ch)) {
        list.push(ch);
      }
    }
  }
  const skinTones = Array.of('\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}');
  for (const st of skinTones) {
    list.push(st);
  }
  return list;
})();

// ここでわける（第3弾終了）
// ==========================================
// 4. 時刻・進行度レポート＆予約発言の時刻計算関数
// ==========================================

const buildProgressBar = (ratio) => {
  const filled = Math.min(10, Math.max(0, Math.round(ratio * 10)));
  return '■'.repeat(filled) + '□'.repeat(10 - filled);
};

const formatJstDateTime = (jstDate) => {
  const yyyy = jstDate.getUTCFullYear();
  const mm = String(jstDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(jstDate.getUTCDate()).padStart(2, '0');
  const hh = String(jstDate.getUTCHours()).padStart(2, '0');
  const mi = String(jstDate.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd} ${hh}:${mi}`;
};

const formatCityTime = (utcMs, offsetHours) => {
  const d = new Date(utcMs + offsetHours * 60 * 60 * 1000);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
};

const formatDurationHms = (ms) => {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
};

const buildTimeReport = (endTimeUtcMs) => {
  const nowUtcMs = Date.now();
  const jst = new Date(nowUtcMs + 9 * 60 * 60 * 1000);

  const year = jst.getUTCFullYear();
  const month = jst.getUTCMonth();
  const date = jst.getUTCDate();
  const dayNames = Array.of('日', '月', '火', '水', '木', '金', '土');
  const dayStr = dayNames.at(jst.getUTCDay());

  const hh = String(jst.getUTCHours()).padStart(2, '0');
  const mi = String(jst.getUTCMinutes()).padStart(2, '0');
  const ss = String(jst.getUTCSeconds()).padStart(2, '0');
  const nowLine = `🕘 現在は${year}/${String(month + 1).padStart(2, '0')}/${String(date).padStart(2, '0')}（${dayStr}） ${hh}:${mi}:${ss}`;

  const startOfDayUtc = Date.UTC(year, month, date, 0, 0, 0) - 9 * 60 * 60 * 1000;
  const endOfDayUtc = Date.UTC(year, month, date + 1, 0, 0, 0) - 9 * 60 * 60 * 1000;
  const dayRatio = Math.min(1, Math.max(0, (nowUtcMs - startOfDayUtc) / (endOfDayUtc - startOfDayUtc)));
  const dayPct = (dayRatio * 100).toFixed(2);
  const remDayStr = formatDurationHms(endOfDayUtc - nowUtcMs);

  const startOfMonthUtc = Date.UTC(year, month, 1, 0, 0, 0) - 9 * 60 * 60 * 1000;
  const endOfMonthUtc = Date.UTC(year, month + 1, 1, 0, 0, 0) - 9 * 60 * 60 * 1000;
  const monthRatio = Math.min(1, Math.max(0, (nowUtcMs - startOfMonthUtc) / (endOfMonthUtc - startOfMonthUtc)));
  const monthPct = (monthRatio * 100).toFixed(2);
  const remMonthDays = Math.max(0, Math.ceil((endOfMonthUtc - nowUtcMs) / (1000 * 60 * 60 * 24)) - 1);

  const startOfYearUtc = Date.UTC(year, 0, 1, 0, 0, 0) - 9 * 60 * 60 * 1000;
  const endOfYearUtc = Date.UTC(year + 1, 0, 1, 0, 0, 0) - 9 * 60 * 60 * 1000;
  const yearRatio = Math.min(1, Math.max(0, (nowUtcMs - startOfYearUtc) / (endOfYearUtc - startOfYearUtc)));
  const yearPct = (yearRatio * 100).toFixed(2);
  const remYearDays = Math.max(0, Math.ceil((endOfYearUtc - nowUtcMs) / (1000 * 60 * 60 * 24)) - 1);

  const remShiftStr = endTimeUtcMs ? formatDurationHms(endTimeUtcMs - nowUtcMs) : '00:00:00';

  const nyTime = formatCityTime(nowUtcMs, -5);
  const lonTime = formatCityTime(nowUtcMs, 0);
  const parTime = formatCityTime(nowUtcMs, 1);
  const selTime = formatCityTime(nowUtcMs, 9);

  return [
    nowLine,
    `⏳ 今日の残り時間：${remDayStr}`,
    `🗓️ 今月残りの日数はあと${remMonthDays}日`,
    `🎍 今年残りの日数はあと${remYearDays}日`,
    `🤖 次のBot交代まで：${remShiftStr}`,
    `🌞 今日 ${dayPct}% ${buildProgressBar(dayRatio)}`,
    `🗓️ 今月 ${monthPct}% ${buildProgressBar(monthRatio)}`,
    `🌏 今年 ${yearPct}% ${buildProgressBar(yearRatio)}`,
    `🌍 世界：🇺🇸NY ${nyTime} / 🇬🇧ロンドン ${lonTime} / 🇫🇷パリ ${parTime} / 🇰🇷ソウル ${selTime}`
  ].join('\n');
};

const parseScheduleJstMs = (dateStr, timeStr) => {
  const dm = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const tm = timeStr.match(/^(\d{1,2}):(\d{1,2})$/);
  if (!dm || !tm) return null;
  const y = Number(dm[1]);
  const m = Number(dm[2]) - 1;
  const d = Number(dm[3]);
  const h = Number(tm[1]);
  const min = Number(tm[2]);
  if (m < 0 || m > 11 || d < 1 || d > 31 || h < 0 || h > 23 || min < 0 || min > 59) return null;
  return Date.UTC(y, m, d, h, min, 0) - 9 * 60 * 60 * 1000;
};

const getNextShiftEndUtcMs = () => {
  const nowUtcMs = Date.now();
  const jstNow = new Date(nowUtcMs + 9 * 60 * 60 * 1000);
  const y = jstNow.getUTCFullYear();
  const m = jstNow.getUTCMonth();
  const d = jstNow.getUTCDate();
  const endHours = Array.of(0, 6, 12, 18);

  for (let dayOffset = 0; dayOffset <= 1; dayOffset++) {
    for (const eh of endHours) {
      const candidateUtc = Date.UTC(y, m, d + dayOffset, eh, 4, 0) - 9 * 60 * 60 * 1000;
      if (candidateUtc > nowUtcMs + 60 * 1000) {
        return candidateUtc;
      }
    }
  }
  return nowUtcMs + 6 * 60 * 60 * 1000;
};

// ここでわける（第4弾終了）
// ==========================================
// 5. 天気API処理 ＆ アカウントログイン処理
// ==========================================

const resolveLocationKey = (rawInput) => {
  if (!rawInput) return null;
  if (WEATHER_LOCATIONS[rawInput]) return rawInput;
  if (rawInput === '北海道') return '北海道';
  const suffixes = Array.of('都', '府', '県', '市', '区', '町');
  for (const s of suffixes) {
    if (WEATHER_LOCATIONS[rawInput + s]) return rawInput + s;
  }
  return null;
};

const weatherCodeToEmojiJa = (code) => {
  if (code === 0) return '☀️ 快晴';
  if (code === 1 || code === 2) return '🌤️ 晴れ時々曇り';
  if (code === 3) return '☁️ 曇り';
  if (code === 45 || code === 48) return '🌫️ 霧';
  if (code >= 51 && code <= 57) return '🌦️ 霧雨';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return '☔ 雨';
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return '❄️ 雪';
  if (code >= 95 && code <= 99) return '⛈️ 雷雨';
  return '❓ 不明';
};

const weatherCodeToShortEmoji = (code) => {
  if (code === 0) return '☀️';
  if (code === 1 || code === 2) return '🌤️';
  if (code === 3) return '☁️';
  if (code === 45 || code === 48) return '🌫️';
  if (code >= 51 && code <= 57) return '🌦️';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return '☔';
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return '❄️';
  if (code >= 95 && code <= 99) return '⛈️';
  return '❓';
};

const windDegToJa = (deg) => {
  if (deg === undefined || deg === null) return '';
  const dirs = Array.of('北⇑', '北東⇗', '東⇒', '南東⇘', '南⇓', '南西⇙', '西⇐', '北西⇖');
  return dirs.at(Math.round(deg / 45) % 8);
};

const fetchWeatherText = async (locKey) => {
  const loc = WEATHER_LOCATIONS[locKey];
  if (!loc) return null;

  try {
    const apiBase = 'https://' + 'api' + '.open-meteo' + '.com/v1/forecast';
    const url = apiBase
      + '?latitude=' + loc.lat
      + '&longitude=' + loc.lon
      + '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max'
      + '&timezone=Asia%2FTokyo&forecast_days=2';
    const res = await fetch(url);
    if (!res.ok) throw new Error('APIエラー');
    const data = await res.json();

    const c = data.current || {};
    const d = data.daily || {};
    const jst = getJstNow();
    const nowTimeStr = String(jst.getUTCMonth() + 1).padStart(2, '0') + '/' + String(jst.getUTCDate()).padStart(2, '0')
      + ' ' + String(jst.getUTCHours()).padStart(2, '0') + ':' + String(jst.getUTCMinutes()).padStart(2, '0');

    const curWeather = weatherCodeToEmojiJa(c.weather_code ?? -1);
    const curTemp = c.temperature_2m ?? '--';
    const appTemp = c.apparent_temperature ?? '--';
    const hum = c.relative_humidity_2m ?? '--';
    const windDir = windDegToJa(c.wind_direction_10m);
    const windSpd = c.wind_speed_10m !== undefined ? (c.wind_speed_10m / 3.6).toFixed(1) : '--';
    const press = c.pressure_msl ? Math.round(c.pressure_msl) : '--';

    const todayMax = d.temperature_2m_max ? d.temperature_2m_max.at(0) : '--';
    const todayMin = d.temperature_2m_min ? d.temperature_2m_min.at(0) : '--';
    const todayPop = d.precipitation_probability_max ? d.precipitation_probability_max.at(0) : '--';
    const todayRain = d.precipitation_sum ? d.precipitation_sum.at(0) : '--';
    const sunrise = d.sunrise && d.sunrise.at(0) ? d.sunrise.at(0).slice(-5) : '--:--';
    const sunset = d.sunset && d.sunset.at(0) ? d.sunset.at(0).slice(-5) : '--:--';
    const uvMax = d.uv_index_max ? d.uv_index_max.at(0) : '--';

    const tomWeather = weatherCodeToEmojiJa(d.weather_code ? d.weather_code.at(1) : -1);
    const tomMax = d.temperature_2m_max ? d.temperature_2m_max.at(1) : '--';
    const tomMin = d.temperature_2m_min ? d.temperature_2m_min.at(1) : '--';
    const tomPop = d.precipitation_probability_max ? d.precipitation_probability_max.at(1) : '--';

    return [
      '【📍' + loc.label + 'の天気 | ' + nowTimeStr + '現在】',
      '現在：' + curWeather + ' ' + curTemp + '℃（体感 ' + appTemp + '℃ / 💧 ' + hum + '%）',
      '風・圧：🍃 ' + windDir + ' ' + windSpd + 'm/s / 気圧 ' + press + 'hPa',
      '今日：最高 ' + todayMax + '℃ / 最低 ' + todayMin + '℃（☔ ' + todayPop + '% / 降水量 ' + todayRain + 'mm）',
      '日照：🌅 ' + sunrise + ' / 🌇 ' + sunset + ' / ☀️ UV ' + uvMax,
      '明日：' + tomWeather + '（最高 ' + tomMax + '℃ / 最低 ' + tomMin + '℃ / ☔ ' + tomPop + '%）',
      'Weather data by Open-Meteo.com'
    ].join('\n');
  } catch (e) {
    return '【📍' + loc.label + 'の天気】\n天気データの取得に失敗しました。少し時間をおいて再度お試しください。';
  }
};

const fetchTimelineWeatherText = async (locKey) => {
  const loc = WEATHER_LOCATIONS[locKey];
  if (!loc) return null;

  try {
    const apiBase = 'https://' + 'api' + '.open-meteo' + '.com/v1/forecast';
    const url = apiBase
      + '?latitude=' + loc.lat
      + '&longitude=' + loc.lon
      + '&current=temperature_2m,weather_code'
      + '&minutely_15=temperature_2m,weather_code,precipitation'
      + '&hourly=temperature_2m,weather_code,precipitation_probability'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
      + '&past_hours=3&forecast_hours=13&forecast_minutely_15=4&forecast_days=7&timezone=Asia%2FTokyo';
    const res = await fetch(url);
    if (!res.ok) throw new Error('APIエラー');
    const data = await res.json();

    const h = data.hourly || {};
    const m15 = data.minutely_15 || {};
    const d = data.daily || {};
    const c = data.current || {};

    // 1〜3時間前（hourlyの0,1,2番目）
    const pastItems = Array.of(0, 1, 2).map(idx => {
      const hr = 3 - idx;
      const ico = weatherCodeToShortEmoji(h.weather_code ? h.weather_code.at(idx) : -1);
      const tmp = h.temperature_2m ? h.temperature_2m.at(idx) : '--';
      return hr + 'h前:' + ico + tmp + '℃';
    });

    // 15分・30分・45分後（minutely_15の1,2,3番目）
    const minItems = Array.of(1, 2, 3).map(idx => {
      const mins = idx * 15;
      const ico = weatherCodeToShortEmoji(m15.weather_code ? m15.weather_code.at(idx) : -1);
      const tmp = m15.temperature_2m ? m15.temperature_2m.at(idx) : '--';
      const rain = m15.precipitation ? m15.precipitation.at(idx) : 0;
      return mins + '分後:' + ico + tmp + '℃(' + rain + 'mm)';
    });

    // 1〜12時間後（hourlyの4〜15番目）
    const futureH1 = [];
    const futureH2 = [];
    for (let step = 1; step <= 12; step++) {
      const idx = 3 + step;
      const ico = weatherCodeToShortEmoji(h.weather_code ? h.weather_code.at(idx) : -1);
      const tmp = h.temperature_2m ? h.temperature_2m.at(idx) : '--';
      const pop = h.precipitation_probability ? h.precipitation_probability.at(idx) : '--';
      const entry = step + 'h後:' + ico + tmp + '℃(' + pop + '%)';
      if (step <= 6) futureH1.push(entry);
      else futureH2.push(entry);
    }

    // 1〜7日間（dailyの0〜6番目）
    const dayItems = [];
    for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
      const dateLabel = d.time && d.time.at(dayIdx) ? d.time.at(dayIdx).slice(5).replace('-', '/') : (dayIdx + 1) + '日';
      const ico = weatherCodeToShortEmoji(d.weather_code ? d.weather_code.at(dayIdx) : -1);
      const maxT = d.temperature_2m_max ? d.temperature_2m_max.at(dayIdx) : '--';
      const minT = d.temperature_2m_min ? d.temperature_2m_min.at(dayIdx) : '--';
      const pop = d.precipitation_probability_max ? d.precipitation_probability_max.at(dayIdx) : '--';
      dayItems.push(dateLabel + ':' + ico + maxT + '/' + minT + '℃(' + pop + '%)');
    }

    const curIco = weatherCodeToEmojiJa(c.weather_code ?? -1);
    const curTmp = c.temperature_2m ?? '--';

    return [
      '【⏱️' + loc.label + ' 時系列天気】',
      '過去：' + pastItems.join(' / '),
      '現在：' + curIco + ' ' + curTmp + '℃',
      '直近：' + minItems.join(' / '),
      '1〜6h後：' + futureH1.join(' '),
      '7〜12h後：' + futureH2.join(' '),
      '週間(7日)：' + dayItems.join(' / '),
      'Weather data by Open-Meteo.com'
    ].join('\n');
  } catch (e) {
    return '【⏱️' + loc.label + ' 時系列天気】\n時系列データの取得に失敗しました。少し時間をおいて再度お試しください。';
  }

 Date.UTC(year, month - 1, day, hour - 9, minute, 0);
};

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-blink-features=AutomationControlled']
  });

  const context = await browser.newContext({
    locale: 'ja-JP',
    viewport: { width: 1280, height: 720 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });

  const page = await context.newPage();

  if (process.env.BOT_EMAIL && process.env.BOT_PASS) {
    console.log('HuyuBotアカウントでログインを試みます...');
    const loginUrl = 'https://' + 'www' + '.x-feeder' + '.info/account/login.php';
    await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(4000);

    const emailInput = page.locator('input[type="text"]:visible, input[type="email"]:visible').first();
    const accPassInput = page.locator('input[type="password"]:visible').first();
    if (await emailInput.isVisible() && await accPassInput.isVisible()) {
      await emailInput.fill(process.env.BOT_EMAIL);
      await accPassInput.fill(process.env.BOT_PASS);
      await page.waitForTimeout(500);
      const accForm = accPassInput.locator('xpath=ancestor::form');
      await accForm.locator('input[type="submit"], button').first().click();
      await page.waitForTimeout(5000);
console.log('ログイン処理完了！現在のURL:', page.url());
}
}
// ここでわける（第5弾終了）
// ==========================================
// 6. 部屋への入室・ステータス設定・送信準備・入室挨拶
// ==========================================

  const roomUrl = process.env.ROOM_URL;
  await page.goto(roomUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);

  const roomPassInput = page.locator('input[type="password"]:visible').first();
  if (await roomPassInput.isVisible()) {
    await roomPassInput.fill(process.env.ROOM_PASS || '');
    await page.waitForTimeout(500);
    const loginForm = roomPassInput.locator('xpath=ancestor::form');
    await loginForm.locator('input[type="submit"], button').first().click();
    await page.waitForTimeout(6000);
  }

  const nameInput = page.getByPlaceholder('名前を入力');
  if (await nameInput.isVisible()) {
    await nameInput.fill('Huyubot');
    await nameInput.press('Enter');
    await page.waitForTimeout(8000);
  }

  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const skipBtn = page.locator('.introjs-skipbutton, .introjs-donebutton').first();
  if (await skipBtn.isVisible()) {
    await skipBtn.click({ force: true });
    await page.waitForTimeout(500);
  }

  // 右側オンライン欄の「今なにしてる？」を huyubot/help | 2.1.0 に自動設定
  const statusInput = page.getByPlaceholder('今なにしてる？');
  if (await statusInput.isVisible().catch(() => false)) {
    await statusInput.fill('huyubot/help | 3.0.0');
    await page.waitForTimeout(300);
    const statusSetBtn = page.locator('button:has-text("設定"), input[value="設定"]').first();
    if (await statusSetBtn.isVisible().catch(() => false)) {
      await statusSetBtn.click({ force: true });
      await page.waitForTimeout(500);
    }
  }

  const multiInput = page.locator('#post_form_multi');
  if (!(await multiInput.isVisible())) {
    await page.locator('#input_type').click({ force: true });
    await page.waitForTimeout(500);
    console.log('複数行モード（#post_form_multi）に切り替えました！');
  }

  const sendChat = async (text) => {
    if (!(await multiInput.isVisible())) {
      await page.locator('#input_type').click({ force: true });
      await page.waitForTimeout(300);
    }

    await multiInput.click({ force: true });
    await multiInput.fill(text, { force: true });
    await multiInput.press('Space');
    await multiInput.press('Backspace');
    await page.waitForTimeout(300);
    await page.locator('#post_btn').click({ force: true });
  };

 // ここでわける（第6弾終了）
// ==========================================
// 7. メイン監視ループ ＆ 個チャ監視処理（v3.0.0 完全修正版）
// ==========================================

  // Feeder連投エラー回避用フッター（{5:YYYY/MM/DD｜HH:MM:SS}）を付与
  const appendAntiSpamFooter = (text) => {
    const jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
    const yyyy = jst.getUTCFullYear();
    const mm = String(jst.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(jst.getUTCDate()).padStart(2, '0');
    const hh = String(jst.getUTCHours()).padStart(2, '0');
    const mi = String(jst.getUTCMinutes()).padStart(2, '0');
    const ss = String(jst.getUTCSeconds()).padStart(2, '0');
    return `${text}\n{5:${yyyy}/${mm}/${dd}｜${hh}:${mi}:${ss}}`;
  };

  // 投稿文字列からコマンド行を抽出
  const extractCommandLine = (rawText) => {
    const lines = rawText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    for (const line of lines) {
      if (line.toLowerCase().startsWith('huyubot/')) {
        return line;
      }
    }
    return null;
  };

  // 投稿文字列から発言者名を抽出
  const extractSenderName = (rawText) => {
    const lines = rawText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length === 0) return '名無し';
    const first = lines.at(0);
    if (first.toLowerCase().startsWith('huyubot/')) return '名無し';
    return first;
  };

  // ==========================================
  // 8. コマンド実行処理（v3.0.0）
  // ==========================================
  const processCommand = async (cmdLine, rawFullText, senderName, authInfo, endTimeUtcMs) => {
    const cleanCmd = cmdLine.trim();
    const parts = cleanCmd.split('/');
    const mainCmd = (parts.at(1) || '').trim().toLowerCase();
    const isAuthorized = authInfo.authorized;

    if (mainCmd === 'help') {
      return [
        '【Huyubot v3.0.0 コマンド一覧】',
        '• huyubot/help : コマンド一覧',
        '• huyubot/test : 動作確認',
        '• huyubot/ver （/バージョン）: バージョン＆更新履歴',
        '• huyubot/about : Botについて',
        '• huyubot/time : 現在時刻・残り時間・世界時計・交代時間',
        '• huyubot/weather （/地域 または /地域/time）: 天気予報',
        '• huyubot/tetokuji : テトくじ',
        '• huyubot/emoji （/1~200）: 全種類絵文字ランダム生成',
        '• huyubot/say （/内容 または /日付/時刻/内容）: 代弁・予約発言',
        '• huyubot/trip （/add/文字/red|blue, /remove/文字, /list）: トリップ管理（管理者専用）',
        '• huyubot/bye : 退室（管理者専用）'
      ].join('\n');
    }

    if (mainCmd === 'test') {
      return '正常に稼働中です！ (Huyubot v3.0.0)';
    }

    if (mainCmd === 'about') {
      return [
        '【Huyubot について】',
        'Feederチャット向けの多機能アシスタントBotです。',
        '• バージョン: 3.0.0',
        '• 開発言語: Node.js + Playwright',
        '• 天気データ: Open-Meteo API',
        '• 運用時間: 00:05 / 06:05 / 12:05 / 18:05 リレー稼働',
        '• 詳細履歴は「huyubot/ver」で確認できます。'
      ].join('\n');
    }

    if (mainCmd === 'ver' || mainCmd === 'update') {
      const targetVer = (parts.at(2) || '').trim();
      if (!targetVer) {
        return [
          'Huyubot Version 3.0.0',
          '【アップデート履歴】',
          '• 3.0.0 (2026-11-30) ※最新',
          '• 2.1.0 (2026-11-29)',
          '• 2.0.0 (2026-11-28)',
          '• 1.0.0 (2026-11-28)',
          '詳細を見るには「huyubot/ver/バージョン」（例: huyubot/ver/3.0.0）と入力してください。'
        ].join('\n');
      }
      if (targetVer === '3.0.0') {
        return [
          '【アップデート詳細: v3.0.0 (2026-11-30)】',
          '• 見た目色・太字判別つきのトリップ管理コマンド「huyubot/trip」を追加',
          '• 絵文字プールをUnicode全種類（約1,800種）に拡大＆最大200個まで対応',
          '• huyubot/time に世界時計（NY・ロンドン・パリ・ソウル）を追加',
          '• huyubot/update を huyubot/ver に統合',
          '• huyubot/say を全ユーザーに開放＆入れ子防止ガードを追加',
          '• 連続コマンド対応＆連投エラー回避フッターを実装'
        ].join('\n');
      }
      if (targetVer === '2.1.0') {
        return [
          '【アップデート詳細: v2.1.0 (2026-11-29)】',
          '• 時系列天気予報「huyubot/weather/地域/time」を追加',
          '• 天気絵文字アイコン化＆都道府県省略入力に対応',
          '• huyubot/time に絵文字・残り時間・残り日数・交代カウントダウンを追加',
          '• オンライン欄「今なにしてる？」に自動ステータス表示を追加'
        ].join('\n');
      }
      if (targetVer === '2.0.0') {
        return [
          '【アップデート詳細: v2.0.0 (2026-11-28)】',
          '• 全国47都道府県＋北海道主要都市の天気予報（huyubot/weather）を追加',
          '• 時刻・進行度ゲージ（huyubot/time）を追加',
          '• 絵文字ランダム生成（huyubot/emoji）を大幅拡張',
          '• 個人トリップ認証・定時予約発言・個チャ返信・1日4回自動交代を導入'
        ].join('\n');
      }
      if (targetVer === '1.0.0') {
        return [
          '【アップデート詳細: v1.0.0 (2026-11-28)】',
          '• Huyubot 初回リリース（help / test / ver / about / tetokuji）'
        ].join('\n');
      }
      return `指定されたバージョン（${targetVer}）の履歴は見つかりませんでした。\n「huyubot/ver」で一覧を確認できます。`;
    }

    if (mainCmd === 'time') {
      return buildTimeReport(endTimeUtcMs);
    }

    if (mainCmd === 'tetokuji') {
      const result = drawTetokuji();
      const displayUser = senderName || '名無し';
      return `【${displayUser} さんのテトくじ結果】\n${result}`;
    }

    if (mainCmd === 'emoji') {
      const countStr = (parts.at(2) || '').trim();
      let count = 1;
      if (countStr !== '') {
        const parsed = Number(countStr);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 200) {
          return '個数は 1〜200 の整数で指定してください。（例: huyubot/emoji/200）';
        }
        count = parsed;
      }
      const picked = [];
      for (let i = 0; i < count; i++) {
        const idx = Math.floor(Math.random() * EMOJI_POOL.length);
        picked.push(EMOJI_POOL.at(idx));
      }
      return picked.join('');
    }

    if (mainCmd === 'weather') {
      const rawLoc = (parts.at(2) || '').trim();
      const subMode = (parts.at(3) || '').trim().toLowerCase();
      if (!rawLoc) {
        return [
          '地域を指定してください。',
          '例: huyubot/weather/東京 または huyubot/weather/北海道/札幌市',
          '時系列予報: huyubot/weather/東京/time'
        ].join('\n');
      }
      const resolvedKey = resolveLocationKey(rawLoc);
      if (!resolvedKey) {
        return `指定された地域「${rawLoc}」が見つかりませんでした。\n都道府県名（例: 東京、大阪府、北海道/札幌市）を指定してください。`;
      }
      if (subMode === 'time') {
        return await fetchTimelineWeatherText(resolvedKey);
      }
      return await fetchWeatherText(resolvedKey);
    }

    if (mainCmd === 'trip') {
      if (!isAuthorized) {
        return 'このコマンドは登録済みトリップ（管理者）専用です。';
      }
      const action = (parts.at(2) || '').trim().toLowerCase();
      if (action === 'list') {
        if (registeredTrips.size === 0) return '登録されているトリップはありません。';
        const lines = Array.from(registeredTrips.entries()).map(([t, c]) => {
          const badge = c === 'blue' ? '🔵 blue（太字・水色）' : '🔴 red（細字・赤）';
          return `• ${t} ：${badge}`;
        });
        return ['【登録済みトリップ一覧】', ...lines].join('\n');
      }
      if (action === 'add') {
        const targetTrip = (parts.at(3) || '').trim();
        const colorType = (parts.at(4) || '').trim().toLowerCase();
        if (!targetTrip || (colorType !== 'red' && colorType !== 'blue')) {
          return '使い方: huyubot/trip/add/トリップ文字列/red または blue';
        }
        registeredTrips.set(targetTrip, colorType);
        return `トリップ「${targetTrip}」を【${colorType}】として登録しました！`;
      }
      if (action === 'remove') {
        const targetTrip = (parts.at(3) || '').trim();
        if (!targetTrip) {
          return '使い方: huyubot/trip/remove/トリップ文字列';
        }
        if (targetTrip === initialAdminTrip) {
          return '初期管理者トリップは削除できません。';
        }
        if (registeredTrips.delete(targetTrip)) {
          return `トリップ「${targetTrip}」を登録解除しました。`;
        }
        return `トリップ「${targetTrip}」は登録されていません。`;
      }
      return '使い方: huyubot/trip/add/トリップ/red(またはblue) | remove/トリップ | list';
    }

    if (mainCmd === 'say') {
      if (parts.length >= 5) {
        const datePart = (parts.at(2) || '').trim();
        const timePart = (parts.at(3) || '').trim();
        const targetUtcMs = parseScheduleJstMs(datePart, timePart);
        if (targetUtcMs !== null) {
          const sayMsg = parts.slice(4).join('/');
          if (!sayMsg) return '発言する内容を入力してください。';
          if (sayMsg.trim().toLowerCase().startsWith('huyubot/')) {
            return 'コマンドの入れ子実行は禁止されています。';
          }
          if (targetUtcMs <= Date.now()) {
            return '過去の時刻は指定できません。未来の日本時間を指定してください。';
          }
          scheduledTasks.push({
            targetUtcMs,
            text: sayMsg,
            executed: false
          });
          const jstStr = formatJstDateTime(new Date(targetUtcMs + 9 * 60 * 60 * 1000));
          return `予約を受け付けました！\n予定時刻（JST）: ${jstStr}\n内容: ${sayMsg}`;
        }
      }

      const immediateMsg = parts.slice(2).join('/');
      if (!immediateMsg) return '発言する内容を入力してください。（例: huyubot/say/こんにちは）';
      if (immediateMsg.trim().toLowerCase().startsWith('huyubot/')) {
        return 'コマンドの入れ子実行は禁止されています。';
      }
      return immediateMsg;
    }

    if (mainCmd === 'bye') {
      if (!isAuthorized) {
        return 'このコマンドは登録済みトリップ（管理者）専用です。';
      }
      return '__CMD_BYE__';
    }

    return '不明なコマンドです。「huyubot/help」で一覧を確認してください。';
  };

  // ▲▲▲ ここまで【第 8 弾】 ▲▲▲
  // ==========================================
  // 9. トリップ見た目判別処理（v3.0.0）
  // ==========================================

  // 動的トリップ管理リスト（初期値は環境変数 ADMIN_TRIP を blue として登録）
  const registeredTrips = new Map();
  const initialAdminTrip = (process.env.ADMIN_TRIP || '').trim();
  if (initialAdminTrip) {
    registeredTrips.set(initialAdminTrip, 'blue');
  }

  // 画面上のトリップ要素の見た目（RGBカラー＆太字）から red / blue を判定
  // ライトモード: blue=#2471a3 / red=#c03a2c
  // ダークモード: blue=#93c5fd / red=#f09e9f
  const verifyTripAppearance = async (tripStr, expectedType) => {
    if (!tripStr) return false;
    return await page.evaluate(({ tStr, expType }) => {
      const candidates = Array.from(document.querySelectorAll('span, a, font, b, strong, div, td'));
      const matched = candidates.filter(el => {
        const txt = (el.textContent || '').trim();
        return txt === tStr && el.children.length === 0;
      });
      if (matched.length === 0) return false;

      const targetEl = matched.at(-1);
      const style = window.getComputedStyle(targetEl);
      const weight = style.fontWeight;
      const isBold = weight === 'bold' || Number(weight) >= 600;

      const rgbMatch = style.color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!rgbMatch) return false;
      const r = Number(rgbMatch.at(1));
      const g = Number(rgbMatch.at(2));
      const b = Number(rgbMatch.at(3));

      if (expType === 'blue') {
        return isBold && (b - r >= 60);
      }
      if (expType === 'red') {
        return !isBold && (r - b >= 60);
      }
      return false;
    }, { tStr: tripStr, expType: expectedType }).catch(() => false);
  };

  // 投稿ブロックから有効な管理者・登録トリップ権限を判定
  const checkAuthorizedTrip = async (contextText) => {
    if (!contextText) return { authorized: false, matchedTrip: null, type: null };
    for (const [tripStr, type] of registeredTrips.entries()) {
      if (contextText.includes(tripStr)) {
        const visualOk = await verifyTripAppearance(tripStr, type);
        if (visualOk) {
          return { authorized: true, matchedTrip: tripStr, type };
        }
      }
    }
    return { authorized: false, matchedTrip: null, type: null };
  };

  // ▲▲▲ ここまで【第 9 弾】 ▲▲▲

  // 個チャ（受信トレイ）チェック＆個チャ内直接返信関数（「無視」ボタンは絶対に押さない）
  let pmCheckCounter = 0;
  const processedPmKeys = new Set();
  let isFirstPmCheck = true;

  const checkPrivateMessages = async (endTime) => {
    pmCheckCounter++;
    const noticeBar = page.locator('text=メッセージが届きました').first();
    const hasNotice = await noticeBar.isVisible().catch(() => false);

    if (!isFirstPmCheck && !hasNotice && pmCheckCounter % 5 !== 0) return;

    if (hasNotice) {
      await noticeBar.click({ force: true }).catch(() => {});
    } else {
      const inboxBtn = page.locator('button:has-text("受信トレイ"), a:has-text("受信トレイ"), input[value="受信トレイ"]').first();
      if (!(await inboxBtn.isVisible().catch(() => false))) return;
      await inboxBtn.click({ force: true }).catch(() => {});
    }
    await page.waitForTimeout(2000);

    try {
      const replyBtns = page.locator('button:has-text("返信"), a:has-text("返信"), input[value="返信"]');
      const count = await replyBtns.count();

      for (let i = 0; i < count; i++) {
        const btn = replyBtns.nth(i);
        if (!(await btn.isVisible().catch(() => false))) continue;

        const row = btn.locator('xpath=ancestor::tr | ancestor::div[contains(@class,"item") or contains(@class,"row") or .//button[contains(text(),"無視")]]').first();
        const rowText = (await row.innerText().catch(() => '')) || '';
        const pmKey = rowText.replace(/\s+/g, ' ').trim();
        if (!pmKey) continue;

        if (isFirstPmCheck) {
          processedPmKeys.add(pmKey);
          continue;
        }

        if (processedPmKeys.has(pmKey)) continue;
        processedPmKeys.add(pmKey);

        const cmdLine = extractCommandLine(rowText);
        if (!cmdLine) continue;

        const sender = extractSenderName(rowText);
        const authInfo = await checkAuthorizedTrip(rowText);
        console.log('新しい個チャコマンド検知:', cmdLine, '| 発言者:', sender);

        const replyText = await processCommand(cmdLine, rowText, sender, authInfo, endTime);
        if (replyText && replyText !== '__CMD_BYE__') {
          await btn.click({ force: true });
          await page.waitForTimeout(1500);

          const pmInput = page.locator('textarea:visible, input[type="text"]:visible').last();
          if (await pmInput.isVisible().catch(() => false)) {
            const cmdName = (cmdLine.trim().split('/').at(1) || '').trim().toLowerCase();
            const staticCmds = Array.of('help', 'test', 'ver', 'update', 'about', 'trip');
            const finalPmMsg = staticCmds.includes(cmdName) ? appendAntiSpamFooter(replyText) : replyText;
            await pmInput.fill(finalPmMsg);
            await page.waitForTimeout(300);
            const sendPmBtn = page.locator('button:has-text("送信"), input[value="送信"]').last();
            await sendPmBtn.click({ force: true });
            await page.waitForTimeout(1500);
            console.log('個チャの中に返信を送信しました！');
          }
          break;
        }
      }

      if (isFirstPmCheck) {
        isFirstPmCheck = false;
        console.log('受信トレイの過去個チャを既読登録しました（件数:', processedPmKeys.size, '）');
      }
    } catch (e) {
      console.log('個チャ処理中にスキップ:', e.message);
    }

    for (let c = 0; c < 2; c++) {
      const closeBtn = page.locator('button:has-text("閉じる"), input[value="閉じる"]').last();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click({ force: true });
        await page.waitForTimeout(600);
      }
    }
  };

  // メインチャット監視ループ（投稿番号＋コマンド固有キーで2重反応を完全防止！）
  const processedCmdEvents = new Set();
  const scheduledTasks = [];
  let isFirstScan = true;

  const endTime = getNextShiftEndUtcMs();
  const endJstStr = formatJstDateTime(new Date(endTime + 9 * 60 * 60 * 1000));
  console.log('次回の定時交代退室予定時刻（JST）:', endJstStr);

  // 開幕挨拶はフッターなしでスッキリ送信！
  await sendChat('こんにちは、私はfeeder huyubotです、コマンド一覧を見たい場合は「huyubot/help」と打ってください。\nHi! im feeder huyubot. To view the list of commands, please type "huyubot/help".');
  await page.waitForTimeout(1500);

  while (Date.now() < endTime) {
    try {
      const nowMs = Date.now();
      for (const task of scheduledTasks) {
        if (!task.executed && nowMs >= task.targetUtcMs) {
          task.executed = true;
          console.log('予約発言を実行します:', task.text);
          await sendChat(task.text);
          await page.waitForTimeout(1500);
        }
      }

      await checkPrivateMessages(endTime);

      const bodyText = await page.locator('body').innerText().catch(() => '');
      const lines = bodyText.split('\n').map(l => l.trim()).filter(l => l.length > 0);

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.toLowerCase().startsWith('huyubot/')) continue;

        if (line.includes('huyubot/help |')) continue;
        if (line.startsWith('• huyubot/')) continue;
        if (line.includes('コマンド一覧を見たい場合は')) continue;
        if (line.includes('詳細を見るには「huyubot/ver')) continue;

        const contextLines = lines.slice(Math.max(0, i - 2), Math.min(lines.length, i + 5));
        const contextBlock = contextLines.join('\n');

        // 投稿の固有番号（例: 70364）または時刻（例: 22:53:25）をセットにして一意のキーにする
        const afterLines = lines.slice(i + 1, Math.min(lines.length, i + 5));
        const postIdLine = afterLines.find(l => /^\d{4,8}$/.test(l)) || afterLines.find(l => /\d{1,2}:\d{2}:\d{2}/.test(l)) || '';
        const eventKey = `${postIdLine}::${line}`;

        if (isFirstScan) {
          processedCmdEvents.add(eventKey);
          continue;
        }

        if (processedCmdEvents.has(eventKey)) continue;
        processedCmdEvents.add(eventKey);

        const senderName = (i > 0 && !lines[i - 1].toLowerCase().startsWith('huyubot/')) ? lines[i - 1] : '名無し';
        const authInfo = await checkAuthorizedTrip(contextBlock);
        console.log('コマンド検知:', line, '| 発言者:', senderName, '| 権限:', authInfo.authorized);

        const reply = await processCommand(line, contextBlock, senderName, authInfo, endTime);
        if (reply === '__CMD_BYE__') {
          await sendChat('I am removing the bot, this may take a moment. Goodbye.');
          await page.waitForTimeout(2000);
          console.log('管理者コマンドにより終了します。');
          await browser.close();
          process.exit(0);
        } else if (reply) {
          const cmdName = (line.trim().split('/').at(1) || '').trim().toLowerCase();
          const staticCmds = Array.of('help', 'test', 'ver', 'update', 'about', 'trip');
          const finalMsg = staticCmds.includes(cmdName) ? appendAntiSpamFooter(reply) : reply;
          await sendChat(finalMsg);
          await page.waitForTimeout(1000);
        }
      }

      if (isFirstScan) {
        isFirstScan = false;
        console.log('初期画面のコマンド履歴を既読登録しました（件数:', processedCmdEvents.size, '）');
      }

      if (processedCmdEvents.size > 1000) {
        const arr = Array.from(processedCmdEvents);
        processedCmdEvents.clear();
        for (const item of arr.slice(-500)) {
          processedCmdEvents.add(item);
        }
      }
    } catch (e) {
      console.log('監視ループ中の一時エラー（続行します）:', e.message);
    }

    await page.waitForTimeout(2000);
  }

  console.log('定時交代時刻になりました。交代挨拶を送信して退室します...');
  await sendChat('定期交代時間になったため一度退室します。またすぐ戻ります！');
  await page.waitForTimeout(2000);

  await browser.close();
  console.log('正常に終了しました。');
})();
  
