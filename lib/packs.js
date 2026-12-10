// حزم إعداد جاهزة: مجموعات خدمات بتتفعّل بزرار واحد من لوحة السيرفر.
// التطبيق بيتم من /api/guilds/[id]/packs بنفس مسار حفظ كل خدمة لوحدها (saveValues)،
// وبيفعّل الخدمات المقفولة بس — أي خدمة شغالة بإعدادات خاصة مش بتتلمس أبدًا.
// مفاتيح الخدمات متتحقق منها كلها في lib/schema.js الحالي.
export const PACKS = [
  {
    key: 'gaming', icon: '🎮', title: 'سيرفر جيمنج',
    desc: 'مستويات واقتصاد وموسيقى وسحوبات ورومات مؤقتة — عتاد سيرفرات الألعاب الأساسي.',
    services: ['levels', 'economy', 'music', 'giveaways', 'tickets', 'tempvoice', 'welcome', 'stats', 'fun'],
  },
  {
    key: 'community', icon: '💬', title: 'مجتمع وتواصل',
    desc: 'ترحيب واقتراحات وتصويتات وسجلات وحماية — لسيرفرات المجتمعات والنقاشات.',
    services: ['welcome', 'levels', 'suggestions', 'tickets', 'automod', 'logs', 'reactionroles', 'polls'],
  },
  {
    key: 'support', icon: '🎪', title: 'دعم وفعاليات',
    desc: 'تذاكر دعم وتقديمات وسحوبات وفعاليات مجدولة مع سجل كامل للأحداث.',
    services: ['tickets', 'applications', 'giveaways', 'logs', 'events'],
  },
];

/**
 * يرجع حزمة الإعداد بمفتاحها، أو null لو المفتاح مش موجود.
 * @param {string} key - مفتاح الحزمة (gaming / community / support)
 * @returns {object|null} الحزمة أو null
 */
export function getPack(key) {
  return PACKS.find((pack) => pack.key === key) ?? null;
}

/** مفاتيح كل الحزم المتاحة، بنفس ترتيب عرضها في اللوحة. */
export const PACK_KEYS = PACKS.map((pack) => pack.key);
