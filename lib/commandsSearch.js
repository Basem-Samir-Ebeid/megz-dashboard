// تطبيع + بحث أوامر آمن ضد الحقول الناقصة (null/undefined/أنواع غلط).
// سبب الكراش الأصلي: أمر منشور من البوت من غير desc/category كان بيوقع
// البحث بـ toLowerCase على null أول ما المستخدم يكتب (زي "ticket").
const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));

export function normalizeCommand(c) {
  if (!c || typeof c !== 'object') return null;
  const name = str(c.name).trim();
  if (!name) return null;
  const subs = (Array.isArray(c.subs) ? c.subs : [])
    .map((s) => (s && typeof s === 'object' && str(s.name).trim() ? { ...s, name: str(s.name).trim(), desc: str(s.desc ?? s.description) } : null))
    .filter(Boolean);
  const options = (Array.isArray(c.options) ? c.options : [])
    .map((o) => (o && typeof o === 'object' && str(o.name).trim() ? { ...o, name: str(o.name).trim() } : null))
    .filter(Boolean);
  return {
    ...c,
    name,
    desc: str(c.desc ?? c.description),
    category: str(c.category).trim() || 'أخرى',
    subs,
    options,
  };
}

export const normalizeCommands = (list) =>
  (Array.isArray(list) ? list : []).map(normalizeCommand).filter(Boolean);

export function filterCommands(commands, q, cat) {
  const t = str(q).trim().toLowerCase();
  return normalizeCommands(commands).filter((c) =>
    (!cat || c.category === cat) &&
    (!t || c.name.toLowerCase().includes(t) || c.desc.toLowerCase().includes(t) ||
      c.category.toLowerCase().includes(t) ||
      c.subs.some((s) => s.name.toLowerCase().includes(t) || s.desc.toLowerCase().includes(t))));
}
