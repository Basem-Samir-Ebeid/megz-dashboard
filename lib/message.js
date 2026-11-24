// تحويل رسالة المحرر لصيغة ديسكورد (للإرسال من الداشبورد)
export const fill = (t, vars = {}) => String(t ?? '').replace(/\[(\w+)\]|\{(\w+)\}/g, (m, a, b) => {
  const k = a || b;
  return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
});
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
