// أرقام الخدمات المعروضة (الإجمالي/المجاني) ما بقتش ثوابت هنا: بتتحسب على
// الخادم من قائمة SVC الفعلية + بوابة المنصة في DB (lib/serviceCounts.js).
// النصوص التسويقية في lib/compare.js وlib/features.js بتستخدم {total}/{free}
// وبتتملى وقت العرض بـwithServiceCounts تحت.
// LAST_KNOWN_FREE: آخر قيمة مجانية معروفة موثقة (مراجعة 2026-12-30: 45 من 82، والمدفوع 37)
// — fallback بس لو DB غير متاحة وقت البناء/العرض، مش رقم العرض الطبيعي.
export const LAST_KNOWN_FREE = 45;

export const fillServiceCounts = (s, counts) =>
  String(s).replaceAll('{total}', String(counts.total)).replaceAll('{free}', String(counts.free));

// ملء {total}/{free} في أي بنية نصوص تسويقية (نص/مصفوفة/كائن) وقت العرض.
export function withServiceCounts(value, counts) {
  if (typeof value === 'string') return fillServiceCounts(value, counts);
  if (Array.isArray(value)) return value.map((v) => withServiceCounts(v, counts));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withServiceCounts(v, counts)]));
  }
  return value;
}

// أساسيات مجانية دايمًا حتى لو موجودة في premium_services (قرار منافسة):
// لوحة تذاكر واحدة والحماية الأساسية مجانًا، والمتقدم (لوحات متعددة،
// نسخ محادثات، حماية موسّعة…) مع الاشتراك. البوابة الفعلية في lib/platform.js.
export const FREE_BASIC_SERVICES = ['tickets', 'protection'];

export const PLANS = [
  { name: 'Go', price: 100, blurb: 'الخدمات المدفوعة الأساسية' },
  { name: 'Prime', price: 200, blurb: 'خدمات مدفوعة أكثر + أولوية الدعم' },
  { name: 'MêGz', price: 300, blurb: 'كل المميزات + دعم بأولوية قصوى' },
];
export const PLAN_LINE = PLANS.map((p) => `${p.name} بـ${p.price}ج`).join(' / ');
// الفرق بين Prime وMêGz بصراحة (مطابق لبوابة lib/platform.js:allowed وplans.features
// في DB): Prime بتفتح الخدمات المذكورة بالاسم في خطتها بس، وMêGz ('*') هي اللي
// بتفتح كل الخدمات المدفوعة، وفوقها أولوية الدعم القصوى والمميزات الإضافية
// (Prime+ features) زي الاستعادة العميقة وبروفايل البوت الكامل.
export const PRIME_VS_MEGZ = 'Prime بتفتح الخدمات المذكورة بالاسم في خطتها بس، وMêGz هي اللي بتفتح كل الخدمات المدفوعة؛ الفرق كمان إن MêGz بأولوية دعم قصوى وبيشمل المميزات الإضافية (زي الاستعادة العميقة للنسخ الاحتياطية وبروفايل البوت الكامل)، وPrime بأولوية دعم عادية.';
export const FREE_BASIC_LINE = 'لوحة تذاكر واحدة والحماية الأساسية مجانًا لأي سيرفر؛ اللوحات المتعددة والحماية المتقدمة مع الاشتراك.';
