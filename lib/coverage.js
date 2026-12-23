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

// ===== اقتراح «خدمة مستقلة» للروم حسب اسمها =====
// البُعد التاني من الفحص: الروم دي «بتاعة» خدمة بعينها ولا لأ (روم الترحيب مربوطة
// بخدمة الترحيب، روم المغادرة بخدمة المغادرة...). الاقتراح هنا هدفه خدمة واحدة
// بعينها مش مجموعة خدمات بوابة.
// mode=bind: الهدف حقل روم/كاتيجوري واحد في خدمة — بيتربط من الصفحة دي على طول
//   من نفس مسار حفظ إعدادات الخدمة.
// mode=link: الهدف معقّد (قوائم/لوحات/جداول) — بنعرض رابط لصفحة الخدمة بدل زر ربط.
// kinds: أنواع الرومات اللي الاقتراح ينطبق عليها (0 نصية، 5 إعلانات، 2 صوتية، 4 كاتيجوري).
export const BIND_TARGETS = {
  welcome: { service: 'welcome', field: 'welcome_channel', mode: 'bind', kinds: [0, 5], label: '👋 الترحيب', serviceLabel: '👋 الترحيب والمغادرة', fieldLabel: 'روم الترحيب' },
  leave: { service: 'welcome', field: 'leave_channel', mode: 'bind', kinds: [0, 5], label: '🚪 المغادرة', serviceLabel: '👋 الترحيب والمغادرة', fieldLabel: 'روم المغادرة' },
  tickets: { service: 'tickets', mode: 'link', kinds: [0, 5, 4], label: '🎫 التذاكر', serviceLabel: '🎫 التذاكر', fieldLabel: '' },
  reports: { service: 'reports', field: 'review_channel', mode: 'bind', kinds: [0, 5], label: '🚨 البلاغات', serviceLabel: '🚨 نظام البلاغات', fieldLabel: 'روم استلام البلاغات' },
  logs: { service: 'logs', field: 'log_channel', mode: 'bind', kinds: [0, 5], label: '📜 السجلات', serviceLabel: '📜 السجلات', fieldLabel: 'الروم الافتراضي للسجلات' },
  levelup: { service: 'levels', field: 'levelup_channel', mode: 'bind', kinds: [0, 5], label: '⭐ إعلانات المستويات', serviceLabel: '⭐ المستويات', fieldLabel: 'روم إعلانات المستويات (فاضي = نفس الروم)' },
  starboard: { service: 'starboard', field: 'channel', mode: 'bind', kinds: [0, 5], label: '⭐ ستاربورد', serviceLabel: '⭐ ستاربورد', fieldLabel: 'روم قاعة المشاهير (لازم يكون عام)' },
  suggestionsSvc: { service: 'suggestions', field: 'channel', mode: 'bind', kinds: [0, 5], label: '💡 الاقتراحات', serviceLabel: '💡 الاقتراحات', fieldLabel: 'روم الاقتراحات' },
  wordchain: { service: 'chatgames', field: 'wordchain_channel', mode: 'bind', kinds: [0, 5], label: '🔗 سلسلة الكلمات', serviceLabel: '🔢 ألعاب الشات (عدّ وسلسلة كلمات)', fieldLabel: 'روم سلسلة الكلمات' },
  counting: { service: 'chatgames', field: 'counting_channel', mode: 'bind', kinds: [0, 5], label: '🔢 العدّ', serviceLabel: '🔢 ألعاب الشات (عدّ وسلسلة كلمات)', fieldLabel: 'روم العدّ' },
  birthdays: { service: 'birthdays', field: 'channel', mode: 'bind', kinds: [0, 5], label: '🎂 أعياد الميلاد', serviceLabel: '🎂 أعياد الميلاد', fieldLabel: 'روم التهنئة' },
  prayer: { service: 'prayer', mode: 'link', kinds: [0, 5, 2], label: '🕋 الأذان ومواقيت الصلاة', serviceLabel: '🕋 مواقيت الصلاة والأذان', fieldLabel: '' },
  memes: { service: 'memes', field: 'channel', mode: 'bind', kinds: [0, 5], label: '😂 الميمز', serviceLabel: '😂 ميمز مضحكة', fieldLabel: 'روم الميمز' },
  verify: { service: 'verify', field: 'channel', mode: 'bind', kinds: [0, 5], label: '✅ بوابة التحقق', serviceLabel: '✅ بوابة التحقق', fieldLabel: 'روم لوحة التحقق (بتتنشر فيه اللوحة)' },
  confessions: { service: 'confessions', field: 'channel', mode: 'bind', kinds: [0, 5], label: '🤫 الاعترافات', serviceLabel: '🤫 الاعترافات المجهولة', fieldLabel: 'روم الاعترافات' },
  lottery: { service: 'lottery', field: 'channel', mode: 'bind', kinds: [0, 5], label: '🎰 اليانصيب', serviceLabel: '🎰 اليانصيب الأسبوعي', fieldLabel: 'روم اليانصيب' },
  quiz: { service: 'quiz', field: 'channel', mode: 'bind', kinds: [0, 5], label: '🧠 المسابقة الدينية', serviceLabel: '🧠 المسابقة الدينية اليومية', fieldLabel: 'روم المسابقة' },
  trivia: { service: 'trivia', field: 'channel', mode: 'bind', kinds: [0, 5], label: '🎯 لعبة الأسئلة', serviceLabel: '🎯 لعبة الأسئلة (من سيربح)', fieldLabel: 'روم اللعبة (فاضي = أي روم)' },
  quran: { service: 'quran', field: 'channel', mode: 'bind', kinds: [0, 5], label: '📖 ريلز الآيات', serviceLabel: '📖 ريلز الآيات القرآنية', fieldLabel: 'القناة النصية للإرسال' },
  mushaf: { service: 'mushaf', field: 'channel', mode: 'bind', kinds: [0, 5], label: '📕 المصحف', serviceLabel: '📕 المصحف', fieldLabel: 'روم القرآن (القناة النصية)' },
  adhkar: { service: 'adhkar', field: 'channel', mode: 'bind', kinds: [0, 5], label: '📿 الأذكار', serviceLabel: '📿 الأذكار التلقائية', fieldLabel: 'القناة النصية للإرسال' },
  duas: { service: 'duas', field: 'channel', mode: 'bind', kinds: [0, 5], label: '🤲 الأدعية', serviceLabel: '🤲 الأدعية الدورية', fieldLabel: 'القناة النصية للإرسال' },
  occasions: { service: 'occasions', field: 'channel', mode: 'bind', kinds: [0, 5], label: '🌙 المناسبات', serviceLabel: '🌙 المناسبات الإسلامية والتقويم الهجري', fieldLabel: 'الروم اللي هتتنشر فيه' },
  learnverse: { service: 'learnverse', field: 'channel', mode: 'bind', kinds: [0, 5], label: '🕌 علمني آية وتفسير', serviceLabel: '🕌 علمني آية وتفسير', fieldLabel: 'القناة النصية للإرسال' },
  achievements: { service: 'achievements', field: 'announce_channel', mode: 'bind', kinds: [0, 5], label: '🏅 إعلان الشارات', serviceLabel: '🏅 الشارات والملخص', fieldLabel: 'روم إعلان الشارات' },
  boosts: { service: 'boosts', field: 'channel', mode: 'bind', kinds: [0, 5], label: '💎 البوستات', serviceLabel: '💎 البوستات', fieldLabel: 'روم رسائل البوست' },
  appeals: { service: 'appeals', field: 'channel', mode: 'bind', kinds: [0, 5], label: '⚖️ استئناف الحظر', serviceLabel: '⚖️ استئناف الحظر', fieldLabel: 'روم طلبات الاستئناف (للإدارة)' },
  weeklygames: { service: 'weeklygames', field: 'channel', mode: 'bind', kinds: [0, 5], label: '🏆 بطل الألعاب', serviceLabel: '🏆 بطل الألعاب الأسبوعي', fieldLabel: 'روم إعلان الأبطال' },
  aichat: { service: 'aichat', field: 'channel', mode: 'bind', kinds: [0, 5], label: '🤖 شات AI', serviceLabel: '🤖 شات AI', fieldLabel: 'روم الشات' },
  tempvoice: { service: 'tempvoice', mode: 'link', kinds: [2], label: '🎙️ الرومات المؤقتة', serviceLabel: '🎙️ الرومات المؤقتة', fieldLabel: '' },
  modmail: { service: 'modmail', field: 'category', mode: 'bind', kinds: [4], label: '📨 مودميل', serviceLabel: '📨 مودميل (رسائل الإدارة الخاصة)', fieldLabel: 'كاتيجوري روومات المودميل' },
};

