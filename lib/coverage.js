// محرك اقتراح الخدمات حسب اسم الروم — بيستخدم في تبويب «🔍 فحص الرومات».
// الفكرة: الروم اللي من غير أي خدمة مفعّلة بنقترح لها خدمات مناسبة من اسمها،
// وصاحب السيرفر يراجع الاقتراح ويعدّله قبل التفعيل.
import { ALL } from './services';

// خريطة كلمات مفتاحية (عربي + إنجليزي) -> خدمات مقترحة.
// الاسم بيتنضّف الأول (تشكيل/همزات/إيموجي/فواصل) وبعدين بنقارن كلمة كلمة.
const KEYWORD_MAP = [
  { keys: ['music', 'ميوزك', 'موسيقي', 'اغاني', 'راديو', 'طرب', 'نغم', 'songs', 'radio', 'dj'], services: ['music'] },
  { keys: ['ميمز', 'memes', 'ضحك', 'ترفيه', 'fun', 'كوميدي', 'نكت'], services: ['fun'] },
  { keys: ['العاب', 'games', 'gaming', 'قيمنق', 'جيمينج', 'لعب', 'بطولات', 'among'], services: ['fun'] },
  { keys: ['قران', 'quran', 'اذكار', 'اسلامي', 'islamic', 'ديني', 'اذان', 'reels'], services: ['levels', 'utility'] },
  { keys: ['دعم', 'support', 'مساعده', 'help', 'تذاكر', 'tickets', 'شكاوي', 'تحقق', 'verification', 'verify'], services: ['utility'] },
  { keys: ['صور', 'media', 'ميديا', 'فيديو', 'videos', 'انمي', 'anime'], services: ['fun', 'economy'] },
  { keys: ['شات', 'عام', 'دردشه', 'chat', 'general', 'سوالف', 'نقاش', 'كلام'], services: ['economy', 'levels', 'fun'] },
  { keys: ['اعلانات', 'announcements', 'اخبار', 'news', 'تحديثات', 'updates'], services: ['utility'] },
  { keys: ['ترحيب', 'welcome', 'اهلا'], services: ['utility', 'levels'] },
  { keys: ['سجلات', 'سجل', 'logs', 'log', 'اداره', 'admin', 'مشرفين', 'staff', 'ادمن'], services: ['automod', 'utility'] },
  { keys: ['متجر', 'shop', 'بيع', 'شراء', 'نقاط', 'كوينز', 'coins'], services: ['economy'] },
  { keys: ['مسابقات', 'giveaways', 'giveaway', 'سحوبات', 'جوائز', 'هدايا'], services: ['fun', 'economy'] },
];

export function normalizeChanName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, '') // التشكيل وعلامات التجويد
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ') // الإيموجي والفواصل (- _ • …) -> مسافة
    .trim();
}

// بيرجع { services: [...], general: bool } — general=true يعني مفيش كلمة
// مفتاحية اتعرفت فبنقترح كل الخدمات وعلى صاحب السيرفر يراجع.
export function suggestServices(name) {
  const tokens = normalizeChanName(name).split(' ').filter(Boolean)
    .flatMap((t) => (t.startsWith('ال') && t.length > 3 ? [t, t.slice(2)] : [t])); // «الأغاني» تتقارن كمان بصيغة «اغاني»
  const found = new Set();
  for (const g of KEYWORD_MAP) {
    const hit = g.keys.some((k) => tokens.some((t) => t === k || (k.length >= 3 && t.startsWith(k))));
    if (hit) g.services.forEach((s) => found.add(s));
  }
  if (!found.size) return { services: [...ALL], general: true };
  return { services: ALL.filter((s) => found.has(s)), general: false };
}
