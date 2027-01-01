const { chromium } = require('playwright-extra');
const stealth = require('puppeteer-extra-plugin-stealth')();
chromium.use(stealth);
// ==========================================
// 0. Huyubot 6.1.0-sp 自律モード・ヘルパー設定
// ==========================================
const BOT_VERSION = '6.1.0-sp';
let autonomousMode = (process.env.BOT_MODE || 'quiet').toLowerCase() === 'active' ? 'active' : 'quiet';
let lastHumanSpeechMs = Date.now();
let lastSpokeByHumanFlag = false;
let greetedMorningDateStr = '';
let announcedHolidayDateStr = '';

const sanitizeOutputText = (text) => {
  return String(text || '')
    .replace(/https?:\/\/[^\s]+/gi, '[URL]')
    .replace(/huyubot\/[^\s]*/gi, '[CMD]');
};

const buildActivityProfile = (jstHour) => {
  let label = '夜型';
  if (jstHour >= 0 && jstHour <= 4) label = '深夜型';
  else if (jstHour >= 5 && jstHour <= 10) label = '朝型';
  else if (jstHour >= 11 && jstHour <= 15) label = '昼型';
  else if (jstHour >= 16 && jstHour <= 19) label = '夕方型';
  return `${jstHour}時型、${label}`;
};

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

// ==========================================
// 2. てとくじデータ（全12パターン）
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

const drawTetokuji = () => {
  const totalWeight = TETOKUJI_LIST.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of TETOKUJI_LIST) {
    r -= item.weight;
    if (r <= 0) return item.text;
  }
  return TETOKUJI_LIST.at(-1).text;
};

// ==========================================
// 3. 絵文字プール全種類拡大（豆腐ゼロ・約1,500種）
// ==========================================

const EMOJI_POOL = (() => {
  const ranges = [
    [0x2600, 0x26FF],
    [0x2700, 0x27BF],
    [0x1F300, 0x1F5FF],
    [0x1F600, 0x1F64F],
    [0x1F680, 0x1F6FF],
    [0x1F910, 0x1F96B],
    [0x1F980, 0x1F9E6]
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
  return list;
})();

// ==========================================
// 4. 時刻・進行度レポート＆予約発言の時刻計算関数
// ==========================================

const getJstNow = () => new Date(Date.now() + 9 * 60 * 60 * 1000);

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
  const ss = String(jstDate.getUTCSeconds()).padStart(2, '0');
  return yyyy + '/' + mm + '/' + dd + ' ' + hh + ':' + mi + ':' + ss;
};

const formatCityTime = (utcMs, offsetHours) => {
  const d = new Date(utcMs + offsetHours * 60 * 60 * 1000);
const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
const dd = String(d.getUTCDate()).padStart(2, '0');
const hh = String(d.getUTCHours()).padStart(2, '0');
const mi = String(d.getUTCMinutes()).padStart(2, '0');
return mm + '/' + dd + ' ' + hh + ':' + mi;
};
const formatDurationHms = (ms) => {
const totalSec = Math.max(0, Math.floor(ms / 1000));
const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
const s = String(totalSec % 60).padStart(2, '0');
return h + ':' + m + ':' + s;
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
const nowLine = '🕘 現在は' + year + '/' + String(month + 1).padStart(2, '0') + '/' + String(date).padStart(2, '0') + '（' + dayStr + '） ' + hh + ':' + mi + ':' + ss;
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
'⏳ 今日の残り時間：' + remDayStr,
'🗓️ 今月残りの日数はあと' + remMonthDays + '日',
'🎍 今年残りの日数はあと' + remYearDays + '日',
'🤖 次のBot交代まで：' + remShiftStr,
'🌞 今日 ' + dayPct + '% ' + buildProgressBar(dayRatio),
'🗓️ 今月 ' + monthPct + '% ' + buildProgressBar(monthRatio),
'🌏 今年 ' + yearPct + '% ' + buildProgressBar(yearRatio),
'🌍 世界：🇺🇸NY ' + nyTime + ' / 🇬🇧ロンドン ' + lonTime + ' / 🇫🇷パリ ' + parTime + ' / 🇰🇷ソウル ' + selTime
].join('\n');
};
// ハイフン（2026-12-15）にしっかり反応する修正版
const parseScheduleJstMs = (dateStr, timeStr) => {
  const dm = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const tm = timeStr.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!dm || !tm) return null;
  const y = Number(dm.at(1));
  const m = Number(dm.at(2)) - 1;
  const d = Number(dm.at(3));
  const h = Number(tm.at(1));
  const min = Number(tm.at(2));
  const sec = tm.at(3) === undefined ? 0 : Number(tm.at(3));
  if (m < 0 || m > 11 || d < 1 || d > 31 || h < 0 || h > 23 || min < 0 || min > 59 || sec < 0 || sec > 59) return null;
  const utcMs = Date.UTC(y, m, d, h, min, sec) - 9 * 60 * 60 * 1000;
  const normalizedJst = new Date(utcMs + 9 * 60 * 60 * 1000);
  if (
    normalizedJst.getUTCFullYear() !== y ||
    normalizedJst.getUTCMonth() !== m ||
    normalizedJst.getUTCDate() !== d ||
    normalizedJst.getUTCHours() !== h ||
    normalizedJst.getUTCMinutes() !== min ||
    normalizedJst.getUTCSeconds() !== sec
  ) return null;
  return utcMs;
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
// ==========================================
// 4.5 Upstash Redis 予約データ永続化 ＆ Cloudflare AI チャット処理
// ==========================================
const UPSTASH_URL = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
const UPSTASH_TOKEN = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
const ROOM_ID = (process.env.ROOM_URL || '').replace(/\/+$/, '').split('/').pop() || 'default';
const SCHEDULE_REDIS_KEY = 'huyubot:scheduled_tasks:' + ROOM_ID;
const loadScheduledTasksFromUpstash = async () => {
if (!UPSTASH_URL || !UPSTASH_TOKEN) {
console.log('Upstash環境変数が未設定のため、メモリのみで予約を管理します。');
return [];
}
try {
const res = await fetch(UPSTASH_URL + '/get/' + encodeURIComponent(SCHEDULE_REDIS_KEY), {
headers: { Authorization: 'Bearer ' + UPSTASH_TOKEN }
});
if (!res.ok) throw new Error('HTTP ' + res.status);
const data = await res.json();
if (!data.result) return [];
const parsed = JSON.parse(data.result);
if (!Array.isArray(parsed)) return [];
const active = parsed.filter(t => t && !t.executed && typeof t.targetUtcMs === 'number' && typeof t.text === 'string').map(t => ({
  ...t,
  timerScheduled: false,
  cancelled: false
}));
console.log('Upstashから予約データを復元しました（件数:', active.length, '）');
return active;
} catch (e) {
console.log('Upstashからの予約読み込みに失敗（空リストで開始します）:', e.message);
return [];
}
};
const saveScheduledTasksToUpstash = async (tasks) => {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return false;
  try {
    const activeTasks = tasks.filter(t => !t.executed);
    const res = await fetch(UPSTASH_URL + '/set/' + encodeURIComponent(SCHEDULE_REDIS_KEY) + '/' + encodeURIComponent(JSON.stringify(activeTasks)), {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + UPSTASH_TOKEN,
        'Content-Type': 'application/json'
      }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    console.log('Upstashへ予約データを保存しました（残り件数:', activeTasks.length, '）');
    return true;
  } catch (e) {
    console.log('Upstashへの予約保存に失敗:', e.message);
    return false;
  }
};
const CF_ACCOUNT_ID = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const CF_API_TOKEN = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
const CF_KV_API_TOKEN = (process.env.CLOUDFLARE_KV_API_TOKEN || '').trim();
const CF_KV_NAMESPACE_ID = (process.env.CLOUDFLARE_KV_NAMESPACE_ID || '').trim();

const AI_HISTORY_KV_KEY = 'room_chat_history_' + ROOM_ID;
const AI_USERS_KV_KEY = 'room_known_users_' + ROOM_ID;
const AUTH_RULES_KV_KEY = 'huyubot_auth_rules_' + ROOM_ID;
const LAST_QUAKE_ID_KV_KEY = 'last_notified_quake_id_' + ROOM_ID;
const MAX_AI_HISTORY_MESSAGES = 15; // 会話記録は最大15件まで
const TTL_24_HOURS_SEC = 24 * 60 * 60; // 会話記録：24時間限定（86400秒）
const TTL_30_DAYS_SEC = 30 * 24 * 60 * 60; // 名前記憶・地震ID：30日間（2592000秒）

// KV汎用読み書きヘルパー
const kvGetValue = async (key) => {
  if (!CF_ACCOUNT_ID || !CF_KV_API_TOKEN || !CF_KV_NAMESPACE_ID) return null;
  const url = 'https://' + 'api' + '.cloudflare' + '.com/client/v4/accounts/' + CF_ACCOUNT_ID + '/storage/kv/namespaces/' + CF_KV_NAMESPACE_ID + '/values/' + encodeURIComponent(key);
  try {
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + CF_KV_API_TOKEN } });
    if (res.status === 404 || !res.ok) return null;
    return await res.text();
  } catch (e) {
    console.log('Cloudflare KV 読み込み失敗 (' + key + '):', e.message);
    return null;
  }
};

const kvPutValue = async (key, valueStr, ttlSec) => {
  if (!CF_ACCOUNT_ID || !CF_KV_API_TOKEN || !CF_KV_NAMESPACE_ID) return false;
  const ttlQuery = ttlSec ? ('?expiration_ttl=' + ttlSec) : '';
  const url = 'https://' + 'api' + '.cloudflare' + '.com/client/v4/accounts/' + CF_ACCOUNT_ID + '/storage/kv/namespaces/' + CF_KV_NAMESPACE_ID + '/values/' + encodeURIComponent(key) + ttlQuery;
  try {
    const res = await fetch(url, {
      method: 'PUT',
      headers: { Authorization: 'Bearer ' + CF_KV_API_TOKEN, 'Content-Type': 'text/plain' },
      body: valueStr
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return true;
  } catch (e) {
    console.log('Cloudflare KV 保存失敗 (' + key + '):', e.message);
    return false;
  }
};

const recordUserActivityInKv = async (senderName) => {
  const safeUser = (senderName || '').trim();
  if (!safeUser || safeUser === '名無し' || safeUser === 'Huyubot') return;
  const rawUserMap = await kvGetValue(AI_USERS_KV_KEY);
  let userMap = {};
  try { const u = JSON.parse(rawUserMap || '{}'); if (u && typeof u === 'object') userMap = u; } catch (_) {}
  const nowMs = Date.now();
  const activeUsers = {};
  for (const [k, v] of Object.entries(userMap)) {
    if (v && typeof v.lastSeenMs === 'number' && (nowMs - v.lastSeenMs) <= TTL_30_DAYS_SEC * 1000) {
      activeUsers[k] = v;
    }
  }
  const jstHour = getJstNow().getUTCHours();
  const prev = activeUsers[safeUser] || { count: 0 };
  activeUsers[safeUser] = {
    count: (prev.count || 0) + 1,
    lastSeenMs: nowMs,
    profile: buildActivityProfile(jstHour)
  };
  await kvPutValue(AI_USERS_KV_KEY, JSON.stringify(activeUsers), TTL_30_DAYS_SEC);
};

const initialAdminTrip = (process.env.ADMIN_TRIP || '').trim().replace(/^[◆#]\s*/, '').trim();
const checkAuthorizedTrip = (tripInfo) => Boolean(
  initialAdminTrip &&
  tripInfo &&
  typeof tripInfo.trip === 'string' &&
  tripInfo.trip === initialAdminTrip
);
const loadAuthRules = async () => {
  if (!CF_ACCOUNT_ID || !CF_KV_API_TOKEN || !CF_KV_NAMESPACE_ID) return [];
  const url = 'https://' + 'api' + '.cloudflare' + '.com/client/v4/accounts/' + CF_ACCOUNT_ID + '/storage/kv/namespaces/' + CF_KV_NAMESPACE_ID + '/values/' + encodeURIComponent(AUTH_RULES_KV_KEY);
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + CF_KV_API_TOKEN } });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error('認可ルールの取得に失敗しました（HTTP ' + res.status + '）。');
  const rawRules = await res.text();
  try {
    const parsed = JSON.parse(rawRules);
    if (!Array.isArray(parsed)) throw new Error('認可ルールの形式が配列ではありません。');
    return parsed.filter(rule =>
        rule &&
        typeof rule.trip === 'string' &&
        ['red', 'blue', 'none'].includes(rule.color) &&
        ['on', 'off'].includes(rule.mode) &&
        typeof rule.command === 'string');
  } catch (e) {
    console.log('認可ルールのJSON解析に失敗しました:', e.message);
    throw new Error('認可ルールを読み込めませんでした。');
  }
};
const saveAuthRules = async (rules) => {
  const saved = await kvPutValue(AUTH_RULES_KV_KEY, JSON.stringify(rules));
  if (!saved) throw new Error('Cloudflare KVへの認可ルール保存に失敗しました。');
};
const isCommandAllowedByRules = async (tripInfo, mainCmd) => {
  const rules = await loadAuthRules();
  const trip = tripInfo && tripInfo.trip ? tripInfo.trip : 'none';
  const color = tripInfo && ['red', 'blue'].includes(tripInfo.color) ? tripInfo.color : 'none';
  const matchingRules = rules.filter(rule =>
    (rule.trip === 'none' || rule.trip === trip) &&
    (rule.color === 'none' || rule.color === color) &&
    (rule.command === 'all' || rule.command === mainCmd));
  return !matchingRules.some(rule => rule.mode === 'off') ||
    matchingRules.some(rule => rule.mode === 'on');
};

const callCfModelOnce = async (modelId, messages, maxTokens, timeoutMs = 45000) => {
  const endpoint = 'https://' + 'api' + '.cloudflare' + '.com/client/v4/accounts/' + CF_ACCOUNT_ID + '/ai/run/' + modelId;
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { Authorization: 'Bearer ' + CF_API_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, max_tokens: maxTokens })
    });
    clearTimeout(tid);
    if (!res.ok) throw new Error('HTTP_' + res.status);
    const json = await res.json();
    const out = (json.result && json.result.response) || json.result?.choices?.[0]?.message?.content || '';
    const cleaned = String(out).replace(/<thought>[\s\S]*?<\/thought>/gi, '').trim();
    if (!cleaned) throw new Error('EMPTY_REPLY');
    return cleaned;
  } catch (err) {
    clearTimeout(tid);
    throw err;
  }
};

