// 表示言語 (15 言語)。文言は js/lang/<言語>.js に分けてある。
// 端末の言語で自動で選び、タイトル画面で切り替えられる (Web 版は URL の ?lang= でも選べる)
// 構成は JET STRIKE と同じ: data-i18n (文字) / data-i18n-html (タグを含む) / data-i18n-href (リンク先)
import ja from './lang/ja.js';
import en from './lang/en.js';
import es from './lang/es.js';
import pt from './lang/pt.js';
import de from './lang/de.js';
import fr from './lang/fr.js';
import it from './lang/it.js';
import ko from './lang/ko.js';
import zh from './lang/zh.js';
import id from './lang/id.js';
import ru from './lang/ru.js';
import vi from './lang/vi.js';
import tr from './lang/tr.js';
import th from './lang/th.js';
import ar from './lang/ar.js';

const dict = { ja, en, es, pt, de, fr, it, ko, zh, id, ru, vi, tr, th, ar };
// 言語の選択リストに出す名前 (その言語での名前)
export const LANGS = [
  ['ja', '日本語'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'], ['fr', 'Français'],
  ['it', 'Italiano'], ['ko', '한국어'], ['zh', '繁體中文'], ['id', 'Bahasa Indonesia'], ['ru', 'Русский'],
  ['vi', 'Tiếng Việt'], ['tr', 'Türkçe'], ['th', 'ไทย'], ['ar', 'العربية'],
];
const RTL = new Set(['ar']);

// 沿線の名所・川・トンネル・海の英語名 (日本語名 → 英語名)
const NAMES_EN = {
  // 名所
  '東京タワー': 'Tokyo Tower', '池上本門寺': 'Ikegami Honmonji Temple', '横浜ランドマークタワー': 'Yokohama Landmark Tower',
  '小田原城': 'Odawara Castle', '箱根山': 'Mt. Hakone', '愛鷹山': 'Mt. Ashitaka', '富士山': 'Mt. Fuji', '清見寺': 'Seikenji Temple',
  '浜松城': 'Hamamatsu Castle', '浜名湖': 'Lake Hamana', '豊川稲荷': 'Toyokawa Inari', '名古屋城': 'Nagoya Castle',
  '岐阜城（金華山）': 'Gifu Castle (Mt. Kinka)', '昼飯大塚古墳': 'Hirui Otsuka Kofun (burial mound)', '伊吹山': 'Mt. Ibuki',
  '彦根城': 'Hikone Castle', '三上山（近江富士）': 'Mt. Mikami (Omi Fuji)', '京都タワー': 'Kyoto Tower',
  '東寺 五重塔': 'Toji Five-Story Pagoda', '今城塚古墳': 'Imashirozuka Kofun (burial mound)',
  '太田茶臼山古墳': 'Ota Chausuyama Kofun (burial mound)', '姫路城': 'Himeji Castle', '両宮山古墳': 'Ryoguzan Kofun (burial mound)',
  '岡山城': 'Okayama Castle', '造山古墳': 'Tsukuriyama Kofun (burial mound)', '作山古墳': 'Tsukuriyama (Sakuzan) Kofun (burial mound)',
  '備中国分寺 五重塔': 'Bitchu Kokubunji Five-Story Pagoda', '福山城': 'Fukuyama Castle', '広島城': 'Hiroshima Castle', '小倉城': 'Kokura Castle',
  // 川
  '多摩川': 'Tama River', '相模川': 'Sagami River', '酒匂川': 'Sakawa River', '富士川': 'Fuji River', '安倍川': 'Abe River',
  '大井川': 'Oi River', '天竜川': 'Tenryu River', '豊川': 'Toyo River', '矢作川': 'Yahagi River', '庄内川': 'Shonai River',
  '木曽川': 'Kiso River', '長良川': 'Nagara River', '揖斐川': 'Ibi River', '瀬田川': 'Seta River', '鴨川': 'Kamo River',
  '桂川': 'Katsura River', '淀川': 'Yodo River', '神崎川': 'Kanzaki River', '武庫川': 'Muko River', '加古川': 'Kako River',
  '揖保川': 'Ibo River', '千種川': 'Chikusa River', '吉井川': 'Yoshii River', '旭川': 'Asahi River', '高梁川': 'Takahashi River',
  '芦田川': 'Ashida River', '沼田川': 'Nuta River', '太田川': 'Ota River', '錦川': 'Nishiki River', '佐波川': 'Saba River',
  '椹野川': 'Fushino River', '厚狭川': 'Asa River', '紫川': 'Murasaki River', '遠賀川': 'Onga River', '多々良川': 'Tatara River',
  // トンネル
  '石橋山トンネル': 'Ishibashiyama Tunnel', '南郷山トンネル': 'Nangozan Tunnel', '根府川トンネル': 'Nebukawa Tunnel',
  '泉越トンネル': 'Izumigoe Tunnel', '新丹那トンネル': 'Shin-Tanna Tunnel', '薩埵トンネル': 'Satta Tunnel',
  '日本坂トンネル': 'Nihonzaka Tunnel', '牧之原トンネル': 'Makinohara Tunnel', '小夜の中山トンネル': 'Sayo-no-Nakayama Tunnel',
  '音羽山トンネル': 'Otowayama Tunnel', '東山トンネル': 'Higashiyama Tunnel', '六甲トンネル': 'Rokko Tunnel',
  '神戸トンネル': 'Kobe Tunnel', '帆坂トンネル': 'Hosaka Tunnel', '船坂トンネル': 'Funasaka Tunnel', '備前トンネル': 'Bizen Tunnel',
  '尾道トンネル': 'Onomichi Tunnel', '三原トンネル': 'Mihara Tunnel', '竹原トンネル': 'Takehara Tunnel',
  '八本松トンネル': 'Hachihonmatsu Tunnel', '安芸トンネル': 'Aki Tunnel', '五日市トンネル': 'Itsukaichi Tunnel',
  '大竹トンネル': 'Otake Tunnel', '岩国トンネル': 'Iwakuni Tunnel', '欽明路トンネル': 'Kinmeiji Tunnel', '周防トンネル': 'Suo Tunnel',
  '戸田トンネル': 'Heta Tunnel', '福川トンネル': 'Fukugawa Tunnel', '富海トンネル': 'Tonomi Tunnel', '小郡トンネル': 'Ogori Tunnel',
  '石原トンネル': 'Ishihara Tunnel', '新関門トンネル': 'Shin-Kanmon Tunnel', '北九州トンネル': 'Kitakyushu Tunnel',
  '古賀トンネル': 'Koga Tunnel', '福岡トンネル': 'Fukuoka Tunnel',
  // 海
  '相模湾': 'Sagami Bay', '駿河湾': 'Suruga Bay', '遠州灘': 'Enshu-nada Sea', '瀬戸内海': 'Seto Inland Sea',
  '徳山湾': 'Tokuyama Bay', '周防灘': 'Suo-nada Sea',
};

const STORE_KEY = 'bousou_lang';
// 端末の言語 (例: zh-Hant-TW, pt-BR, in) を、このゲームの言語に合わせる
function pickLang(code) {
  if (!code) return null;
  const c = String(code).toLowerCase();
  if (c === 'in' || c.startsWith('in-')) return 'id';
  if (c.startsWith('zh')) return 'zh';
  const base = c.split(/[-_]/)[0];
  return dict[base] ? base : null;
}
let saved = null;
try { saved = localStorage.getItem(STORE_KEY); } catch (e) { /* 保存不可 */ }
const deviceLangs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']);
let lang = dict[saved] ? saved : (deviceLangs.map(pickLang).find(Boolean) || 'en');
// web-only:start
{
  const q = pickLang(new URLSearchParams(location.search).get('lang'));
  if (q) lang = q;
}
// web-only:end
const listeners = [];

// t('crash.sub', { n: 2, v: 450 })
export function t(key, vars) {
  let s = dict[lang][key];
  if (s === undefined) s = dict.en[key];
  if (s === undefined) s = dict.ja[key];
  if (s === undefined) return key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s;
}

// 繁体字中国語: 日本の地名は漢字のまま、字体だけ繁体字にする (カタカナの語は言い換える)
const ZH_CHARS = { 浜: '濱', 横: '橫', 豊: '豐', 広: '廣', 徳: '德', 国: '國', 関: '關', 静: '靜', 姫: '姬', 湾: '灣',
  芸: '藝', 戸: '戶', 両: '兩', 彦: '彥', 昼: '晝', 狭: '狹', 稲: '稻', 鉄: '鐵', 県: '縣', 沢: '澤', 黒: '黑', 塩: '鹽', 駅: '站' };
const ZH_WORDS = { '東京タワー': '東京鐵塔', '京都タワー': '京都塔', '横浜ランドマークタワー': '橫濱地標大廈' };
function toZh(ja) {
  if (ZH_WORDS[ja]) return ZH_WORDS[ja];
  return ja.replace(/トンネル/g, '隧道').replace(/の/g, '之').replace(/[\s\S]/g, (c) => ZH_CHARS[c] || c);
}
// ローマ字の言語: 英語名の「〜 River」「〜 Castle」などを、その言語の言い方にする
const KIND = {
  es: { river: 'Río {n}', tunnel: 'Túnel {n}', castle: 'Castillo de {n}', mt: 'Monte {n}', lake: 'Lago {n}', bay: 'Bahía de {n}', sea: 'Mar de {n}', tower: 'Torre de {n}', kofun: 'Túmulo {n}', temple: 'Templo {n}', pagoda: 'Pagoda de cinco pisos de {n}', inland: 'Mar Interior de Seto', burial: 'túmulo' },
  pt: { river: 'Rio {n}', tunnel: 'Túnel {n}', castle: 'Castelo de {n}', mt: 'Monte {n}', lake: 'Lago {n}', bay: 'Baía de {n}', sea: 'Mar de {n}', tower: 'Torre de {n}', kofun: 'Túmulo {n}', temple: 'Templo {n}', pagoda: 'Pagode de cinco andares de {n}', inland: 'Mar Interior de Seto', burial: 'túmulo' },
  de: { river: 'Fluss {n}', tunnel: '{n}-Tunnel', castle: 'Burg {n}', mt: 'Berg {n}', lake: '{n}-See', bay: 'Bucht von {n}', sea: 'Meer {n}', tower: '{n} Tower', kofun: 'Hügelgrab {n}', temple: 'Tempel {n}', pagoda: 'Fünfstöckige Pagode {n}', inland: 'Seto-Inlandsee', burial: 'Hügelgrab' },
  fr: { river: 'Rivière {n}', tunnel: 'Tunnel de {n}', castle: 'Château de {n}', mt: 'Mont {n}', lake: 'Lac {n}', bay: 'Baie de {n}', sea: 'Mer de {n}', tower: 'Tour de {n}', kofun: 'Kofun {n}', temple: 'Temple {n}', pagoda: 'Pagode à cinq étages de {n}', inland: 'Mer intérieure de Seto', burial: 'tumulus' },
  it: { river: 'Fiume {n}', tunnel: 'Galleria {n}', castle: 'Castello di {n}', mt: 'Monte {n}', lake: 'Lago {n}', bay: 'Baia di {n}', sea: 'Mare di {n}', tower: 'Torre di {n}', kofun: 'Kofun {n}', temple: 'Tempio {n}', pagoda: 'Pagoda a cinque piani di {n}', inland: 'Mare interno di Seto', burial: 'tumulo' },
  id: { river: 'Sungai {n}', tunnel: 'Terowongan {n}', castle: 'Kastel {n}', mt: 'Gunung {n}', lake: 'Danau {n}', bay: 'Teluk {n}', sea: 'Laut {n}', tower: 'Menara {n}', kofun: 'Kofun {n}', temple: 'Kuil {n}', pagoda: 'Pagoda lima tingkat {n}', inland: 'Laut Pedalaman Seto', burial: 'gundukan makam' },
  vi: { river: 'Sông {n}', tunnel: 'Đường hầm {n}', castle: 'Lâu đài {n}', mt: 'Núi {n}', lake: 'Hồ {n}', bay: 'Vịnh {n}', sea: 'Biển {n}', tower: 'Tháp {n}', kofun: 'Gò mộ cổ {n}', temple: 'Chùa {n}', pagoda: 'Tháp năm tầng {n}', inland: 'Biển nội địa Seto', burial: 'gò mộ cổ' },
  tr: { river: '{n} Nehri', tunnel: '{n} Tüneli', castle: '{n} Kalesi', mt: '{n} Dağı', lake: '{n} Gölü', bay: '{n} Körfezi', sea: '{n} Denizi', tower: '{n} Kulesi', kofun: '{n} Höyüğü', temple: '{n} Tapınağı', pagoda: '{n} Beş Katlı Pagodası', inland: 'Seto İç Denizi', burial: 'höyük' },
};
const SPECIAL = { vi: { 'Mt. Fuji': 'Núi Phú Sĩ', 'Fuji River': 'Sông Fuji' } };
function localize(en, k) {
  if (SPECIAL[lang] && SPECIAL[lang][en]) return SPECIAL[lang][en];
  if (en === 'Seto Inland Sea') return k.inland;
  if (en === 'Yokohama Landmark Tower' || en === 'Toyokawa Inari') return en;
  let m = en.match(/^(.*?) \((.*)\)$/); // 「〜 (別名)」は両方を言い換える
  if (m && !/burial mound/.test(m[2])) return `${localize(m[1], k)} (${localize(m[2], k)})`;
  const f = (tpl, n) => tpl.replace('{n}', n);
  if ((m = en.match(/^(.*) Kofun \(burial mound\)$/))) return f(k.kofun, m[1]);
  if ((m = en.match(/^(.*) River$/))) return f(k.river, m[1]);
  if ((m = en.match(/^(.*) Tunnel$/))) return f(k.tunnel, m[1]);
  if ((m = en.match(/^(.*) Castle$/))) return f(k.castle, m[1]);
  if ((m = en.match(/^Mt\. (.*)$/))) return f(k.mt, m[1]);
  if ((m = en.match(/^Lake (.*)$/))) return f(k.lake, m[1]);
  if ((m = en.match(/^(.*) Bay$/))) return f(k.bay, m[1]);
  if ((m = en.match(/^(.*) Sea$/))) return f(k.sea, m[1]);
  if ((m = en.match(/^(.*) Tower$/))) return f(k.tower, m[1]);
  if ((m = en.match(/^(.*) Five-Story Pagoda$/))) return f(k.pagoda, m[1]);
  if ((m = en.match(/^(.*) Temple$/))) return f(k.temple, m[1]);
  return en;
}
// 名所・川・トンネルなどの名前を表示言語で返す
// 日本語はそのまま、繁体字中国語は漢字、それ以外は英語の名前 (ローマ字の言語は「川」「城」などを訳す)
export function nameOf(jaName) {
  if (lang === 'ja') return jaName;
  if (lang === 'zh') return toZh(jaName);
  const en = NAMES_EN[jaName] || jaName;
  return KIND[lang] ? localize(en, KIND[lang]) : en;
}
// 駅名 (route-data の駅オブジェクト)
export function stationName(s) {
  if (lang === 'ja') return s.name;
  if (lang === 'zh') return toZh(s.name);
  return s.en;
}
// テロップの小さい字に出す、もう一つの表記 (日本語のときはローマ字、それ以外は日本語)
export function altName(s) {
  return lang === 'ja' ? s.en : s.name;
}

export function apply() {
  document.documentElement.lang = lang === 'zh' ? 'zh-TW' : lang;
  document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';
  document.title = t('doc.title');
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  document.querySelectorAll('[data-i18n-href]').forEach((el) => { el.href = t(el.dataset.i18nHref); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  const ln = LANGS.find(([c]) => c === lang);
  document.querySelectorAll('[data-langname]').forEach((el) => { el.textContent = ln ? ln[1] : lang; });
}

export function setLang(l) {
  if (!dict[l] || l === lang) return;
  lang = l;
  try { localStorage.setItem(STORE_KEY, l); } catch (e) { /* 保存不可 */ }
  apply();
  listeners.forEach((f) => f(l));
}

export const getLang = () => lang;
export function onLangChange(f) { listeners.push(f); }