// ترتيب القواعد مهم: أول تطابق بيكسب (الترحيب قبل المغادرة، وسلسلة الكلمات قبل العدّ...)
const BIND_RULES = [
  { target: 'welcome', keys: ['ترحيب', 'استقبال', 'welcome', 'ويلكم', 'اهلا'] },
  { target: 'leave', keys: ['مغادره', 'وداع', 'leaving', 'leave', 'خروج'] },
  { target: 'tickets', keys: ['تذاكر', 'tickets', 'ticket', 'تيكت', 'دعم', 'support', 'مساعده', 'help'] },
  { target: 'reports', keys: ['بلاغات', 'بلاغ', 'reports', 'report', 'ريبورت', 'شكاوي'] },
  { target: 'logs', keys: ['سجلات', 'سجل', 'logs', 'log', 'لوج', 'لوق'] },
  { target: 'wordchain', keys: ['سلسله', 'wordchain', 'كلمات'] },
  { target: 'counting', keys: ['عد', 'عدد', 'عداد', 'counting', 'count', 'تعداد'] },
  { target: 'levelup', keys: ['مستويات', 'لفل', 'levels', 'level', 'levelup'] },
  { target: 'starboard', keys: ['ستاربورد', 'starboard', 'مشاهير', 'مميزه'] },
  { target: 'suggestionsSvc', keys: ['اقتراحات', 'اقتراح', 'suggestions', 'suggestion'] },
  { target: 'birthdays', keys: ['ميلاد', 'birthdays', 'birthday', 'اعياد'] },
  { target: 'prayer', keys: ['اذان', 'صلاه', 'prayer', 'adhan', 'مواقيت'] },
  { target: 'memes', keys: ['ميمز', 'memes', 'meme', 'ضحك'] },
  { target: 'verify', keys: ['تحقق', 'verification', 'verify', 'بوابه'] },
  { target: 'confessions', keys: ['اعترافات', 'اعتراف', 'confessions', 'confession'] },
  { target: 'lottery', keys: ['يانصيب', 'lottery', 'لوتري'] },
  { target: 'quiz', keys: ['مسابقه', 'مسابقات', 'quiz'] },
  { target: 'trivia', keys: ['اسئله', 'trivia', 'سيربح'] },
  { target: 'quran', keys: ['قران', 'quran', 'ريلز', 'reels'] },
  { target: 'mushaf', keys: ['مصحف', 'mushaf'] },
  { target: 'adhkar', keys: ['اذكار', 'adhkar'] },
  { target: 'duas', keys: ['ادعيه', 'دعاء', 'duas', 'dua'] },
  { target: 'occasions', keys: ['مناسبات', 'هجري', 'occasions', 'تقويم'] },
  { target: 'learnverse', keys: ['تفسير', 'verse', 'learnverse'] },
  { target: 'achievements', keys: ['انجازات', 'اوسمه', 'achievements', 'وسام', 'شارات', 'ملخص', 'wrapped', 'badges'] },
  { target: 'boosts', keys: ['بوست', 'boosts', 'boost', 'بوستات'] },
  { target: 'appeals', keys: ['استئناف', 'appeals', 'appeal', 'طعن'] },
  { target: 'weeklygames', keys: ['ابطال', 'weeklygames'] },
  { target: 'aichat', keys: ['ذكاء', 'aichat', 'ai'] },
  { target: 'tempvoice', keys: ['مؤقت', 'مؤقته', 'temp', 'tempvoice', 'انشاء'] },
  { target: 'modmail', keys: ['مودميل', 'modmail'] },
];

// بيرجع معرّف الهدف من BIND_TARGETS أو null لو الاسم مش بيدل على خدمة مستقلة معروفة
// أو نوع الروم مش مناسب للهدف (مثلًا ربط حقل روم نصية بكاتيجوري).
export function suggestBinding(name, type) {
  const tokens = normalizeChanName(name).split(' ').filter(Boolean)
    .flatMap((t) => (t.startsWith('ال') && t.length > 3 ? [t, t.slice(2)] : [t]));
  for (const r of BIND_RULES) {
    const t = BIND_TARGETS[r.target];
    if (!t.kinds.includes(type)) continue;
    const hit = r.keys.some((k) => tokens.some((tk) => tk === k || (k.length >= 3 && tk.startsWith(k))));
    if (hit) return r.target;
  }
  return null;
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