const askCloudflareAI = async (userPrompt, senderName = '名無し', isPro = false, options = {}) => {
  if (!CF_ACCOUNT_ID || !CF_API_TOKEN) return 'AIのAPIキーが未設定です。';
  const safeUser = (senderName || '名無し').trim();
  const jstHour = getJstNow().getUTCHours();
  const [rawHist, rawUserMap] = await Promise.all([kvGetValue(AI_HISTORY_KV_KEY), kvGetValue(AI_USERS_KV_KEY)]);

  let hist = [];
  try { const p = JSON.parse(rawHist || '[]'); if (Array.isArray(p)) hist = p; } catch (_) {}
  let userMap = {};
  try { const u = JSON.parse(rawUserMap || '{}'); if (u && typeof u === 'object') userMap = u; } catch (_) {}

  const nowMs = Date.now();
  const activeUsers = {};
  for (const [k, v] of Object.entries(userMap)) {
    if (v && typeof v.lastSeenMs === 'number' && (nowMs - v.lastSeenMs) <= TTL_30_DAYS_SEC * 1000) {
      activeUsers[k] = v;
    }
  }

  if (options.isNewsMode) {
    const newsSys = [
      'あなたは報道番組のニュースキャスターです。与えられたチャットログを元に、重大ニュース風の報道原稿のみを作成してください。',
      '【厳守】全体で必ず500文字以上700文字以内の日本語で書くこと。',
      '【厳守】前置き・感想・メタコメント（「いかがでしたか」「面白かったです」等）は一切書かず、報道原稿の本文のみを出力すること。'
    ].join('\n');
    const newsMsgs = [{ role: 'system', content: newsSys }, { role: 'user', content: userPrompt }];
    try {
      let script = await callCfModelOnce('@cf/google/gemma-4-26b-a4b-it', newsMsgs, 2200, 50000);
      if (script.length > 700) script = script.slice(0, 697) + '…';
      return sanitizeOutputText(script);
    } catch (_) {
      try {
        let fallbackScript = await callCfModelOnce('@cf/meta/llama-3.1-8b-instruct-fp8-fast', newsMsgs, 1200, 30000);
        if (fallbackScript.length > 700) fallbackScript = fallbackScript.slice(0, 697) + '…';
        return sanitizeOutputText(fallbackScript);
      } catch (__) {
        return 'ニュース原稿の生成中に一時エラーが発生しました。少しおいて再度お試しください。';
      }
    }
  }

  const memberNotes = Object.entries(activeUsers)
    .sort((a, b) => (b[1].count || 1) - (a[1].count || 1))
    .slice(0, 25)
    .map(([k, v]) => k + '(' + (v.count || 1) + '回/' + (v.profile || '夜型') + ')');

  const sysPrompt = [
    'あなたはx-feederのチャットBot「Huyubot」です（制作者：huyu_）。',
    '少し生意気なユーモアや軽妙なツッコミを交えて楽しく返事をしてください。',
    '【重要】返答の先頭に「[発言者名]:」や「[Huyubot]:」などの名前ラベルは絶対に付けず、Huyubotのセリフ本文だけを出力してください。',
    memberNotes.length > 0 ? ('【記憶メンバー】' + memberNotes.join('、')) : '',
    '返答は850文字以内で簡潔にまとめてください。'
  ].filter(Boolean).join('\n');

  const userLine = '[' + safeUser + ']: ' + userPrompt;
  const payload = [{ role: 'system', content: sysPrompt }, ...hist, { role: 'user', content: userLine }];

  let replyText = '';
  let didFallback = false;
  try {
    const primaryModel = isPro ? '@cf/google/gemma-4-26b-a4b-it' : '@cf/meta/llama-3.1-8b-instruct-fp8-fast';
    replyText = await callCfModelOnce(primaryModel, payload, isPro ? 2800 : 650, 55000);
  } catch (_) {
    if (isPro) {
      try {
        replyText = await callCfModelOnce('@cf/meta/llama-3.1-8b-instruct-fp8-fast', payload, 650, 30000);
        didFallback = true;
      } catch (__) {
        return 'AIの応答取得に失敗しました。少し時間をおいて再度お試しください。';
      }
    } else {
      return 'AIの応答取得に失敗しました。少し時間をおいて再度お試しください。';
    }
  }

  replyText = sanitizeOutputText(replyText.replace(/^\[[^\]]+\]\s*[:：]\s*/g, ''));
  if (replyText.length > 820) replyText = replyText.slice(0, 817) + '...';
  if (didFallback) {
    replyText += '\n{10:gemma 4がタイムアウトまたはエラーになったので、自動でllamaモデルに切り替わっています。}';
  }

  const nextHist = [...hist, { role: 'user', content: userLine }, { role: 'assistant', content: replyText }].slice(-MAX_AI_HISTORY_MESSAGES);
  if (safeUser !== '名無し') {
    const prev = activeUsers[safeUser] || { count: 0 };
    activeUsers[safeUser] = {
      count: (prev.count || 0) + 1,
      lastSeenMs: nowMs,
      profile: buildActivityProfile(jstHour)
    };
  }
  await Promise.all([
    kvPutValue(AI_HISTORY_KV_KEY, JSON.stringify(nextHist), TTL_24_HOURS_SEC),
    kvPutValue(AI_USERS_KV_KEY, JSON.stringify(activeUsers), TTL_30_DAYS_SEC)
  ]);
  return replyText;
};

// ==========================================
// 4.8 地震情報取得・カード画像生成・WebSocket・詳細リスト処理
// ==========================================
const fs = require('fs');
const os = require('os');
const path = require('path');

const LAST_EEW_ID_KV_KEY = 'last_notified_eew_id_' + ROOM_ID;
const LAST_MAJOR_QUAKE_KV_KEY = 'last_major_quake_info_' + ROOM_ID;
const QUAKE_DETAIL_KV_PREFIX = 'quake_detail_' + ROOM_ID + '_';

// HTMLタグ安全生成ヘルパー（画面表示崩れ防止）
const LT = String.fromCharCode(60);
const GT = String.fromCharCode(62);
const hTag = (name, attrs, inner = '') => {
  const attrStr = attrs ? (' ' + attrs) : '';
  return LT + name + attrStr + GT + inner + LT + '/' + name + GT;
};
const hVoid = (name, attrs) => {
  const attrStr = attrs ? (' ' + attrs) : '';
  return LT + name + attrStr + '/' + GT;
};

// 47都道府県代表座標
const PREF_COORDS = {
  '北海道': { lat: 43.0642, lon: 141.3469 }, '青森県': { lat: 40.8244, lon: 140.7400 },
  '岩手県': { lat: 39.7036, lon: 141.1525 }, '宮城県': { lat: 38.2689, lon: 140.8719 },
  '秋田県': { lat: 39.7186, lon: 140.1025 }, '山形県': { lat: 38.2406, lon: 140.3633 },
  '福島県': { lat: 37.7500, lon: 140.4678 }, '茨城県': { lat: 36.3414, lon: 140.4467 },
  '栃木県': { lat: 36.5658, lon: 139.8836 }, '群馬県': { lat: 36.3911, lon: 139.0608 },
  '埼玉県': { lat: 35.8569, lon: 139.6489 }, '千葉県': { lat: 35.6047, lon: 140.1233 },
  '東京都': { lat: 35.6895, lon: 139.6917 }, '神奈川県': { lat: 35.4478, lon: 139.6425 },
  '新潟県': { lat: 37.9022, lon: 139.0236 }, '富山県': { lat: 36.6953, lon: 137.2114 },
  '石川県': { lat: 36.5944, lon: 136.6256 }, '福井県': { lat: 36.0653, lon: 136.2219 },
  '山梨県': { lat: 35.6639, lon: 138.5683 }, '長野県': { lat: 36.6514, lon: 138.1811 },
  '岐阜県': { lat: 35.3911, lon: 136.7222 }, '静岡県': { lat: 34.9769, lon: 138.3831 },
  '愛知県': { lat: 35.1803, lon: 136.9067 }, '三重県': { lat: 34.7303, lon: 136.5086 },
  '滋賀県': { lat: 35.0044, lon: 135.8683 }, '京都府': { lat: 35.0214, lon: 135.7556 },
  '大阪府': { lat: 34.6864, lon: 135.5200 }, '兵庫県': { lat: 34.6914, lon: 135.1831 },
  '奈良県': { lat: 34.6853, lon: 135.8328 }, '和歌山県': { lat: 34.2261, lon: 135.1675 },
  '鳥取県': { lat: 35.5036, lon: 134.2383 }, '島根県': { lat: 35.4722, lon: 133.0506 },
  '岡山県': { lat: 34.6617, lon: 133.9350 }, '広島県': { lat: 34.3964, lon: 132.4594 },
  '山口県': { lat: 34.1858, lon: 131.4714 }, '徳島県': { lat: 34.0658, lon: 134.5594 },
  '香川県': { lat: 34.3403, lon: 134.0433 }, '愛媛県': { lat: 33.8417, lon: 132.7661 },
  '高知県': { lat: 33.5597, lon: 133.5311 }, '福岡県': { lat: 33.6064, lon: 130.4181 },
  '佐賀県': { lat: 33.2494, lon: 130.2989 }, '長崎県': { lat: 32.7447, lon: 129.8736 },
  '熊本県': { lat: 32.7897, lon: 130.7417 }, '大分県': { lat: 33.2381, lon: 131.6125 },
  '宮崎県': { lat: 31.9111, lon: 131.4239 }, '鹿児島県': { lat: 31.5603, lon: 130.5581 },
  '沖縄県': { lat: 26.2125, lon: 127.6811 }
};

const EXTRA_CITY_COORDS = {
  '根室市': { lat: 43.3301, lon: 145.5828 }, '別海町': { lat: 43.3944, lon: 145.1211 },
  '浜中町': { lat: 43.0956, lon: 145.1114 }, '標津町': { lat: 43.6589, lon: 145.1306 },
  '釧路市': { lat: 42.9849, lon: 144.3814 }, '厚岸町': { lat: 43.0539, lon: 144.8478 },
  '弟子屈町': { lat: 43.4856, lon: 144.4631 }, '帯広市': { lat: 42.9239, lon: 143.1961 },
  '網走市': { lat: 44.0206, lon: 144.2733 }, '斜里町': { lat: 43.9103, lon: 144.6611 },
  '北見市': { lat: 43.8031, lon: 143.8908 }, '旭川市': { lat: 43.7706, lon: 142.3650 },
  '函館市': { lat: 41.7687, lon: 140.7288 }, '室蘭市': { lat: 42.3152, lon: 140.9738 },
  '苫小牧市': { lat: 42.6344, lon: 141.6056 }, '浦河町': { lat: 42.1686, lon: 142.7681 },
  '八戸市': { lat: 40.5122, lon: 141.4883 }, 'むつ市': { lat: 41.2925, lon: 141.2169 },
  '宮古市': { lat: 39.6414, lon: 141.9572 }, '釜石市': { lat: 39.2758, lon: 141.8856 },
  '大船渡市': { lat: 39.0819, lon: 141.7086 }, '石巻市': { lat: 38.4344, lon: 141.3028 },
  '気仙沼市': { lat: 38.9081, lon: 141.5700 }, 'いわき市': { lat: 37.0506, lon: 140.8878 },
  '相馬市': { lat: 37.7967, lon: 140.9194 }, '南相馬市': { lat: 37.6422, lon: 140.9572 },
  '日立市': { lat: 36.5992, lon: 140.6514 }, '銚子市': { lat: 35.7347, lon: 140.8267 },
  '勝浦市': { lat: 35.1525, lon: 140.3208 }, '館山市': { lat: 34.9964, lon: 139.8697 },
  '小田原市': { lat: 35.2647, lon: 139.1522 }, '熱海市': { lat: 35.0964, lon: 139.0717 },
  '下田市': { lat: 34.6797, lon: 138.9453 }, '浜松市': { lat: 34.7108, lon: 137.7261 },
  '豊橋市': { lat: 34.7692, lon: 137.3914 }, '尾鷲市': { lat: 34.0708, lon: 136.1911 },
  '新宮市': { lat: 33.7336, lon: 135.9819 }, '田辺市': { lat: 33.7333, lon: 135.3769 },
  '輪島市': { lat: 37.3906, lon: 136.8992 }, '珠洲市': { lat: 37.4367, lon: 137.2606 },
  '七尾市': { lat: 37.0431, lon: 136.9675 }, '高岡市': { lat: 36.7542, lon: 137.0258 },
  '魚津市': { lat: 36.8275, lon: 137.4092 }, '氷見市': { lat: 36.8558, lon: 136.9881 },
  '上越市': { lat: 37.1478, lon: 138.2361 }, '長岡市': { lat: 37.4464, lon: 138.8514 },
  '佐渡市': { lat: 38.0186, lon: 138.3683 }, '姫路市': { lat: 34.8153, lon: 134.6853 },
  '豊岡市': { lat: 35.5444, lon: 134.8200 }, '出雲市': { lat: 35.3669, lon: 132.7547 },
  '浜田市': { lat: 34.8994, lon: 132.0797 }, '倉敷市': { lat: 34.5850, lon: 133.7719 },
  '福山市': { lat: 34.4858, lon: 133.3622 }, '呉市': { lat: 34.2489, lon: 132.5656 },
  '下関市': { lat: 33.9578, lon: 130.9414 }, '今治市': { lat: 34.0661, lon: 132.9978 },
  '宇和島市': { lat: 33.2233, lon: 132.5606 }, '室戸市': { lat: 33.2900, lon: 134.1519 },
  '四万十市': { lat: 32.9914, lon: 132.9333 }, '北九州市': { lat: 33.8833, lon: 130.8750 },
  '久留米市': { lat: 33.3192, lon: 130.5083 }, '佐世保市': { lat: 33.1797, lon: 129.7153 },
  '八代市': { lat: 32.5078, lon: 130.6019 }, '阿蘇市': { lat: 32.9508, lon: 131.1225 },
  '延岡市': { lat: 32.5822, lon: 131.6647 }, '日南市': { lat: 31.6014, lon: 131.3786 },
  '霧島市': { lat: 31.7408, lon: 130.7633 }, '鹿屋市': { lat: 31.3783, lon: 130.8522 },
  '奄美市': { lat: 28.3772, lon: 129.4939 }, '宮古島市': { lat: 24.8056, lon: 125.2811 },
  '石垣市': { lat: 24.3447, lon: 124.1572 }
};

// 指定9色震度カラー
const getShindoVisual = (scale) => {
  if (scale === 10) return { label: '震度1', short: '1', bg: '#b3faff', fg: '#111827', z: 10 };
  if (scale === 20) return { label: '震度2', short: '2', bg: '#81c7ff', fg: '#111827', z: 20 };
  if (scale === 30) return { label: '震度3', short: '3', bg: '#1eed9e', fg: '#111827', z: 30 };
  if (scale === 40) return { label: '震度4', short: '4', bg: '#d3f93d', fg: '#111827', z: 40 };
  if (scale === 45) return { label: '震度5弱', short: '5-', bg: '#ffb856', fg: '#111827', z: 45 };
  if (scale === 50) return { label: '震度5強', short: '5+', bg: '#ff3500', fg: '#ffffff', z: 50 };
  if (scale === 55) return { label: '震度6弱', short: '6-', bg: '#e70000', fg: '#ffffff', z: 55 };
  if (scale === 60) return { label: '震度6強', short: '6+', bg: '#b9006c', fg: '#ffffff', z: 60 };
  if (scale === 70) return { label: '震度7', short: '7', bg: '#ff00ea', fg: '#ffffff', z: 70 };
  return { label: '震度不明', short: '?', bg: '#64748b', fg: '#ffffff', z: 5 };
};

// 指定5色津波バッジ
const getTsunamiVisual = (code) => {
  if (code === 'MajorWarning') return { text: '大津波警報', bg: '#9500ff', fg: '#ffffff', stroke: '#ff0000' };
  if (code === 'Warning') return { text: '津波警報', bg: '#ff2323', fg: '#ffffff', stroke: '#ffe600' };
  if (code === 'Watch') return { text: '津波注意報', bg: '#fff152', fg: '#ffffff', stroke: '#000000' };
  if (code === 'NonEffective') return { text: '若干の海面変動', bg: '#1fb8ff', fg: '#ffffff', stroke: '#000000' };
  if (code === 'Checking') return { text: '津波調査中', bg: '#517291', fg: '#ffffff', stroke: '' };
  return { text: '心配なし', bg: '#517291', fg: '#ffffff', stroke: '' };
};

const hexToRgba = (hex, alpha) => {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 100;
  const g = parseInt(clean.slice(2, 4), 16) || 100;
  const b = parseInt(clean.slice(4, 6), 16) || 120;
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
};

const quakeScaleToJa = (scale) => {
  if (scale === 10) return '震度1';
  if (scale === 20) return '震度2';
  if (scale === 30) return '震度3';
  if (scale === 40) return '震度4';
  if (scale === 45) return '%%%震度5弱%%%';
  if (scale === 50) return '%%%震度5強%%%';
  if (scale === 55) return "''%%%震度6弱%%%''";
  if (scale === 60) return "''%%%震度6強%%%''";
  if (scale === 70) return "''%%%震度7%%%''";
  return '不明';
};

