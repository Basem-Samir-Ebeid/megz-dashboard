// تحويل رسالة المحرر لصيغة ديسكورد (للإرسال من الداشبورد)
// تطبيع اسم المتغير قبل المقارنة — بيخلي القوالب العربية زي [مدة المسابقة] تشتغل
// (الريجكس القديم \w كان بيطابق حروف لاتينية بس فأي placeholder عربي كان بيعدي خام):
// بيشيل الحروف الخفية وعلامات الاتجاه والتشكيل والتطويل، وبيوحد صور الحروف والمسافات،
// ولو لسه مفيش تطابق بيقارن كمان من غير مسافات خالص. نفس منطق src/message.js في البوت.
const normKey = (s) => String(s ?? '')
  .replace(/[\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, '')
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[\u200C\u200D]/g, ' ')
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/\s+/g, ' ').trim();
export const fill = (t, vars = {}) => {
  const nv = {}, ns = {};
  for (const [k, v] of Object.entries(vars || {})) { const nk = normKey(k); nv[nk] = v; ns[nk.replace(/ /g, '')] = v; }
  return String(t ?? '').replace(/\[([^\[\]{}\n]+)\]|\{([^\[\]{}\n]+)\}/g, (m, a, b) => {
    const k = normKey(a ?? b);
    if (Object.prototype.hasOwnProperty.call(nv, k)) return String(nv[k]);
    const ks = k.replace(/ /g, '');
    return Object.prototype.hasOwnProperty.call(ns, ks) ? String(ns[ks]) : m;
  });
};
const COLOR = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? parseInt(c.slice(1), 16) : 0x7c5cff);
const http = (u) => /^https?:\/\//.test(u || '');

export function toDiscord(m, vars = {}) {
  const embeds = (m?.embeds || []).filter((e) => e && (e.title || e.description || e.image || e.thumbnail || e.footer)).slice(0, 3).map((e) => {
    const o = { color: COLOR(e.color) };
    if (e.title) o.title = fill(e.title, vars).slice(0, 256);
    if (e.description) o.description = fill(e.description, vars).slice(0, 4000);
    if (http(e.image)) o.image = { url: e.image };
    if (http(e.thumbnail)) o.thumbnail = { url: e.thumbnail };
    if (e.footer) o.footer = { text: fill(e.footer, vars).slice(0, 2048) };
    return o;
  });
  const content = fill(m?.content, vars).slice(0, 2000);
  if (!content && !embeds.length) return null;
  return { content: content || undefined, embeds };
}

// أزرار/قائمة لرسالة مخصصة
export function componentsOf(m) {
  const items = (m.items || []).filter((i) => i.label).slice(0, 25);
  if (!items.length) return [];
  const emoji = (it) => (it.emoji ? { emoji: { name: it.emoji } } : {});
  if (m.style === 'menu') {
    return [{ type: 1, components: [{
      type: 3, custom_id: `cmm:${m.id}`, placeholder: (m.placeholder || 'اختر...').slice(0, 100),
      options: items.map((it, i) => ({ label: it.label.slice(0, 100), value: String(i), ...emoji(it) })),
    }] }];
  }
  const btns = items.map((it, i) => (it.kind === 'link' && http(it.url)
    ? { type: 2, style: 5, label: it.label.slice(0, 80), url: it.url, ...emoji(it) }
    : { type: 2, style: 2, label: it.label.slice(0, 80), custom_id: `cm:${m.id}:${i}`, ...emoji(it) }));
  const rows = [];
  for (let i = 0; i < btns.length; i += 5) rows.push({ type: 1, components: btns.slice(i, i + 5) });
  return rows;
}
