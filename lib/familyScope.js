// نطاق كل بوت في العيلة داخل الداشبورد: اختيار البوت من عند البروفايل،
// والسايد بار يعرض خدمات البوت المختار بس (منفصل عن الشكل الكامل).
export const BOT_COOKIE = 'megz_bot';
// كل الخدمات الإسلامية على بوت القرآن (قرار المالك 2026-12-27) —
// المسابقة الدينية (quiz) معاه كمان بقرار المالك 2026-12-28.
export const QURAN_SERVICES = ['quranradio', 'adhkar', 'duas', 'quran', 'learnverse', 'prayer', 'islamiclib', 'occasions', 'mushaf', 'quiz'];
export const BOTS = [
  { id: 'main', label: 'MeGz', icon: '👑', color: '#8b5cf6', services: null }, // الكل ما عدا الإسلامي والحارس
  { id: 'pop', label: 'MeGz Pop', icon: '🎤', color: '#ec4899', services: ['music'] },
  { id: 'rock', label: 'MeGz Rock', icon: '🎸', color: '#ef4444', services: ['music'] },
  { id: 'jazz', label: 'MeGz Jazz', icon: '🎷', color: '#f59e0b', services: ['music'] },
  { id: 'quran', label: 'MeGz Islamic', icon: '📖', color: '#10b981', services: QURAN_SERVICES },
  { id: 'voice', label: 'MeGz Voice', icon: '🛡️', color: '#3b82f6', services: ['voiceguard'] },
];
export const MAIN_EXCLUDE = [...QURAN_SERVICES, 'voiceguard'];
// البوت صاحب الخدمة (لإعادة التوجيه التلقائي للوحة الصح)
export const ownerBotOf = (key) => (BOTS.find((b) => b.services?.includes(key))?.id || 'main');
export const normBot = (v) => (BOTS.some((b) => b.id === v) ? v : 'main');
export const botOf = (v) => BOTS.find((b) => b.id === normBot(v));
// هل الخدمة دي بتاعة البوت المختار؟
export function serviceInScope(botId, key) {
  const b = botOf(botId);
  return b.services ? b.services.includes(key) : !MAIN_EXCLUDE.includes(key);
}
// صفحة البداية لكل بوت
export const botHome = (base, botId) => {
  const b = botOf(botId);
  return b.services ? `${base}/s/${b.services[0]}` : base;
};