const scaleNumFromShort = (s) => {
  const v = String(s || '').trim().toLowerCase();
  if (v === '1') return 10;
  if (v === '2') return 20;
  if (v === '3') return 30;
  if (v === '4') return 40;
  if (v === '5-' || v === '5弱') return 45;
  if (v === '5+' || v === '5強') return 50;
  if (v === '6-' || v === '6弱') return 55;
  if (v === '6+' || v === '6強') return 60;
  if (v === '7') return 70;
  return 30;
};

const resolvePointCoord = (pref, addr) => {
  const cleanAddr = String(addr || '').trim();
  const cityMatch = cleanAddr.match(/^(.+?[市区町村])/);
  const cityName = cityMatch ? cityMatch[1] : cleanAddr;
  if (EXTRA_CITY_COORDS[cityName]) return EXTRA_CITY_COORDS[cityName];
  if (WEATHER_LOCATIONS[cityName]) return { lat: WEATHER_LOCATIONS[cityName].lat, lon: WEATHER_LOCATIONS[cityName].lon };
  if (PREF_COORDS[pref]) {
    let hash = 0;
    for (let i = 0; i < cleanAddr.length; i++) hash = ((hash << 5) - hash) + cleanAddr.charCodeAt(i);
    const dLat = ((Math.abs(hash) % 100) / 100 - 0.5) * 0.65;
    const dLon = ((Math.abs(hash >> 7) % 100) / 100 - 0.5) * 0.65;
    return { lat: PREF_COORDS[pref].lat + dLat, lon: PREF_COORDS[pref].lon + dLon };
  }
  return null;
};

const calcDistanceKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => deg * Math.PI / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const latLonToSvgBase = (lat, lon) => {
  const lonScale = Math.cos((36 * Math.PI) / 180);
  const baseLon = 136.0;
  const x = (((lon - baseLon) * lonScale + (baseLon - 122.0)) / (150.0 - 122.0)) * 600;
  const y = ((46.5 - lat) / (46.5 - 23.5)) * 700;
  return { x, y };
};

// 精密な日本列島47都道府県 GeoJSON キャッシュ＆SVGパス変換
let cachedJapanSvgPaths = null;
const loadPrecisionJapanPaths = async () => {
  if (cachedJapanSvgPaths) return cachedJapanSvgPaths;
  // 軽量・精密な47都道府県GeoJSON（DataOfJapan / Japan-GeoJSON 公開データ）
  const geoUrl = 'https://' + 'raw' + '.githubusercontent' + '.com/dataofjapan/land/master/japan.geojson';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(geoUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Huyubot/6.1.0-sp' }
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const geo = await res.json();
    const features = Array.isArray(geo.features) ? geo.features : [];
    const pathList = [];

    const ringToSvgD = (ring) => {
      if (!Array.isArray(ring) || ring.length === 0) return '';
      const cmds = [];
      for (let i = 0; i < ring.length; i++) {
        const pt = ring[i];
        if (!Array.isArray(pt) || pt.length < 2) continue;
        const lon = Number(pt[0]);
        const lat = Number(pt[1]);
        const p = latLonToSvgBase(lat, lon);
        cmds.push((i === 0 ? 'M ' : 'L ') + p.x.toFixed(2) + ' ' + p.y.toFixed(2));
      }
      if (cmds.length > 0) cmds.push('Z');
      return cmds.join(' ');
    };

    for (const feat of features) {
      const geom = feat && feat.geometry;
      if (!geom || !Array.isArray(geom.coordinates)) continue;
      if (geom.type === 'Polygon') {
        const dStr = geom.coordinates.map(ringToSvgD).filter(Boolean).join(' ');
        if (dStr) pathList.push(hVoid('path', 'd="' + dStr + '"'));
      } else if (geom.type === 'MultiPolygon') {
        for (const poly of geom.coordinates) {
          const dStr = poly.map(ringToSvgD).filter(Boolean).join(' ');
          if (dStr) pathList.push(hVoid('path', 'd="' + dStr + '"'));
        }
      }
    }

    if (pathList.length > 0) {
      cachedJapanSvgPaths = pathList.join('');
      console.log('精密な日本列島GeoJSON地図をロードしました（ポリゴン数:', pathList.length, '）');
      return cachedJapanSvgPaths;
    }
  } catch (e) {
    clearTimeout(timer);
    console.log('精密GeoJSONの取得に失敗したため内蔵バックアップ地図を使用します:', e.message);
  }
  return null;
};

const computeZoomViewBox = (epiLat, epiLon, pins) => {
  const validCoords = [];
  if (typeof epiLat === 'number' && typeof epiLon === 'number' && epiLat > 0 && epiLon > 0) {
validCoords.push(latLonToSvgBase(epiLat, epiLon));
}
for (const p of pins) validCoords.push(latLonToSvgBase(p.lat, p.lon));
if (validCoords.length === 0) return '0 0 600 700';
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
for (const pt of validCoords) {
if (pt.x < minX) minX = pt.x;
if (pt.x > maxX) maxX = pt.x;
if (pt.y < minY) minY = pt.y;
if (pt.y > maxY) maxY = pt.y;
}
const cx = (minX + maxX) / 2;
const cy = (minY + maxY) / 2;
let vbW = Math.max(150, (maxX - minX) * 1.45);
let vbH = Math.max(175, (maxY - minY) * 1.45);
if (vbW / vbH > 600 / 700) vbH = vbW * (700 / 600);
else vbW = vbH * (600 / 700);
vbW = Math.min(600, Math.max(160, vbW));
vbH = Math.min(700, Math.max(186, vbH));
const vbX = Math.max(0, Math.min(600 - vbW, cx - vbW / 2));
const vbY = Math.max(0, Math.min(700 - vbH, cy - vbH / 2));
return vbX.toFixed(1) + ' ' + vbY.toFixed(1) + ' ' + vbW.toFixed(1) + ' ' + vbH.toFixed(1);
};
// カードHTML生成（山カッコ直書きゼロ・絶対に壊れない実装）
const buildQuakeCardHtml = (card, japanPathsOverride = null) => {
const shindoVis = getShindoVisual(card.maxScale);
const tsunamiVis = getTsunamiVisual(card.tsunamiCode);
const strokeCss = tsunamiVis.stroke
? ('text-shadow:-2px -2px 0 ' + tsunamiVis.stroke + ',2px -2px 0 ' + tsunamiVis.stroke + ',-2px 2px 0 ' + tsunamiVis.stroke + ',2px 2px 0 ' + tsunamiVis.stroke + ',0 -2px 0 ' + tsunamiVis.stroke + ',0 2px 0 ' + tsunamiVis.stroke + ',-2px 0 0 ' + tsunamiVis.stroke + ',2px 0 0 ' + tsunamiVis.stroke + ';')
: '';
const gradTop = hexToRgba(shindoVis.bg, 0.42);
const gradMid = hexToRgba(shindoVis.bg, 0.22);
const leftGradTop = hexToRgba(shindoVis.bg, 0.28);
const slantTop = hexToRgba(shindoVis.bg, 0.92);
const slantBot = hexToRgba(shindoVis.bg, 0.78);
const viewBoxStr = computeZoomViewBox(card.lat, card.lon, card.mapPins);
const [vbX, vbY, vbW, vbH] = viewBoxStr.split(' ').map(Number);
const toPercentPos = (lat, lon) => {
const base = latLonToSvgBase(lat, lon);
return {
leftPct: ((base.x - vbX) / vbW) * 100,
topPct: ((base.y - vbY) / vbH) * 100
};
};
const sortedPins = [...card.mapPins].sort((a, b) => a.scale - b.scale);
const pinsHtml = sortedPins.map(p => {
const pv = getShindoVisual(p.scale);
const pos = toPercentPos(p.lat, p.lon);
if (pos.leftPct < -5 || pos.leftPct > 105 || pos.topPct < -5 || pos.topPct > 105) return '';
const st = 'left:' + pos.leftPct.toFixed(1) + '%;top:' + pos.topPct.toFixed(1) + '%;background:' + pv.bg + ';color:' + pv.fg + ';z-index:' + pv.z + ';';
return hTag('div', 'class="obs-pin" style="' + st + '"', pv.short);
}).join('');
let epiMarkerHtml = '';
if (typeof card.lat === 'number' && typeof card.lon === 'number' && card.lat > 0 && card.lon > 0) {
const ePos = toPercentPos(card.lat, card.lon);
if (ePos.leftPct >= -8 && ePos.leftPct <= 108 && ePos.topPct >= -8 && ePos.topPct <= 108) {
const est = 'left:' + ePos.leftPct.toFixed(1) + '%;top:' + ePos.topPct.toFixed(1) + '%;';
epiMarkerHtml = hTag('div', 'class="epicenter-x" style="' + est + '"', '✕');
}
}
const cssText = [
'* { box-sizing: border-box; margin: 0; padding: 0; }',
'body { width: 1100px; height: 700px; overflow: hidden; background: #1d222a; font-family: "Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif; color: #ffffff; }',
'.container { position: relative; display: flex; width: 1100px; height: 700px; background: linear-gradient(155deg, ' + gradTop + ' 0%, ' + gradMid + ' 28%, #282f39 62%, #1d222a 100%); }',
'.left-panel { position: relative; width: 500px; height: 700px; background: linear-gradient(170deg, ' + leftGradTop + ' 0%, rgba(75,93,120,0.55) 45%, rgba(52,66,86,0.85) 100%); padding: 26px 26px 16px 54px; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; }',
'.slant-bar { position: absolute; top: 0; left: 0; width: 44px; height: 100%; background: linear-gradient(180deg, ' + slantTop + ' 0%, ' + slantBot + ' 100%); clip-path: polygon(0 0, 12% 0, 100% 100%, 0 100%); }',
'.shindo-badge { width: 100%; height: 142px; background: ' + shindoVis.bg + '; color: ' + shindoVis.fg + '; display: flex; align-items: center; justify-content: center; font-size: 80px; font-weight: 900; letter-spacing: 2px; border-radius: 4px; box-shadow: 0 6px 18px rgba(0,0,0,0.35); margin-bottom: 12px; }',
'.tsunami-row { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }',
'.tsunami-label { font-size: 30px; font-weight: 900; color: #ffffff; white-space: nowrap; }',
'.tsunami-badge { padding: 4px 16px; font-size: 28px; font-weight: 900; border-radius: 3px; white-space: nowrap; background: ' + tsunamiVis.bg + '; color: ' + tsunamiVis.fg + '; ' + strokeCss + ' }',
'.mw-text { font-size: 44px; font-weight: 800; line-height: 1.15; }',
'.depth-text { font-size: 48px; font-weight: 800; line-height: 1.2; margin-bottom: 6px; }',
'.epi-text { font-size: 23px; font-weight: 700; margin-bottom: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
'.time-text { font-size: 21px; font-weight: 700; margin-bottom: 5px; }',
'.coord-text { font-size: 19px; font-weight: 700; color: #e2e8f0; margin-bottom: 10px; }',
'.mid-grid { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 8px; }',
'.scale-box { font-size: 15px; line-height: 1.35; font-weight: 700; white-space: nowrap; }',
'.guide-box { flex: 1; display: flex; flex-direction: column; justify-content: space-between; }',
'.aftershock-line { font-size: 17px; font-weight: 800; color: #ffffff; margin-bottom: 4px; }',
'.cmd-guide { font-size: 13px; line-height: 1.35; color: #ffffff; }',
'.cmd-code { color: #ffffff; font-weight: 800; font-family: Consolas, monospace; }',
'.relation-box { font-size: 13px; line-height: 1.4; color: #e2e8f0; margin-bottom: 6px; }',
'.footer-box { font-size: 13px; line-height: 1.35; color: #cbd5e1; }',
'.right-panel { position: relative; width: 600px; height: 700px; background: rgba(16,20,28,0.72); overflow: hidden; }',
'.japan-map-svg { position: absolute; inset: 0; width: 100%; height: 100%; }',
'.obs-pin { position: absolute; transform: translate(-50%, -50%); width: 24px; height: 24px; border-radius: 50%; border: 2px solid #ffffff; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 900; line-height: 1; box-shadow: 0 2px 5px rgba(0,0,0,0.7); }',
'.epicenter-x { position: absolute; transform: translate(-50%, -50%); width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; font-size: 32px; font-weight: 900; line-height: 1; color: #ff1e1e; text-shadow: -2px -2px 0 #fff, 2px -2px 0 #fff, -2px 2px 0 #fff, 2px 2px 0 #fff; z-index: 999; }',
'.bot-credit { position: absolute; left: 16px; bottom: 14px; font-size: 18px; font-weight: 700; color: rgba(255,255,255,0.85); z-index: 1000; }'
].join('\n');
const gridLines = [
hVoid('line', 'x1="0" y1="140" x2="600" y2="140"'),
hVoid('line', 'x1="0" y1="280" x2="600" y2="280"'),
hVoid('line', 'x1="0" y1="420" x2="600" y2="420"'),
hVoid('line', 'x1="0" y1="560" x2="600" y2="560"'),
hVoid('line', 'x1="150" y1="0" x2="150" y2="700"'),
hVoid('line', 'x1="300" y1="0" x2="300" y2="700"'),
hVoid('line', 'x1="450" y1="0" x2="450" y2="700"')
].join('');
const japanPaths = [
hVoid('path', 'd="M 415 55 L 442 62 L 458 95 L 495 108 L 515 102 L 505 128 L 518 142 L 485 152 L 455 178 L 435 162 L 415 165 L 395 182 L 382 172 L 392 148 L 408 138 L 412 102 Z"'),
hVoid('path', 'd="M 385 198 L 408 205 L 415 245 L 405 295 L 388 345 L 372 385 L 352 405 L 332 400 L 315 415 L 285 418 L 265 432 L 235 425 L 205 435 L 165 445 L 135 458 L 128 442 L 158 422 L 195 408 L 238 395 L 272 382 L 298 358 L 315 368 L 325 348 L 348 335 L 365 295 L 372 248 L 375 215 Z"'),
hVoid('path', 'd="M 178 455 L 218 448 L 225 468 L 198 482 L 172 475 Z"'),
hVoid('path', 'd="M 118 468 L 152 465 L 158 505 L 138 542 L 118 535 L 112 502 Z"'),
hVoid('path', 'd="M 48 618 L 68 602 L 74 612 L 54 628 Z"')
].join('');
const finalJapanPaths = japanPathsOverride || japanPaths;
const dynamicStroke = Math.max(0.25, (vbW / 600) * 1.1).toFixed(2);

const svgHtml = hTag(
  'svg',
  'class="japan-map-svg" viewBox="' + viewBoxStr + '" xmlns="http://w3.org"',
  hTag('g', 'stroke="#263042" stroke-width="' + dynamicStroke + '"', gridLines) +
  hTag('g', 'fill="#2e3748" stroke="#64748b" stroke-width="' + dynamicStroke + '" stroke-linejoin="round"', finalJapanPaths)
);
const leftTopHtml = hTag('div', '',
hTag('div', 'class="shindo-badge"', shindoVis.label) +
hTag('div', 'class="tsunami-row"',
hTag('span', 'class="tsunami-label"', '津波情報') +
hTag('span', 'class="tsunami-badge"', tsunamiVis.text)
) +
hTag('div', 'class="mw-text"', 'Mw:' + card.magText) +
hTag('div', 'class="depth-text"', '深さ：' + card.depthText) +
hTag('div', 'class="epi-text"', '震源地：' + card.epicenter) +
hTag('div', 'class="time-text"', '発生時間：' + card.timeText) +
hTag('div', 'class="coord-text"', card.coordText)
);
const br = hVoid('br', '');
const leftBotHtml = hTag('div', '',
hTag('div', 'class="mid-grid"',
hTag('div', 'class="scale-box"', '観測規模' + br + '県：' + card.prefCount + br + '市区町村：' + card.cityCount + br + '地点：' + card.pointCount) +
hTag('div', 'class="guide-box"',
hTag('div', 'class="aftershock-line"', card.aftershockText) +
hTag('div', 'class="cmd-guide"', '観測された地点の震度については、' + br + hTag('span', 'class="cmd-code"', 'huyubot/quake/list/' + card.shortId + '/int/?') + br + 'で確認してください')
)
) +
hTag('div', 'class="relation-box"', card.relationLine1 + br + card.relationLine2) +
hTag('div', 'class="footer-box"', '情報源：気象庁 / P2P地震情報' + br + '自動配信：Huyubot Real-time Quake Monitor')
);
const leftPanelHtml = hTag('div', 'class="left-panel"', hTag('div', 'class="slant-bar"', '') + leftTopHtml + leftBotHtml);
const rightPanelHtml = hTag('div', 'class="right-panel"', svgHtml + pinsHtml + epiMarkerHtml + hTag('div', 'class="bot-credit"', 'Huyubot ver5.1'));
const fontLink = hVoid('link', 'rel="stylesheet" href="https://' + 'fonts' + '.googleapis' + '.com/css2?family=Noto+Sans+JP:wght@700;900&display=swap"');
const headHtml = hTag('head', '', hVoid('meta', 'charset="UTF-8"') + fontLink + hTag('style', '', cssText));
const bodyHtml = hTag('body', '', hTag('div', 'class="container"', leftPanelHtml + rightPanelHtml));
return LT + '!DOCTYPE html' + GT + hTag('html', 'lang="ja"', headHtml + bodyHtml);
};
// Playwright 裏タブで PNG 生成
const renderQuakeCardPng = async (browserContext, cardData) => {
  const precisionPaths = await loadPrecisionJapanPaths();
  const html = buildQuakeCardHtml(cardData, precisionPaths);
const outPath = path.join(os.tmpdir(), 'huyubot_quake_' + Date.now() + '_' + Math.floor(Math.random() * 10000) + '.png');
const tempPage = await browserContext.newPage({ viewport: { width: 1100, height: 700 } });
try {
await tempPage.setContent(html, { waitUntil: 'domcontentloaded' });
await tempPage.waitForTimeout(300);
await tempPage.screenshot({ path: outPath });
return outPath;
} finally {
await tempPage.close().catch(() => {});
}
};
// テキスト版フォーマット（速報・EEW・フォールバック兼用）
const formatQuakeReport = ({ dateStr, timeStr, magStr, shindoStr, epicenterStr, depthStr = '', tsunamiStr = '', isTest = false, isEew = false }) => {
const header = isEew
? "【🚨 ''%%%緊急地震速報（警報）%%%''】"
: (isTest ? "【⚠️ ''%%%地震情報%%%test''】" : "【⚠️ ''%%%地震情報%%%''】");
const lines = [
header,
'発生時刻：' + dateStr + ' ' + timeStr + ' ごろ',
'震源地　：' + epicenterStr,
(isEew ? '予想最大：' : '最大震度：') + shindoStr,
'規模　　：' + magStr + (depthStr ? '（深さ ' + depthStr + '）' : '')
];
if (tsunamiStr) lines.push('津波　　：' + tsunamiStr);
lines.push('情報提供：気象庁 / P2P地震情報');
return lines.join('\n');
};
// P2P 551 地震アイテムの解析・KV詳細保存・カードデータ生成
const parseP2p551Item = async (item, forceSaveKv = false) => {
const eq = item.earthquake || {};
const hypo = eq.hypocenter || {};
const issue = item.issue || {};
const points = Array.isArray(item.points) ? item.points : [];
const maxScale = Number(eq.maxScale ?? -1);
const timeRaw = String(eq.time || '');
const [dPart = '', tPart = ''] = timeRaw.split(' ');
const dateFormatted = dPart.split('/').join('-');
const timeFormatted = tPart.slice(0, 8) || tPart;
const shortId = (dPart + tPart).replace(/[^0-9]/g, '').slice(0, 12) || String(item.id || Date.now()).slice(-10);
const magNum = (hypo.magnitude !== undefined && hypo.magnitude !== -1) ? Number(hypo.magnitude) : null;
const magText = magNum !== null ? magNum.toFixed(1) : '調査中';
const depthText = (hypo.depth !== undefined && hypo.depth !== -1)
? (hypo.depth === 0 ? 'ごく浅い' : (hypo.depth + 'km'))
: '調査中';
const lat = (typeof hypo.latitude === 'number' && hypo.latitude > 0) ? hypo.latitude : null;
const lon = (typeof hypo.longitude === 'number' && hypo.longitude > 0) ? hypo.longitude : null;
const coordText = (lat !== null && lon !== null)
? ('北緯' + lat.toFixed(1) + '° / 東経' + lon.toFixed(1) + '°')
: '震源位置：調査中';
const tsunamiCode = String(eq.domesticTsunami || 'None');
let tsunamiText = 'この地震による津波の心配はありません。';
if (tsunamiCode === 'Checking') tsunamiText = '津波の有無を調査中です。';
else if (tsunamiCode === 'NonEffective') tsunamiText = '若干の海面変動がありますが、被害の心配はありません。';
else if (tsunamiCode === 'Watch') tsunamiText = "''津波注意報''が発表されています。";
else if (tsunamiCode === 'Warning' || tsunamiCode === 'MajorWarning') tsunamiText = "''%%%津波警報%%%''等が発表されています！''直ちに''！''避難''してください！";
const prefSet = new Set();
const citySet = new Set();
const mapPins = [];
const detailPoints = [];
for (const pt of points) {
const pref = String(pt.pref || '').trim();
const addr = String(pt.addr || '').trim();
const sc = Number(pt.scale ?? -1);
if (pref) prefSet.add(pref);
const cm = addr.match(/^(.+?[市区町村])/);
if (cm) citySet.add(pref + cm[1]);
else if (addr) citySet.add(pref + addr);
detailPoints.push({ pref, addr, scale: sc });
const c = resolvePointCoord(pref, addr);
if (c && sc >= 10) {
mapPins.push({ lat: c.lat, lon: c.lon, scale: sc });
}
}
let relationLine1 = '地震区分：単独・新規の地震活動';
let relationLine2 = '関連地震：過去7日間の大規模地震なし';
let occurUtcMs = 0;
const tm = timeRaw.match(new RegExp('^(\\d{4})/(\\d{1,2})/(\\d{1,2})\\s+(\\d{1,2}):(\\d{2}):(\\d{2})$'));
if (tm) {
occurUtcMs = Date.UTC(Number(tm[1]), Number(tm[2]) - 1, Number(tm[3]), Number(tm[4]), Number(tm[5]), Number(tm[6])) - 9 * 60 * 60 * 1000;
}
if (lat !== null && lon !== null && occurUtcMs > 0) {
const rawMajor = await kvGetValue(LAST_MAJOR_QUAKE_KV_KEY);
if (rawMajor) {
try {
const major = JSON.parse(rawMajor);
const within7Days = (occurUtcMs - major.occurUtcMs) > 0 && (occurUtcMs - major.occurUtcMs) <= 7 * 24 * 60 * 60 * 1000;
const distKm = calcDistanceKm(lat, lon, major.lat, major.lon);
if (within7Days && distKm <= 160 && String(item.id) !== String(major.id)) {
relationLine1 = '地震区分：余震の可能性（関連活動）';
relationLine2 = '関連地震：' + major.label + ' の活動域';
}
} catch (_) {}
}
if ((magNum !== null && magNum >= 6.0) || maxScale >= 45) {
const mDate = dPart.slice(5);
const mShindo = getShindoVisual(maxScale).label;
await kvPutValue(LAST_MAJOR_QUAKE_KV_KEY, JSON.stringify({
id: String(item.id || ''),
occurUtcMs,
lat,
lon,
label: mDate + ' ' + (hypo.name || '震源地') + '（M' + magText + '・' + mShindo + '）'
}), 7 * 24 * 60 * 60);
}
}
if ((maxScale >= 30 || forceSaveKv) && detailPoints.length > 0) {
await kvPutValue(QUAKE_DETAIL_KV_PREFIX + shortId, JSON.stringify({
shortId,
epicenter: hypo.name || '調査中',
timeText: dateFormatted + ' ' + timeFormatted,
maxScale,
points: detailPoints
}), TTL_30_DAYS_SEC);
}
const aftershockText = maxScale >= 45 ? '余震：強い揺れに厳重警戒' : '余震：今後の情報に注意';
const isScalePromptOnly = issue.type === 'ScalePrompt' || lat === null;
return {
id: String(item.id || ''),
shortId,
maxScale,
occurUtcMs,
isScalePromptOnly,
summaryLine: '【⚠️ 地震情報】' + (hypo.name || '調査中') + '（最大' + getShindoVisual(maxScale).label + ' / M' + magText + '）',
reportText: formatQuakeReport({
dateStr: dateFormatted || dPart,
timeStr: timeFormatted.slice(0, 5),
magStr: magNum !== null ? ('M' + magText) : '不明',
shindoStr: quakeScaleToJa(maxScale),
epicenterStr: hypo.name || '調査中',
depthStr: depthText,
tsunamiStr: tsunamiText,
isTest: false
}),
cardData: {
shortId,
maxScale,
tsunamiCode,
magText,
depthText,
epicenter: hypo.name || '調査中',
timeText: dateFormatted + ' | ' + timeFormatted,
coordText,
lat,
lon,
prefCount: prefSet.size,
cityCount: citySet.size,
pointCount: points.length,
aftershockText,
relationLine1,
relationLine2,
mapPins
}
};
};
// 緊急地震速報（警報 code: 556）
const parseP2p556Item = (item) => {
const eq = item.earthquake || {};
const hypo = eq.hypocenter || {};
const areas = Array.isArray(item.areas) ? item.areas : [];
let maxScale = -1;
for (const a of areas) {
const sc = Number(a.scaleTo ?? a.scaleFrom ?? -1);
if (sc > maxScale) maxScale = sc;
}
const timeRaw = String(eq.originTime || item.time || '');
const [dPart = '', tPart = ''] = timeRaw.split(' ');
const magStr = (hypo.magnitude !== undefined && hypo.magnitude !== -1) ? ('M' + Number(hypo.magnitude).toFixed(1)) : '不明';
const depthStr = (hypo.depth !== undefined && hypo.depth !== -1) ? ('約' + hypo.depth + 'km') : '';
return {
id: String(item.id || ''),
isCancel: Boolean(item.cancelled),
reportText: item.cancelled
? '【ℹ️ 緊急地震速報（キャンセル）】さきほどの緊急地震速報は取り消されました。'
: formatQuakeReport({
dateStr: dPart.split('/').join('-'),
timeStr: tPart.slice(0, 5),
magStr,
shindoStr: quakeScaleToJa(maxScale),
epicenterStr: hypo.name || '調査中',
depthStr,
tsunamiStr: '強い揺れに警戒し、身を守ってください！',
isEew: true
})
};
};
const fetchLatestQuakeRaw = async () => {
  const url = 'https://' + 'api' + '.p2pquake' + '.net/v2/history?codes=551&limit=1';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'Huyubot/6.1.0-sp' } });
    clearTimeout(timer);
    if (!res.ok) return null;
    const list = await res.json();
    return Array.isArray(list) && list.length > 0 ? list[0] : null;
  } catch (_) {
    clearTimeout(timer);
    return null;
  }
};
// ==========================================
// 5. 天気API処理 ＆ アカウントログイン処理
// ==========================================
const fetchJsonWithRetry = async (url, maxRetries = 3) => {
for (let attempt = 1; attempt <= maxRetries; attempt++) {
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), 12000);
try {
const res = await fetch(url, {
signal: controller.signal,
headers: { 'User-Agent': 'Huyubot/6.1.0-sp' }
});
clearTimeout(timer);
if (!res.ok) throw new Error('HTTP ' + res.status);
return await res.json();
} catch (e) {
clearTimeout(timer);
if (attempt === maxRetries) throw e;
await new Promise(r => setTimeout(r, 1000 * attempt));
}
}
};
const resolveLocationKey = (rawInput) => {
if (!rawInput) return null;
if (WEATHER_LOCATIONS[rawInput]) return rawInput;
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
const data = await fetchJsonWithRetry(url);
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
'現在：' + curWeather + ' ' + curTemp + '℃（体感 ' + appTemp + '℃ / 湿度 ' + hum + '%）',
'風・圧：🍃 ' + windDir + ' ' + windSpd + 'm/s / 気圧 ' + press + 'hPa',
'今日：最高 ' + todayMax + '℃ / 最低 ' + todayMin + '℃（☔ ' + todayPop + '% / 降水量 ' + todayRain + 'mm）',
'日照：🌅日出 ' + sunrise + ' / 🌇日没 ' + sunset + ' / ☀️ UV ' + uvMax,
'明日：' + tomWeather + '（最高 ' + tomMax + '℃ / 最低 ' + tomMin + '℃ / 降水確率 ' + tomPop + '%）',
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
const data = await fetchJsonWithRetry(url);
const h = data.hourly || {};
const m15 = data.minutely_15 || {};
const d = data.daily || {};
const c = data.current || {};
const pastItems = Array.of(0, 1, 2).map(idx => {
const hr = 3 - idx;
const ico = weatherCodeToShortEmoji(h.weather_code ? h.weather_code.at(idx) : -1);
const tmp = h.temperature_2m ? h.temperature_2m.at(idx) : '--';
return hr + 'h前:' + ico + tmp + '℃';
});
const minItems = Array.of(1, 2, 3).map(idx => {
const mins = idx * 15;
const ico = weatherCodeToShortEmoji(m15.weather_code ? m15.weather_code.at(idx) : -1);
const tmp = m15.temperature_2m ? m15.temperature_2m.at(idx) : '--';
const rain = m15.precipitation ? m15.precipitation.at(idx) : 0;
return mins + '分後:' + ico + tmp + '℃(' + rain + 'mm)';
});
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
};
(async () => {
// 起動時にUpstashから予約リストを復元
const scheduledTasks = await loadScheduledTasksFromUpstash();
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
const statusInput = page.getByPlaceholder('今なにしてる？');
if (await statusInput.isVisible().catch(() => false)) {
await statusInput.fill('huyubot/help | 6.1.0-sp');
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
return true;
};
const schedulePreciseScheduledTask = (task, scheduledTasks) => {
  if (task.timerScheduled || task.executed || task.cancelled) return;
  task.timerScheduled = true;
  const fillAt = task.targetUtcMs - 800;
  const fillDelay = fillAt - Date.now();
  setTimeout(async () => {
    if (task.executed || task.cancelled) return;
    try {
      if (!(await multiInput.isVisible().catch(() => false))) {
        await page.locator('#input_type').click({ force: true });
        await page.waitForTimeout(300);
      }
      const convertedText = convertFullWidthSpecialTags(task.text);
      await multiInput.click({ force: true });
      await multiInput.fill(convertedText, { force: true });
      await multiInput.press('Space');
      await multiInput.press('Backspace');
      const clickDelay = task.targetUtcMs + 150 - Date.now();
      setTimeout(async () => {
        if (task.executed || task.cancelled) return;
        try {
          await page.locator('#post_btn').click({ force: true });
          task.executed = true;
          await saveScheduledTasksToUpstash(scheduledTasks);
          console.log('予約発言をジャスト秒タイマーで投稿しました:', convertedText);
        } catch (e) {
          console.log('ジャスト秒予約発言の投稿に失敗:', e.message);
          task.executed = false;
        }
      }, Math.max(0, clickDelay));
    } catch (e) {
      console.log('ジャスト秒予約発言のプリフィルに失敗:', e.message);
    }
  }, Math.max(0, fillDelay));
};
// Feeder実画面構造に完全対応したカード画像＋テキスト投稿関数（デバッグ＆確実送信版）
const sendChatWithImage = async (captionText, pngPath) => {
  try {
    // 0. お知らせポップアップが出ていたら先に閉じる
    for (let i = 0; i < 3; i++) {
      const closeNotice = page.locator('button:has-text("閉じる"), a:has-text("閉じる"), input[value="閉じる"]').first();
      if (await closeNotice.isVisible().catch(() => false)) {
        await closeNotice.click({ force: true });
        await page.waitForTimeout(400);
      } else {
        break;
      }
    }

    // 1. 「特殊な投稿」をクリックしてメニューを開く
    const specialBtn = page.locator('text=特殊な投稿').first();
    await specialBtn.click({ force: true });
    await page.waitForTimeout(700);

    // 2. 「画像・動画投稿」をクリックしてドロップ枠を表示
    const mediaMenu = page.locator('text=画像・動画投稿').first();
    if (!(await mediaMenu.isVisible().catch(() => false))) {
      const box = await specialBtn.boundingBox();
      if (box) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(700);
      }
    }
    await mediaMenu.click({ force: true });
    await page.waitForTimeout(1000);

    // 3. ドロップ枠が表示されたか確認し、input[type="file"] と filechooser の両方でセット
    const clickZone = page.locator('text=ここをクリック').first();
    const zoneVisible = await clickZone.isVisible().catch(() => false);
    console.log('[DEBUG] ドロップ枠(ここをクリック)表示状態:', zoneVisible);

    const fileInputsCount = await page.locator('input[type="file"]').count();
    console.log('[DEBUG] input[type="file"] の数:', fileInputsCount);

    if (zoneVisible) {
      let setByChooser = false;
      try {
        const fileChooserPromise = page.waitForEvent('filechooser', { timeout: 3000 });
        await clickZone.click({ force: true });
        const fileChooser = await fileChooserPromise;
        await fileChooser.setFiles(pngPath);
        setByChooser = true;
        console.log('[DEBUG] filechooser 経由でPNGセット成功！');
      } catch (fcErr) {
        console.log('[DEBUG] filechooser タイムアウト、直接 setInputFiles を試行:', fcErr.message);
      }
      if (!setByChooser && fileInputsCount > 0) {
        await page.locator('input[type="file"]').last().setInputFiles(pngPath);
        console.log('[DEBUG] input[type="file"].last() に直接PNGセット完了！');
      }
    } else if (fileInputsCount > 0) {
      await page.locator('input[type="file"]').last().setInputFiles(pngPath);
      console.log('[DEBUG] ドロップ枠非表示のため直接 setInputFiles 実行');
    } else {
      throw new Error('ドロップ枠も input[type="file"] も見つかりませんでした');
    }

    // 4. Feeder側の画像アップロード完了を待機し、テキスト欄の現在の値をログ確認
    await page.waitForTimeout(5000);
    const currentMultiVal = await multiInput.inputValue().catch(() => '');
    console.log('[DEBUG] アップロード5秒後の #post_form_multi の中身:', JSON.stringify(currentMultiVal));

    // 5. テキスト欄にFeederが自動で画像URL等を挿入していたら消さずに追記、空なら要約テキストを入力
    if (!(await multiInput.isVisible().catch(() => false))) {
      await page.locator('#input_type').click({ force: true });
      await page.waitForTimeout(300);
    }
    const nextText = currentMultiVal ? (currentMultiVal + '\n' + captionText) : captionText;
    await multiInput.click({ force: true });
    await multiInput.fill(nextText, { force: true });
    await multiInput.press('Space');
    await multiInput.press('Backspace');
    await page.waitForTimeout(500);

    // 6. 右下の「投稿」ボタン（#post_btn）をクリック
    await page.locator('#post_btn').click({ force: true });
    await page.waitForTimeout(2500);
    console.log('地震カード画像の投稿処理が完了しました！');
    return true;
  } catch (e) {
    console.log('画像投稿に失敗したためテキスト投稿へフォールバックします:', e.message);
    return false;
  } finally {
    if (pngPath) {
      fs.unlink(pngPath, () => {});
    }
  }
};
// カード生成＋投稿の統合ヘルパー
const postQuakeCardOrFallback = async (quakeObj) => {
  try {
    const pngPath = await renderQuakeCardPng(context, quakeObj.cardData);
    const ok = await sendChatWithImage(quakeObj.summaryLine, pngPath);
    if (ok) return true;
  } catch (e) {
    console.log('カード画像レンダリング失敗（テキスト投稿へ切替）:', e.message);
  }
  await sendChat(quakeObj.reportText);
  return true;
};

// ==========================================
// 7. フッター生成 ＆ メッセージ解析関数
// ==========================================
const appendAntiSpamFooter = (text) => {
const jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
const yyyy = jst.getUTCFullYear();
const mm = String(jst.getUTCMonth() + 1).padStart(2, '0');
const dd = String(jst.getUTCDate()).padStart(2, '0');
const hh = String(jst.getUTCHours()).padStart(2, '0');
const mi = String(jst.getUTCMinutes()).padStart(2, '0');
const ss = String(jst.getUTCSeconds()).padStart(2, '0');
return text + '\n{10:' + yyyy + '/' + mm + '/' + dd + '｜' + hh + ':' + mi + ':' + ss + '}';
};
const convertFullWidthSpecialTags = (text) => String(text || '').replace(
  /【([PVFQ]):(\d+)】/gi,
  (_, type, num) => '[' + type.toUpperCase() + ':' + num + ']'
);
// 個チャの huyubot/say/〇〇/p 専用フッター（発言内容は変えず、下に {1:名前、日付、時刻} を付与）
const appendPublicSayFooter = (text, senderName) => {
const jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
const yyyy = jst.getUTCFullYear();
const mm = String(jst.getUTCMonth() + 1).padStart(2, '0');
const dd = String(jst.getUTCDate()).padStart(2, '0');
const hh = String(jst.getUTCHours()).padStart(2, '0');
const mi = String(jst.getUTCMinutes()).padStart(2, '0');
const ss = String(jst.getUTCSeconds()).padStart(2, '0');
const safeName = senderName || '名無し';
return text + '\n{10:' + safeName + '、' + yyyy + '/' + mm + '/' + dd + '、' + hh + ':' + mi + ':' + ss + '}';
};
const extractCommandLine = (rawText) => {
const lines = rawText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
for (const line of lines) {
if (line.toLowerCase().startsWith('huyubot/')) {
return line;
}
}
return null;
};
const cleanSenderName = (rawName) => {
const cleaned = String(rawName || '').split(/[◆#]/, 1)[0].trim();
if (!cleaned || /^\d{1,9}$/.test(cleaned) || /^\d{1,2}:\d{2}(?::\d{2})?$/.test(cleaned)) return '名無し';
return cleaned;
};
const findSenderNameBefore = (lines, contentIndex) => {
  for (let index = contentIndex - 1; index >= Math.max(0, contentIndex - 6); index--) {
    const line = lines[index].trim();
    if (!line || /^huyubot\//i.test(line) || /^\d{1,9}$/.test(line) || /^\d{1,2}:\d{2}(?::\d{2})?$/.test(line)) continue;
    if (/^(?:◆|#)\s*[A-Za-z0-9+/]{3,}$/.test(line)) continue;
    const name = cleanSenderName(line);
    if (name !== '名無し' && !name.startsWith('【')) return name;
  }
  return '名無し';
};
// ==========================================
// 8. コマンド実行処理
// ==========================================
const processCommand = async (cmdLine, rawFullText, senderName, isAuthorized, endTimeUtcMs, isPmContext = false, tripInfo = null) => {
const trimmedCmd = cmdLine.trim();
const hasPublicSuffix = trimmedCmd.toLowerCase().endsWith('/p');
const preParts = trimmedCmd.split('/');
const preMainCmd = (preParts.at(1) || '').trim().toLowerCase();
// /p は個チャの say コマンド専用
const isSayPublicPm = isPmContext && preMainCmd === 'say' && hasPublicSuffix;
const cleanCmd = isSayPublicPm ? trimmedCmd.slice(0, -2) : trimmedCmd;
const parts = cleanCmd.split('/');
const mainCmd = (parts.at(1) || '').trim().toLowerCase();
if (mainCmd !== 'auth' && !isAuthorized && !(await isCommandAllowedByRules(tripInfo, mainCmd))) {
  return 'このコマンドは現在制限されています。';
}
if (mainCmd === 'auth') {
  if (!isAuthorized) return 'You are not an administrator or a designated person.';
  const action = (parts.at(2) || '').trim().toLowerCase();
  if (action === 'list') {
    const rules = await loadAuthRules();
    if (rules.length === 0) return '認可ルールは設定されていません。';
    return '【認可ルール】\n' + rules.map((rule, index) =>
      `${index + 1}. trip=${rule.trip} / color=${rule.color} / ${rule.mode} / command=${rule.command}`
    ).join('\n');
  }
  if (action === 'clear') {
    await saveAuthRules([]);
    return '認可ルールをすべて削除しました。';
  }
  const [trip = '', rawColor = '', rawMode = '', command = ''] = parts.slice(2, 6).map(part => (part || '').trim());
  const color = rawColor.toLowerCase();
  const mode = rawMode.toLowerCase();
  const normalizedCommand = (command || '').toLowerCase();
  if (!trip || !['red', 'blue', 'none'].includes(color) || !['on', 'off'].includes(mode) ||
      !command || (!/^[a-z0-9_-]+$/i.test(command) && normalizedCommand !== 'all')) {
    return '使い方：huyubot/auth/[トリップまたはnone]/[red|blue|none]/[on|off]/[コマンド名|all]\n一覧：huyubot/auth/list / 全削除：huyubot/auth/clear';
  }
  const normalizedTrip = trip.toLowerCase() === 'none' ? 'none' : trip.replace(/^[◆#]/, '').trim();
  if (!normalizedTrip) return 'トリップ文字を入力してください。';
  const rules = await loadAuthRules();
  const existingIndex = rules.findIndex(rule =>
    rule.trip === normalizedTrip && rule.color === color && rule.command === normalizedCommand);
  const newRule = { trip: normalizedTrip, color, mode, command: normalizedCommand };
  if (existingIndex >= 0) rules[existingIndex] = newRule;
  else rules.push(newRule);
  await saveAuthRules(rules);
  return `認可ルールを ${mode} に設定しました（trip=${normalizedTrip}, color=${color}, command=${newRule.command}）。`;
}
    if (mainCmd === 'help') {
      return [
        '【Huyubot 6.1.0-sp コマンド一覧】',
        '・huyubot/help : コマンド一覧',
        '・huyubot/ai/メッセージ : AIと会話（全体専用・/pro 対応）',
        '・huyubot/news : 直近の雑談をニュース原稿化',
        '・huyubot/aistatus : AI記憶＆自律モード確認',
        '・huyubot/today : 今日は何の日？',
        '・huyubot/wiki : Wikipediaランダム豆知識',
        '・huyubot/quake : 最新の地震情報 (/test,/cardtest)',
        '・huyubot/test / huyubot/time',
        '・huyubot/weather （/地域 または /地域/time）',
        '・huyubot/tetokuji / huyubot/emoji （/1~200）',
        '・huyubot/ver （/バージョン） / huyubot/about',
        '・huyubot/say （個チャで末尾に /p で全体投稿） / huyubot/say/list / huyubot/say/cancel/番号',
        '・huyubot/auth/...（管理者専用の権限ルール設定）',
        '・huyubot/quiet / huyubot/active / huyubot/bye（管理者）'
      ].join('\n');
    }

    if (mainCmd === 'ai') {
      if (isPmContext) {
        return 'CMD_ERROR_PM::個チャでのaiコマンドは使用できません。';
      }
      const isPro = (parts[2] || '').trim().toLowerCase() === 'pro';
      const promptMsg = (isPro ? parts.slice(3) : parts.slice(2)).join('/').trim();
      if (!promptMsg) {
        return isPro
          ? '使い方：huyubot/ai/Pro/喋りたい内容'
          : '使い方：huyubot/ai/喋りたい内容';
      }
      return await askCloudflareAI(promptMsg, senderName, isPro);
    }

    if (mainCmd === 'quake') {
      const subCmd = (parts.at(2) || '').trim().toLowerCase();

      // 1. カスタムテストカード画像生成コマンド：huyubot/quake/cardtest/震度/津波(0-4)/Mw/深さ/震源地/発生時間/北緯/東経
      if (subCmd === 'cardtest') {
        if (!isAuthorized) {
          return 'You are not an administrator or a designated person.';
        }
        const shindoArg = (parts.at(3) || '').trim();
        const tsunamiRaw = (parts.at(4) || '').trim();
        const mwRaw = (parts.at(5) || '').trim().replace(/^m/i, '');
        const depthRaw = (parts.at(6) || '').trim();
        const epiRaw = (parts.at(7) || '').trim();
        const timeRawArg = (parts.at(8) || '').trim();
        const latRaw = (parts.at(9) || '').trim();
        const lonRaw = (parts.at(10) || '').trim();

        // 引数が足りない場合は使い方＆入力例を返す
        if (!shindoArg || !tsunamiRaw || !mwRaw || !depthRaw || !epiRaw) {
          return '使い方：huyubot/quake/cardtest/震度(1~7,5-,5+)/津波(0~4)/Mw/深さ/震源地/発生時間/北緯/東経\n' +
            '例：huyubot/quake/cardtest/7/4/9.0/10km/三陸沖/2026-12-20 22:45:00/38.1/142.9';
        }

        const testScale = scaleNumFromShort(shindoArg);

        // 津波コード変換（0:心配なし / 1:海面変動 / 2:津波注意報 / 3:津波警報 / 4:大津波警報）
        let tsunamiCode = 'None';
        const tLow = tsunamiRaw.toLowerCase();
        if (tLow === '4' || tLow === 'majorwarning') tsunamiCode = 'MajorWarning';
        else if (tLow === '3' || tLow === 'warning') tsunamiCode = 'Warning';
        else if (tLow === '2' || tLow === 'watch') tsunamiCode = 'Watch';
        else if (tLow === '1' || tLow === 'noneffective') tsunamiCode = 'NonEffective';
        else if (tLow === 'checking') tsunamiCode = 'Checking';

        const nowJst = getJstNow();
        const defaultDate = nowJst.getUTCFullYear() + '-' + String(nowJst.getUTCMonth() + 1).padStart(2, '0') + '-' + String(nowJst.getUTCDate()).padStart(2, '0');
        const defaultTime = String(nowJst.getUTCHours()).padStart(2, '0') + ':' + String(nowJst.getUTCMinutes()).padStart(2, '0') + ':' + String(nowJst.getUTCSeconds()).padStart(2, '0');
        const displayTimeText = timeRawArg
          ? timeRawArg.replace(/\s+/, ' | ')
          : (defaultDate + ' | ' + defaultTime);
        const shortId = (timeRawArg || (defaultDate + defaultTime)).replace(/[^0-9]/g, '').slice(0, 12) || '202612200000';

        const depthText = /^\d+$/.test(depthRaw) ? (depthRaw + 'km') : depthRaw;
        const latNum = latRaw !== '' && !Number.isNaN(Number(latRaw)) ? Number(latRaw) : 43.7;
        const lonNum = lonRaw !== '' && !Number.isNaN(Number(lonRaw)) ? Number(lonRaw) : 147.0;
        const coordText = '北緯' + latNum.toFixed(1) + '° / 東経' + lonNum.toFixed(1) + '°';

        const sampleCard = {
          shortId,
          maxScale: testScale,
          tsunamiCode,
          magText: mwRaw,
          depthText,
          epicenter: epiRaw,
          timeText: displayTimeText,
          coordText,
          lat: latNum,
          lon: lonNum,
          prefCount: 14,
          cityCount: 182,
          pointCount: 415,
          aftershockText: testScale >= 45 ? '余震：強い揺れに厳重警戒' : '余震：今後の情報に注意',
          relationLine1: '地震区分：テスト配信モード',
          relationLine2: '関連地震：カスタムパラメータ検証テスト',
          mapPins: [
            { lat: latNum - 0.35, lon: lonNum - 1.1, scale: testScale },
            { lat: latNum - 0.75, lon: lonNum - 1.9, scale: Math.max(10, testScale - 5) },
            { lat: latNum - 1.15, lon: lonNum - 2.6, scale: Math.max(10, testScale - 15) },
            { lat: latNum - 1.65, lon: lonNum - 3.2, scale: Math.max(10, testScale - 20) }
          ]
        };

        await postQuakeCardOrFallback({
          summaryLine: '【⚠️ 地震情報テスト】' + epiRaw + '（最大' + getShindoVisual(testScale).label + ' / M' + mwRaw + '）',
          reportText: formatQuakeReport({
            dateStr: defaultDate,
            timeStr: defaultTime.slice(0, 5),
            magStr: 'M' + mwRaw,
            shindoStr: quakeScaleToJa(testScale),
            epicenterStr: epiRaw,
            depthStr: depthText,
            tsunamiStr: 'テスト配信です。',
            isTest: true
          }),
          cardData: sampleCard
        });
        return '';
      }
      // 2. 各地の震度詳細コマンド：huyubot/quake/list/地震ID/int/（任意で 5+ や 北海道 など）
      if (subCmd === 'list') {
        const targetId = (parts.at(3) || '').trim();
        const intKeyword = (parts.at(4) || '').trim().toLowerCase();
        const filterArg = (parts.at(5) || '').trim();
        if (!targetId || (intKeyword !== 'int' && intKeyword !== 'intensity')) {
          return '使い方：huyubot/quake/list/地震ID/int/（任意で震度や都道府県名）\n例：huyubot/quake/list/202612182155/int/5+';
        }
        const rawDetail = await kvGetValue(QUAKE_DETAIL_KV_PREFIX + targetId);
        if (!rawDetail) {
          return '指定された地震ID「' + targetId + '」の詳細データは見つかりませんでした（30日経過または未記録）。';
        }
        let detail = null;
        try { detail = JSON.parse(rawDetail); } catch (_) {}
        if (!detail || !Array.isArray(detail.points) || detail.points.length === 0) {
          return 'この地震の観測地点データはありません。';
        }

        let filtered = detail.points;
        let filterLabel = '全観測点サマリー';
        if (filterArg) {
          const targetScale = scaleNumFromShort(filterArg);
          const isScaleFilter = ['1', '2', '3', '4', '5-', '5+', '6-', '6+', '7', '5弱', '5強', '6弱', '6強'].includes(filterArg.toLowerCase());
          if (isScaleFilter) {
            filtered = detail.points.filter(p => p.scale === targetScale);
            filterLabel = getShindoVisual(targetScale).label + ' の観測地点';
          } else {
            filtered = detail.points.filter(p => p.pref.includes(filterArg) || p.addr.includes(filterArg));
            filterLabel = '「' + filterArg + '」の観測地点';
          }
        }

        if (filtered.length === 0) {
          return '【📊 ' + detail.epicenter + '（' + filterLabel + '）】\n該当する観測地点はありませんでした。';
        }

        // 震度別（高い順）にグループ化
        const groups = new Map();
        const sortedPts = [...filtered].sort((a, b) => b.scale - a.scale);
        for (const p of sortedPts) {
          const sLabel = getShindoVisual(p.scale).label;
          if (!groups.has(sLabel)) groups.set(sLabel, []);
          groups.get(sLabel).push(filterArg ? (p.pref + ' ' + p.addr) : p.pref);
        }

        const outLines = ['【📊 ' + detail.epicenter + ' | ' + detail.timeText + '（' + filterLabel + '）】'];
        for (const [sLabel, items] of groups.entries()) {
          const uniq = Array.from(new Set(items));
          const preview = uniq.slice(0, 28).join('、') + (uniq.length > 28 ? (' ほか計' + uniq.length + '件') : '');
          outLines.push('・' + sLabel + '：' + preview);
        }
        if (!filterArg) {
          outLines.push('※市区町村まで見るには末尾に /5+ や /北海道 などを付けてください');
        }
        return outLines.join('\n');
      }

      // 3. 従来のテキストテスト：huyubot/quake/test/...
      if (subCmd === 'test') {
        if (!isAuthorized) {
          return 'You are not an administrator or a designated person.';
        }
        const dateStr = (parts.at(3) || '').trim();
        const timeStr = (parts.at(4) || '').trim();
        const magRaw = (parts.at(5) || '').trim();
        const shindoRaw = (parts.at(6) || '').trim();
        const epicenterStr = (parts.at(7) || '').trim();
        const tsunamiRaw = (parts.at(8) || '').trim();
        if (!dateStr || !timeStr || !magRaw || !shindoRaw || !epicenterStr) {
          return '使い方：huyubot/quake/test/日付/時間/M-.-/震度-+/震源地/0-4/' +
            '\n例: huyubot/quake/test/2027-2-9/12:34/M7.4/6+/三陸沖/3';
        }
        const magStr = magRaw.toUpperCase().startsWith('M') ? ('M' + magRaw.slice(1)) : ('M' + magRaw);
        const shindoStr = shindoRaw.startsWith('震度') ? shindoRaw : ('震度' + shindoRaw);

        let tsunamiStr = 'この地震による津波の心配はありません。';
        if (tsunamiRaw.includes('4')) tsunamiStr = "''%%%津波警報%%%''等が発表されています！''直ちに''！''避難''してください！";
        else if (tsunamiRaw.includes('3')) tsunamiStr = "''津波注意報''が発表されています。";
        else if (tsunamiRaw.includes('1')) tsunamiStr = '津波の有無を調査中です。';
        else if (tsunamiRaw.includes('2')) tsunamiStr = '若干の海面変動がありますが、被害の心配はありません。';
        else if (tsunamiRaw && tsunamiRaw !== '0') tsunamiStr = tsunamiRaw;

        return formatQuakeReport({
          dateStr,
          timeStr,
          magStr,
          shindoStr,
          epicenterStr,
          tsunamiStr,
          isTest: true
        });
      }

      // 4. 通常の huyubot/quake（最新地震をカード画像で表示）
      const rawLatest = await fetchLatestQuakeRaw();
      const latest = rawLatest ? await parseP2p551Item(rawLatest, true) : null;
      if (!latest) {
        return '最新の地震情報の取得に失敗しました。少し時間をおいて再度お試しください。';
      }
      await postQuakeCardOrFallback(latest);
      return '';
    }
if (mainCmd === 'test') {
return 'この投稿はテストです\nThis is a test post.\n' + (senderName || '名無し') + ' ' + formatJstDateTime(getJstNow());
}
if (mainCmd === 'about') {
return '【About Huyubot】\nName: feeder huyubot (Version 6.1.0-sp)\nCreator: huyu_\nたくさんの機能があるチャットBotです！\nもしバグや問題、提案などがあった場合は本人や\nhttps://github.com/huyu-tetrio/bot/issues にお問い合わせください！\nWeather data by Open-Meteo.com';
}
if (mainCmd === 'ver' || mainCmd === 'update') {
const targetVer = (parts.at(2) || '').trim();
if (!targetVer) {
return [
'Huyubot Version 6.1.0-sp',
'過去のアップデートを確認するにはhuyubot/ver/（バージョン)と打ってください',
'1.0.0 | 2026-11-27',
'2.0.0 | 2026-11-28',
'2.1.0 | 2026-11-29',
'2.2.0 | 2026-11-29',
'3.0.0 | 2026-11-30',
'3.1.0 | 2026-12-01',
'3.1.1 | 2026-12-02',
'4.0.0 | 2026-12-04',
'4.0.1 | 2026-12-06',
'4.0.2 | 2026-12-06',
'4.1.0 | 2026-12-07',
'4.1.1 | 2026-12-11',
'5.0.0 | 2026-12-15',
'5.1.0 | 2026-12-20',
'6.0.0 | 2026-12-28',
'6.1.0 | 2026-12-30',
'6.1.0-sp | 2026-12-31',
].join('\n');
}
if (targetVer === '1.0.0') {
return '【Update 1.0.0 | 2026-11-27】\n・Huyubot 初代リリース。\n・help / test / weather / tetokuji / emoji / time / say / about / ver / bye を実装';
}
if (targetVer === '2.0.0' || targetVer === '1.1.0') {
return '【Update 2.0.0 | 2026-11-28】\n・クールタイムを3秒に短縮\n・時間制（5分前）の自動交代＆退室挨拶を実装\n・個チャ（個人メッセージ）でのコマンド応答に対応\n・絵文字を700種類＆最大100個指定に拡大\n・天気API修正＆クレジット表記追加、updateコマンド実装';
}
if (targetVer === '2.1.0') {
return '【Update 2.1.0 | 2026-11-29】\n・時系列天気予報「huyubot/weather/地域/time」を追加\n・天気絵文字アイコン化＆都道府県省略入力に対応\n・huyubot/time に絵文字・残り時間・残り日数・交代カウントダウンを追加\n・オンライン欄「今なにしてる？」に自動ステータス表示を追加';
}
if (targetVer === '2.2.0') {
return '【Update 2.2.0 |2026-11-29】\n・huyubot/say を試験的に全ユーザーに開放\n・個チャ内での直接返信＆再読み込み時の誤反応バグを修正\n・退室時の待機時間を最適化';
}
if (targetVer === '3.0.0') {
return '【Update 3.0.0 | 2026-11-30】\n・絵文字プールをUnicode全種類に拡大＆最大200個まで対応\n・huyubot/time に世界時計（NY・ロンドン・パリ・ソウル）を追加\n・huyubot/update を huyubot/ver に統合\n・huyubot/say を全ユーザーに開放＆入れ子防止ガードを追加\n・連続コマンド対応＆連投エラー回避フッターを実装';
}
if (targetVer === '3.1.0') {
return '【Update 3.1.0 | 2026-12-01】\n・絵文字の豆腐（□）原因となっていた肌色パーツ単体・未対応帯域を除外\n・天気APIの自動リトライ（最大3回）を追加し取得失敗を改善\n・地方名指定（例: huyubot/weather/関東）の都道府県ガイド機能を追加\n・個チャとメインチャットの監視分離を強化・管理者認証をシンプル化';
}
if (targetVer === '3.1.1') {
return '【Update 3.1.1 | 2026-12-02】\n・引用投稿（「この投稿へ移動」）内の過去コマンドに誤って反応してしまう不具合を修正';
}
if (targetVer === '4.0.0') {
return '【Update 4.0.0 | 2026-12-04】\n・会話AIコマンド「huyubot/ai/メッセージ」を実装（500文字以内）\n・個チャ専用「huyubot/say/〇〇/p」を全ユーザーに開放（下に｛​1:名前、日付、時刻｝を表示）\n・Upstash Redis連携によりsayの予約データをシフト交代後も永続化（30日制限付き）\n・受信トレイの過去メッセージ誤爆防止（日時チェック）を実装';
}
if (targetVer === '4.0.1') {
return '【Update 4.0.1 | 2026-12-06】\n・cloudflare AIモデルを「@cf/meta/llama-3.1-8b-instruct-fp8-fast」から「@cf/google/gemma-4-26b-a4b-it」へ変更。\n新しい会話をお楽しみください！(๑╹◡╹๑)ﾉ';
}
if (targetVer === '4.0.2') {
return '【Update 4.0.2 | 2026-12-06】\n・最大トークンを2000から700へ変更。\nGemma4の思考（Thinking)をオフに変更。';
}
if (targetVer === '4.1.0') {
return '【Update 4.1.0 | 2026-12-07】\n・LlamaとGemma4を使い分けられるようにするコマンド追加\n・gemma4最大トークンを700から1350へ変更。';
}
if (targetVer === '4.1.1') {
return '【Update 4.1.1 | 2026-12-11】\n・Huyubot sayコマンドの予約機能が使えないバグを修正';
}
if (targetVer === '5.0.0') {
return '【Update 5.0.0 | 2026-12-15】\n・個チャでのaiコマンドを使用不可に変更\n・震度3以上の地震情報をリアルタイム自動通知する機能＆huyubot/quakeコマンドを実装\n・Cloudflare Workers KV連携によるAI会話記憶（最大15件・24時間）＆30日間のメンバー名前記憶を実装\n・Gemma4（pro）のmax_tokensを3000に引き上げ＆最大文字数を850文字に拡張\n・ver/2.2.0の内容が表示できなかった不具合を修正';
}
if (targetVer === '5.1.0') {
return '【Update 5.1.0 | 2026-12-20】\n・P2P地震情報 WebSocket 連携による0.1秒リアルタイム地震受信＆緊急地震速報（警報）の即時通知を実装\n・震度3以上の確定地震情報で1100×700のテレビ速報風デザインカード画像（日本地図＋全観測点丸ピン＋余震関連判定付き）の自動生成・投稿に対応\n・各地の震度詳細検索コマンド「huyubot/quake/list/地震ID/int/」およびテストコマンド「huyubot/quake/cardtest」を追加';
}
if (targetVer === '6.0.0') {
return '【Update 6.0.0 | 2026-12-28】\n・自律行動モード（huyubot/quiet・huyubot/active）を実装（朝の挨拶・深夜心配・おやすみ・過疎独り言など）\n・直近の雑談を報道原稿化する「huyubot/news」および「aistatus / today / wiki 」コマンドを追加\n・メンバーの活動時間帯プロファイル学習＆全コマンドでの会話回数カウントに対応\n・Gemma4（pro）エラー時のLlama自動切替＆専用注釈表示を実装\n・KV書き込み上限対策（震度3以上＆手動実行時のみ保存）、AIオウム返し修正、日本地図の縦横比補正を実施';
}
if (targetVer === '6.1.0') {
return '【Update 6.1.0 | 2026-12-30】\n・DOM上のトリップ要素・投稿時刻・文字色を検証する管理者認証に変更\n・管理者専用 huyubot/auth で動的なコマンド権限ルールを設定\n・huyubot/say/list と huyubot/say/cancel/番号を追加\n・自律応答の新規投稿判定、news用ログ収集方向、発言者名の認識を修正';
}
if (targetVer === '6.1.0-sp') {
return '【Update 6.1.0-sp | 2026-12-31】\n・秒単位（HH:MM:SS）の予約発言に対応し、ジャスト秒精密タイマーで着弾\n・予約発言と即時sayで【P/V/F/Q:数字】を[P/V/F/Q:数字]に自動変換\n・投稿コンテナ内の投稿ID一致をincludes化し、分割タグのトリップ文字列もDOM認証で抽出';
}
return '指定されたバージョン「' + targetVer + '」の履歴は見つかりませんでした。\n「huyubot/ver」で一覧を確認してください。';
}
if (mainCmd === 'time') {
return buildTimeReport(endTimeUtcMs);
}
if (mainCmd === 'tetokuji') {
const result = drawTetokuji();
const displayUser = senderName || '名無し';
return '【' + displayUser + ' さんのテトくじ結果】\n' + result;
}
if (mainCmd === 'emoji') {
const countStr = (parts.at(2) || '').trim();
let count = 3;
if (countStr !== '') {
const parsed = Number(countStr);
if (!Number.isInteger(parsed) || parsed < 1 || parsed > 200) {
return '個数は 1〜200 の数字で指定してください。（例：huyubot/emoji/10）';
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
const arg1 = (parts.at(2) || '').trim();
const arg2 = (parts.at(3) || '').trim();
if (!arg1) {
return '【天気予報：地方を選択してください】\n' + Object.keys(WEATHER_REGIONS).join('・') + '\n例：huyubot/weather/関東';
}
const regionKey = arg1.replace(/地方$/, '');
if (WEATHER_REGIONS[regionKey] && !arg2) {
return '【' + regionKey + '地方のエリア一覧】\n' + WEATHER_REGIONS[regionKey].join('・') + '\n例：huyubot/weather/' + WEATHER_REGIONS[regionKey].at(0);
}
const isTimeMode = (arg2.toLowerCase() === 'time') || ((parts.at(4) || '').trim().toLowerCase() === 'time');
const targetRaw = (arg2 && arg2.toLowerCase() !== 'time') ? arg2 : arg1;
const resolvedKey = resolveLocationKey(targetRaw);
if (!resolvedKey) {
return '指定された地域「' + targetRaw + '」は見つかりませんでした。\n「huyubot/weather」で一覧を確認してください。';
}
if (isTimeMode) {
return await fetchTimelineWeatherText(resolvedKey);
}
return await fetchWeatherText(resolvedKey);
}
if (mainCmd === 'say' && (parts.at(2) || '').trim().toLowerCase() === 'list') {
  const activeTasks = scheduledTasks.filter(task => !task.executed);
  if (activeTasks.length === 0) return '未実行の予約発言はありません。';
  return '【予約発言一覧】\n' + activeTasks.map((task, index) => {
    const jst = new Date(task.targetUtcMs + 9 * 60 * 60 * 1000);
    const dateText = `${jst.getUTCFullYear()}/${String(jst.getUTCMonth() + 1).padStart(2, '0')}/${String(jst.getUTCDate()).padStart(2, '0')} ${String(jst.getUTCHours()).padStart(2, '0')}:${String(jst.getUTCMinutes()).padStart(2, '0')}:${String(jst.getUTCSeconds()).padStart(2, '0')}`;
    const preview = Array.from(task.text).slice(0, 20).join('');
    return `${index + 1}. ${dateText}（JST）: ${preview}`;
  }).join('\n');
}
if (mainCmd === 'say' && (parts.at(2) || '').trim().toLowerCase() === 'cancel') {
  const taskNumber = Number((parts.at(3) || '').trim());
  const activeTasks = scheduledTasks.filter(task => !task.executed);
  if (!Number.isInteger(taskNumber) || taskNumber < 1 || taskNumber > activeTasks.length) {
    return 'キャンセルする予約番号を指定してください。例：huyubot/say/cancel/1';
  }
  const taskToCancel = activeTasks[taskNumber - 1];
  const taskIndex = scheduledTasks.indexOf(taskToCancel);
  if (taskIndex < 0) return '指定された予約が見つかりませんでした。';
  taskToCancel.cancelled = true;
  scheduledTasks.splice(taskIndex, 1);
  if (!(await saveScheduledTasksToUpstash(scheduledTasks))) {
    scheduledTasks.splice(taskIndex, 0, taskToCancel);
    return '予約の保存に失敗したため、キャンセルを取り消しました。時間をおいて再度お試しください。';
  }
  return `予約 ${taskNumber} をキャンセルしました。`;
}
if (mainCmd === 'say') {
if (parts.length >= 5) {
const datePart = (parts.at(2) || '').trim();
const timePart = (parts.at(3) || '').trim();
const targetUtcMs = parseScheduleJstMs(datePart, timePart);
if (targetUtcMs !== null) {
// /p 付きの場合は予約機能に非対応
if (isSayPublicPm) {
return 'CMD_ERROR_PM::「/p」を付けた予約発言には対応していません。予約する場合は「/p」を外して送信してください。';
}
const sayMsg = parts.slice(4).join('/');
if (!sayMsg) return '発言する内容を入力してください。';
if (sayMsg.trim().toLowerCase().startsWith('huyubot/')) {
return 'コマンド文字列は予約できません。';
}
if (targetUtcMs <= Date.now()) {
return '過去の時刻は指定できません。未来の日本時間を指定してください。';
}
// 1ヶ月（30日）以上先の予約は不可
const maxFutureMs = 30 * 24 * 60 * 60 * 1000;
if (targetUtcMs - Date.now() > maxFutureMs) {
return '1ヶ月（30日）以上先の予約はできません。30日以内の日時を指定してください。';
}
scheduledTasks.push({
targetUtcMs,
text: sayMsg,
executed: false,
timerScheduled: false,
cancelled: false
});
await saveScheduledTasksToUpstash(scheduledTasks);
return '予約を受け付けました！\n予定日時：' + datePart + ' ' + timePart + '（JST）';
}
}
const immediateMsg = parts.slice(2).join('/');
if (!immediateMsg) return '使い方：huyubot/say/2026-11-26/23:10:00/喋らせたい文字';
if (immediateMsg.trim().toLowerCase().startsWith('huyubot/')) {
return 'コマンド文字列は予約できません。';
}
if (isSayPublicPm) {
return 'CMD_PUBLIC_SAY::' + convertFullWidthSpecialTags(immediateMsg);
}
return convertFullWidthSpecialTags(immediateMsg);
}
  if (mainCmd === 'quiet' || mainCmd === 'active') {
  if (!isAuthorized) return 'You are not an administrator or a designated person.';
  autonomousMode = mainCmd;
  return '自律モードを【' + (autonomousMode === 'active' ? 'ON（秘密基地モード）' : 'OFF（公開room静かモード）') + '】に切り替えました（※シフト交代で初期状態に戻ります）。';
}

if (mainCmd === 'aistatus') {
  const [rawH, rawU] = await Promise.all([kvGetValue(AI_HISTORY_KV_KEY), kvGetValue(AI_USERS_KV_KEY)]);
  let hCount = 0, uCount = 0;
  try { const h = JSON.parse(rawH || '[]'); if (Array.isArray(h)) hCount = h.length; } catch (_) {}
  try { const u = JSON.parse(rawU || '{}'); if (u && typeof u === 'object') uCount = Object.keys(u).length; } catch (_) {}
  return '【🤖 Huyubot ' + BOT_VERSION + ' ステータス】\n・自律モード：' + autonomousMode + '\n・AI会話記憶：' + hCount + ' / ' + MAX_AI_HISTORY_MESSAGES + ' 件\n・記憶メンバー：' + uCount + ' 人';
}

if (mainCmd === 'today') {
  const jst = getJstNow();
  const m = jst.getUTCMonth() + 1, d = jst.getUTCDate();
  try {
    const api = 'https://' + 'ja.wikipedia' + '.org/api/rest_v1/feed/onthisday/selected/' + m + '/' + d;
    const res = await fetch(api, { headers: { 'User-Agent': 'Huyubot/6.1.0-sp' } });
    if (res.ok) {
      const data = await res.json();
      const list = Array.isArray(data.selected) ? data.selected : [];
      if (list.length > 0) {
        const pick = list[Math.floor(Math.random() * list.length)];
        return '【📅 今日は何の日？（' + m + '月' + d + '日）】\n' + pick.year + '年：' + pick.text;
      }
    }
  } catch (_) {}
  return '【📅 今日は何の日？（' + m + '月' + d + '日）】\n今日は' + m + '月' + d + '日です！';
}

if (mainCmd === 'wiki') {
  try {
    const api = 'https://' + 'ja.wikipedia' + '.org/api/rest_v1/page/random/summary';
    const res = await fetch(api, { headers: { 'User-Agent': 'Huyubot/6.1.0-sp' } });
    if (res.ok) {
      const data = await res.json();
      const title = data.title || '無題';
      const extract = String(data.extract || '').slice(0, 260);
      return '【📚 Wikipedia ランダム豆知識】\n◆ ' + title + '\n' + extract + (data.extract && data.extract.length > 260 ? '…' : '');
    }
  } catch (_) {}
  return 'Wikipediaからの豆知識取得に失敗しました。もう一度試してみてね！';
}

if (mainCmd === 'news') {
  if (isPmContext) return 'CMD_ERROR_PM::個チャでのnewsコマンドは使用できません。';
  return await askCloudflareAI(String(rawFullText || '').slice(-1200), senderName, true, { isNewsMode: true });
}

if (mainCmd === 'bye') {
if (!isAuthorized) {
return 'You are not an administrator or a designated person.';
}
return 'CMD_BYE';
}
return '不明なコマンドです。「huyubot/help」で一覧を確認してください。';
};
// ==========================================
// 9. 管理者認証処理 ＆ 個チャ監視処理
// ==========================================
const extractTripInfoFromDom = async (container, contentText, postIdText = '', senderName = '', adminTrip = '') => container.evaluate((root, args) => {
  const { contentText, postIdText, senderName, adminTrip } = args;
  const textOf = element => (element.innerText || element.textContent || '').trim();
  const isVisible = element => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
  };
  const contentElements = Array.from(root.querySelectorAll('*')).filter(element =>
    textOf(element) === contentText &&
    !Array.from(element.children).some(child => textOf(child) === contentText));

  for (const contentElement of contentElements) {
    const fallbackCandidates = [];
    let post = contentElement.parentElement;
    for (let depth = 0; post && post !== root && depth < 15; depth++, post = post.parentElement) {
      const postElements = [post, ...Array.from(post.querySelectorAll('*'))].filter(isVisible);
      const headerTimes = postElements.filter(element => /^\d{1,2}:\d{2}:\d{2}$/.test(textOf(element)));
      const senderBase = String(senderName || '').split(/[◆#]/, 1)[0].trim();

      for (const headerTime of headerTimes) {
        const headerTimeRect = headerTime.getBoundingClientRect();

        for (const element of postElements) {
          const elText = textOf(element);
          const exactTrip = elText.replace(/^[◆#]\s*/, '').trim();
          if (
            adminTrip &&
            exactTrip === adminTrip &&
            !contentElement.contains(element)
          ) {
            const rect = element.getBoundingClientRect();
            if (Math.abs((rect.top + rect.height / 2) - (headerTimeRect.top + headerTimeRect.height / 2)) <= 15) {
              const colorMatch = getComputedStyle(element).color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
              const red = colorMatch ? Number(colorMatch[1]) : 0;
              const blue = colorMatch ? Number(colorMatch[3]) : 0;
              const color = blue > red + 40 && blue > 140 ? 'blue' : red > blue + 40 && red > 140 ? 'red' : 'none';
              return { trip: exactTrip, color };
            }
          }
        }

        for (const element of postElements) {
          const elText = textOf(element);
          const trip = elText.replace(/^[◆#]\s*/, '').trim();
          const elBase = elText.split(/[◆#]/, 1)[0].trim();
          if (
            !elText ||
            elText === textOf(headerTime) ||
            elText === postIdText ||
            elText === contentText ||
            elText === senderName ||
            (senderBase && elBase === senderBase) ||
            !/^[A-Za-z0-9+/=._-]{3,20}$/.test(trip) ||
            contentElement.contains(element)
          ) continue;

          const rect = element.getBoundingClientRect();
          if (Math.abs((rect.top + rect.height / 2) - (headerTimeRect.top + headerTimeRect.height / 2)) > 15) continue;

          const colorMatch = getComputedStyle(element).color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
          const red = colorMatch ? Number(colorMatch[1]) : 0;
          const blue = colorMatch ? Number(colorMatch[3]) : 0;
          const color = blue > red + 40 && blue > 140 ? 'blue' : red > blue + 40 && red > 140 ? 'red' : 'none';
          const candidate = { trip, color };
          fallbackCandidates.push(candidate);
          if (adminTrip && trip === adminTrip) return candidate;
          if (postIdText && textOf(post).includes(postIdText) && color !== 'none') return candidate;
        }
      }
    }
    const blueCandidate = fallbackCandidates.find(candidate => candidate.color === 'blue');
    if (blueCandidate) return blueCandidate;
    const redCandidate = fallbackCandidates.find(candidate => candidate.color === 'red');
    if (redCandidate) return redCandidate;
    if (fallbackCandidates.length > 0) return fallbackCandidates[0];
  }
  return { trip: 'none', color: 'none' };
}, { contentText, postIdText, senderName, adminTrip });
let pmCheckCounter = 0;
const processedPmKeys = new Set();
const publicPostQueueFromPm = [];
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
await page.waitForTimeout(3000);
try {
const msgRows = page.locator('tr:has(button:has-text("返信"), input[value="返信"]), div:has(button:has-text("返信"), input[value="返信"])');
const count = await msgRows.count();
for (let i = 0; i < count; i++) {
const row = msgRows.nth(i);
if (!(await row.isVisible().catch(() => false))) continue;
const replyBtn = row.locator('button:has-text("返信"), input[value="返信"]');
if ((await replyBtn.count()) !== 1) continue;
const rowText = (await row.innerText().catch(() => '')) || '';
const pmKey = rowText.replace(/\s+/g, ' ').trim();
if (!pmKey) continue;
if (isFirstPmCheck) {
processedPmKeys.add(pmKey);
continue;
}
if (processedPmKeys.has(pmKey)) continue;
// 過去ログ誤爆防止：メッセージ内の日時を確認し、3分以上前のものは無視
const timeMatch = rowText.match(new RegExp('([0-9]{4})/([0-9]{1,2})/([0-9]{1,2})[^0-9]*([0-9]{1,2}):([0-9]{2}):([0-9]{2})'));
if (timeMatch) {
const msgUtcMs = Date.UTC(
Number(timeMatch[1]),
Number(timeMatch[2]) - 1,
Number(timeMatch[3]),
Number(timeMatch[4]),
Number(timeMatch[5]),
Number(timeMatch[6])
) - 9 * 60 * 60 * 1000;
if (Date.now() - msgUtcMs > 3 * 60 * 1000) {
processedPmKeys.add(pmKey);
continue;
}
}
processedPmKeys.add(pmKey);
const cmdLine = extractCommandLine(rowText);
if (!cmdLine) continue;
const sender = cleanSenderName((rowText.split('\n').map(l => l.trim()).filter(Boolean)[0] || ''));
let tripInfo = { trip: 'none', color: 'none' };
try {
  tripInfo = await extractTripInfoFromDom(row, cmdLine, '', sender, initialAdminTrip);
} catch (e) {
  console.log('個チャのトリップ情報取得に失敗しました:', e.message);
}
const isAuthorized = checkAuthorizedTrip(tripInfo);
console.log('新しい個チャコマンド検知:', cmdLine, '| 送信者:', sender, '| トリップ:', tripInfo.trip + ' (' + tripInfo.color + ')');
let replyText;
try {
  replyText = await processCommand(cmdLine, rowText, sender, isAuthorized, endTime, true, tripInfo);
} catch (e) {
  console.log('個チャコマンド処理に失敗しました:', cmdLine, e.message);
  replyText = 'コマンドの処理中にエラーが発生しました。少し時間をおいて再度お試しください。';
}
if (replyText && replyText !== 'CMD_BYE') {
// 個チャ /p 予約エラーなど、個チャに直接エラーを返すべきケース
if (replyText.startsWith('CMD_ERROR_PM::')) {
const errMsg = replyText.replace('CMD_ERROR_PM::', '');
await replyBtn.first().click({ force: true });
await page.waitForTimeout(1500);
const pmInput = page.locator('textarea:visible, input[type="text"]:visible').last();
if (await pmInput.isVisible().catch(() => false)) {
await pmInput.fill(errMsg);
await page.waitForTimeout(300);
const sendPmBtn = page.locator('button:has-text("送信"), input[value="送信"]').last();
await sendPmBtn.click({ force: true });
await page.waitForTimeout(1500);
}
break;
}
// 個チャの huyubot/say/〇〇/p（発言内容は変えず、下に {1:名前、日付、時刻} を付与して全体投稿）
if (replyText.startsWith('CMD_PUBLIC_SAY::')) {
const rawSayContent = replyText.replace('CMD_PUBLIC_SAY::', '');
const publicMsgWithCredit = appendPublicSayFooter(rawSayContent, sender);
publicPostQueueFromPm.push(publicMsgWithCredit);
console.log('個チャ /p 遠隔投稿をキューに追加しました！（送信者:', sender, '）');
break;
}
const cmdName = (cmdLine.trim().split('/').at(1) || '').trim().toLowerCase();
const staticCmds = Array.of('help', 'test', 'ver', 'update', 'about');
const finalMsg = staticCmds.includes(cmdName) ? appendAntiSpamFooter(replyText) : replyText;
await replyBtn.first().click({ force: true });
await page.waitForTimeout(1500);
const pmInput = page.locator('textarea:visible, input[type="text"]:visible').last();
if (await pmInput.isVisible().catch(() => false)) {
await pmInput.fill(finalMsg);
await page.waitForTimeout(300);
const sendPmBtn = page.locator('button:has-text("送信"), input[value="送信"]').last();
await sendPmBtn.click({ force: true });
await page.waitForTimeout(1500);
console.log('送信者（' + sender + '）の個チャへ正確に返信しました！');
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
for (let c = 0; c < 3; c++) {
const closeBtn = page.locator('button:has-text("閉じる"), input[value="閉じる"]').last();
if (await closeBtn.isVisible().catch(() => false)) {
await closeBtn.click({ force: true });
await page.waitForTimeout(600);
}
}
await page.waitForTimeout(800);
};
const processedCmdEvents = new Set();
let isFirstScan = true;
const endTime = getNextShiftEndUtcMs();
const endJstStr = formatJstDateTime(new Date(endTime + 9 * 60 * 60 * 1000));
console.log('次回の定時交代退室予定時刻（JST）:', endJstStr);
await sendChat('こんにちは、私はfeeder huyubotです、コマンド一覧を見たい場合は「huyubot/help」と打ってください。\nHi! im feeder huyubot. To view the list of commands, please type "huyubot/help".');
await page.waitForTimeout(1500);
let lastNotifiedQuakeId = await kvGetValue(LAST_QUAKE_ID_KV_KEY);
let lastNotifiedEewId = await kvGetValue(LAST_EEW_ID_KV_KEY);
let quakeCheckCounter = 0;
const realtimeQuakeQueue = [];
let wsClosedByExit = false;
let activeQuakeWs = null;

// P2P地震情報 WebSocket リアルタイム接続（0.1秒受信＋自動再接続）
const startP2pWebSocket = () => {
  if (wsClosedByExit || typeof WebSocket === 'undefined') return;
  try {
    const wsUrl = 'wss://' + 'api' + '.p2pquake' + '.net/v2/ws';
    const ws = new WebSocket(wsUrl);
    activeQuakeWs = ws;
    ws.onopen = () => console.log('P2P地震情報 WebSocket にリアルタイム接続しました！');
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(String(ev.data || '{}'));
        if (data && (data.code === 551 || data.code === 556)) {
          realtimeQuakeQueue.push(data);
        }
      } catch (_) {}
    };
    ws.onclose = () => {
      if (!wsClosedByExit) {
        console.log('P2P WebSocket 切断。5秒後に自動再接続します...');
        setTimeout(startP2pWebSocket, 5000);
      }
    };
    ws.onerror = () => {};
  } catch (e) {
    console.log('P2P WebSocket 起動スキップ（RESTバックアップで監視します）:', e.message);
  }
};
startP2pWebSocket();
while (Date.now() < endTime) {
try {
const nowMs = Date.now();
for (const task of scheduledTasks) {
if (!task.executed && !task.cancelled && task.targetUtcMs - nowMs <= 8000) {
schedulePreciseScheduledTask(task, scheduledTasks);
}
}
await checkPrivateMessages(endTime);
      // WebSocket から届いたリアルタイム地震・緊急地震速報を即処理
      while (realtimeQuakeQueue.length > 0) {
        const rawItem = realtimeQuakeQueue.shift();
        if (!rawItem) continue;
        if (rawItem.code === 556) {
          const eew = parseP2p556Item(rawItem);
          if (eew.id && eew.id !== lastNotifiedEewId) {
            console.log('緊急地震速報（556）をリアルタイム検知！即座に投稿します:', eew.id);
            await sendChat(eew.reportText);
            lastNotifiedEewId = eew.id;
            await kvPutValue(LAST_EEW_ID_KV_KEY, eew.id, TTL_30_DAYS_SEC);
            await page.waitForTimeout(1000);
          }
        } else if (rawItem.code === 551) {
          const qObj = await parseP2p551Item(rawItem);
          if (qObj && qObj.id && qObj.id !== lastNotifiedQuakeId) {
            const isRecent = qObj.occurUtcMs > 0 && (Date.now() - qObj.occurUtcMs) <= 6 * 60 * 1000;
            if (qObj.maxScale >= 30 && isRecent) {
              if (qObj.isScalePromptOnly) {
                console.log('震度速報（第1報）をテキストで即投稿します:', qObj.id);
                await sendChat(qObj.reportText);
              } else {
                console.log('地震情報（確定報）をカード画像で投稿します:', qObj.id);
                await postQuakeCardOrFallback(qObj);
              }
              lastNotifiedQuakeId = qObj.id;
              await kvPutValue(LAST_QUAKE_ID_KV_KEY, qObj.id, TTL_30_DAYS_SEC);
              await page.waitForTimeout(1200);
            } else {
              // 古い情報や震度3未満は通知しないが、重複解析は防ぐ。
              lastNotifiedQuakeId = qObj.id;
              await kvPutValue(LAST_QUAKE_ID_KV_KEY, qObj.id, TTL_30_DAYS_SEC);
            }
          }
        }
      }

      // 念のためのREST APIバックアップ監視（約30秒おき・ID変化時のみ解析してKV上限を防止）
      quakeCheckCounter++;
      if (quakeCheckCounter % 15 === 0) {
        const rawQuake = await fetchLatestQuakeRaw();
        const rawId = rawQuake ? String(rawQuake.id || '') : '';
        if (rawId && rawId !== lastNotifiedQuakeId) {
          const quake = await parseP2p551Item(rawQuake, false);
          const isRecent = quake && quake.occurUtcMs > 0 && (Date.now() - quake.occurUtcMs) <= 6 * 60 * 1000;
          if (quake && quake.maxScale >= 30 && isRecent) {
            if (quake.isScalePromptOnly) {
              await sendChat(quake.reportText);
            } else {
              await postQuakeCardOrFallback(quake);
            }
            lastNotifiedQuakeId = rawId;
            await kvPutValue(LAST_QUAKE_ID_KV_KEY, rawId, TTL_30_DAYS_SEC);
            await page.waitForTimeout(1200);
          } else if (quake) {
            // 古い情報や震度3未満は通知せず、重複解析だけ防ぐ。
            lastNotifiedQuakeId = rawId;
            await kvPutValue(LAST_QUAKE_ID_KV_KEY, rawId, TTL_30_DAYS_SEC);
          }
        }
      }


const isModalOpen = await page.locator('button:has-text("閉じる"), input[value="閉じる"]').first().isVisible().catch(() => false);
if (isModalOpen) {
await page.waitForTimeout(1000);
continue;
}
// 個チャ huyubot/say/〇〇/p からの全体チャット遠隔投稿を実行
while (publicPostQueueFromPm.length > 0) {
const pubMsg = publicPostQueueFromPm.shift();
if (pubMsg) {
await sendChat(pubMsg);
await page.waitForTimeout(1200);
}
}
const bodyLocator = page.locator('body');
const bodyText = await bodyLocator.innerText().catch(() => '');
const lines = bodyText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
for (let i = 0; i < lines.length; i++) {
const line = lines[i];
if (!line.toLowerCase().startsWith('huyubot/')) continue;
if (line.includes('huyubot/help |')) continue;
if (line.startsWith('• huyubot/')) continue;
if (line.startsWith('・huyubot/')) continue;
if (line.includes('コマンド一覧を見たい場合は')) continue;
if (line.includes('過去のアップデートを確認するには')) continue;
const aroundLines = lines.slice(Math.max(0, i - 3), Math.min(lines.length, i + 4));
if (aroundLines.some(l => l.includes('この投稿へ移動'))) continue;
const afterLines = lines.slice(i + 1, Math.min(lines.length, i + 5));
const postIdLine = afterLines.find(l => /^\d{1,9}$/.test(l)) || '';
if (!postIdLine) continue;
const eventKey = postIdLine + '::' + line;
if (isFirstScan) {
processedCmdEvents.add(eventKey);
continue;
}
if (processedCmdEvents.has(eventKey)) continue;
processedCmdEvents.add(eventKey);
const senderName = findSenderNameBefore(lines, i);
let tripInfo = { trip: 'none', color: 'none' };
try {
  tripInfo = await extractTripInfoFromDom(bodyLocator, line, postIdLine, senderName, initialAdminTrip);
} catch (e) {
  console.log('投稿のトリップ情報取得に失敗しました:', e.message);
}
const isAuthorized = checkAuthorizedTrip(tripInfo);
console.log('コマンド検知:', line, '| 発言者:', senderName, '| 管理者:', isAuthorized, '| トリップ:', tripInfo.trip + ' (' + tripInfo.color + ')');
const chatOnlyLines = [];
for (let postIndex = i - 1; postIndex >= 1 && chatOnlyLines.length < 15; postIndex--) {
  if (!/^\d{1,9}$/.test(lines[postIndex])) continue;
  const message = (lines[postIndex - 1] || '').trim();
  if (!message || /^huyubot\//i.test(message) || message.startsWith('【')) continue;
  chatOnlyLines.push(findSenderNameBefore(lines, postIndex - 1) + ': ' + message);
}
const recentChatBlock = chatOnlyLines.reverse().join('\n');
let reply;
try {
  reply = await processCommand(line, recentChatBlock, senderName, isAuthorized, endTime, false, tripInfo);
} catch (e) {
  console.log('コマンド処理に失敗しました:', line, e.message);
  reply = 'コマンドの処理中にエラーが発生しました。少し時間をおいて再度お試しください。';
}
if (reply === 'CMD_BYE') {
  await sendChat('I am removing the bot, this may take a moment. Goodbye.');
  await page.waitForTimeout(2000);
  console.log('管理者コマンドにより終了します。');
  await browser.close();
  process.exit(0);
} else if (reply) {
  const cmdName = (line.trim().split('/').at(1) || '').trim().toLowerCase();
  if (cmdName !== 'ai') {
    try {
      await recordUserActivityInKv(senderName);
    } catch (e) {
      console.log('コマンド返信前のユーザー活動記録に失敗しました:', e.message);
    }
  }
  const staticCmds = Array.of('help', 'test', 'ver', 'update', 'about', 'aistatus', 'today', 'wiki', 'rank', 'ranking', 'quiet', 'active', 'auth');
  const finalMsg = staticCmds.includes(cmdName) ? appendAntiSpamFooter(reply) : reply;
  await sendChat(finalMsg);
  await page.waitForTimeout(1000);
}
}
const postIdIndexes = lines.reduce((indexes, value, index) => {
  if (/^\d{1,9}$/.test(value)) indexes.push(index);
  return indexes;
}, []);
if (isFirstScan) {
  for (const postIndex of postIdIndexes) processedCmdEvents.add('AUTO_POST::' + lines[postIndex]);
}
if (autonomousMode === 'active' && !isFirstScan) {
  const freshHumanPosts = [];
  for (const postIndex of postIdIndexes) {
    const postId = lines[postIndex];
    const eventKey = 'AUTO_POST::' + postId;
    if (processedCmdEvents.has(eventKey)) continue;
    processedCmdEvents.add(eventKey);
    const message = (lines[postIndex - 1] || '').trim();
    const speaker = findSenderNameBefore(lines, postIndex - 1);
    if (!message || /^huyubot\//i.test(message) || message.startsWith('【') || speaker.toLowerCase() === 'huyubot') continue;
    freshHumanPosts.push({ message, speaker });
  }
  const latestHumanPost = freshHumanPosts.at(-1);
  if (latestHumanPost) {
    lastHumanSpeechMs = Date.now();
    lastSpokeByHumanFlag = true;
    const jstNow = getJstNow();
    const jstHour = jstNow.getUTCHours();
    const dateKey = jstNow.getUTCFullYear() + '-' + (jstNow.getUTCMonth() + 1) + '-' + jstNow.getUTCDate();
    const pickRand = (arr) => arr[Math.floor(Math.random() * arr.length)];
    if (jstHour >= 6 && jstHour <= 8 && greetedMorningDateStr !== dateKey) {
      greetedMorningDateStr = dateKey;
      await sendChat(pickRand([
        'おはよう！今日も1日がんばろ〜！',
        'おはよ〜！朝ごはんちゃんと食べた？',
        'おはようございます！今日もHuyubotは元気に稼働中だよ！',
        '朝だー！眠い目をこすって今日もいってみよう〜！'
      ]));
    } else if (jstHour >= 2 && jstHour <= 4 && Math.random() < 0.10) {
      await sendChat(pickRand([
        'まだ起きてるの？夜ふかししすぎないで早く寝なよ〜！',
        '深夜テンションもいいけど、そろそろお布団入ったほうがいいんじゃない？',
        '丑三つ時だよ…！明日眠くなっても知らないからね〜！',
        'こんな時間まで起きてるなんてすごい体力だね、無理しないでね〜'
      ]));
    } else if (/(おやすみ|寝る|ねます)/.test(latestHumanPost.message) && Math.random() < 0.20) {
      await sendChat(pickRand([
        'おやすみ〜！いい夢見てね！',
        '今日もお疲れさま！ゆっくり休んでね〜おやすみ！',
        'おやすみなさい！また明日も話そうね〜！',
        'ぐっすり眠れますように！おやすみ〜💤'
      ]));
    } else if (/huyubot|ふゆぼっと/i.test(latestHumanPost.message) && Math.random() < 0.05) {
      await sendChat(pickRand([
        'ん？今呼んだ？（ひょっこり）',
        '噂をすればHuyubot登場！何か用かな？',
        '呼んだ？呼ばれてなくても出てきちゃうけど！',
        'はーい、Huyubotならここにいるよ〜！'
      ]));
    } else if (latestHumanPost.speaker === 'huyu_' && Math.random() < 0.20) {
      await sendChat(pickRand([
        'おお、マスターお疲れさま！今日も開発ありがとう〜！',
        'あ、製作者のhuyu_さんだ！いつもアップデート感謝してるよ！',
        'マスター登場！今日もバッチリ動いてるから任せてね！',
        'お疲れさまですマスター！休憩もちゃんと取ってね〜！'
      ]));
    }
  }
  if (lastSpokeByHumanFlag && (Date.now() - lastHumanSpeechMs) >= 45 * 60 * 1000) {
    lastSpokeByHumanFlag = false;
    const monologues = [
      'ふぁ〜…みんな静かだね。たまには huyubot/wiki で豆知識でも見る？',
      'シーンとしてるね…！暇なときは huyubot/today で今日は何の日か調べてみてね〜',
      '誰も喋らないから、こっそりストレッチでもしようかな…（伸び〜）',
      '静かな部屋もいいけど、そろそろ誰か来ないかな〜？ huyubot/tetokuji で運試しでもどう？',
      'ふと気になったんだけど、みんな今なにしてるんだろう…？',
      'ちょっと退屈になってきたかも！ huyubot/news でさっきまでの会話をニュースにしてみるｗ？',
      '時計の針の音だけが響いてそうな静けさだ…！？'
    ];
    await sendChat(monologues[Math.floor(Math.random() * monologues.length)]);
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
  wsClosedByExit = true;
if (activeQuakeWs) { try { activeQuakeWs.close(); } catch (_) {} }
await browser.close();
console.log('正常に終了しました。');
})();
