// فحص «الخدمة المستقلة» لكل روم — بيستخدم في تبويب «🔍 فحص الرومات».
// الفكرة: خدمات كتير ليها روم مخصوصة مربوطة بيها من إعداداتها (روم الترحيب لخدمة
// الترحيب، روم المغادرة، روم السجلات...). الفحص ده بيجمع كل إشارات الرومات
// والكاتيجوريات من إعدادات كل الخدمات (service_config + أعمدة guild_settings)
// ويرجع خريطة: معرّف الروم -> قائمة روابطها [{service, serviceLabel, field}].
// ده بُعد مختلف عن «خدمات البوابة» (channel_rules): البوابة بتقول أنهي خدمات
// بتشتغل جوه الروم، والرابط المستقل بيقول الروم دي بتاعة خدمة بعينها.
import { SVC } from './schema';
import { readValues } from './config';
import { q } from './db';

const SINGLE = new Set(['channel', 'voice', 'category']);
const MULTI = new Set(['channels', 'vchannels']);
// حقول الاستثناء/التجاهل (رومات مستثناة/متجاهلة) مش «خدمة» الروم — دي استبعاد منها، فمنتتحسبش رابطة
const SKIP_KEY = /ignore|exempt/;

// أوصاف الحقول اللي قيمها معرّفات رومات لخدمة واحدة (بما فيها المتداخلة جوه عناصر القوائم)
export function channelFieldsOf(svc) {
  const out = [];
  const walk = (fields, path) => {
    for (const f of fields || []) {
      if (SKIP_KEY.test(f.key)) continue;
      if (SINGLE.has(f.type) || MULTI.has(f.type)) out.push({ path: [...path, f.key], type: f.type, label: f.label || f.key });
      else if (f.type === 'logevents') out.push({ path: [...path, f.key], type: 'logevents', label: f.label || f.key, groups: f.groups });
      else if (f.type === 'list' && f.item) walk(f.item, [...path, f.key]);
    }
  };
  walk(svc.fields, []);
  return out;
}

// بيجمع كل معرّفات الرومات من قيمة حقل (بيعدّي على القوائم المتداخلة)
function collectIds(node, path, i, type, out) {
  if (node === null || node === undefined) return;
  if (Array.isArray(node)) { for (const it of node) collectIds(it, path, i, type, out); return; }
  if (i === path.length) {
    if (Array.isArray(node)) out.push(...node.filter((x) => typeof x === 'string' && x));
    else if (typeof node === 'string' && node) out.push(node);
    return;
  }
  if (typeof node === 'object') collectIds(node[path[i]], path, i + 1, type, out);
}

// روابط حقل logevents: كل حدث ليه رومه، فبنطلع رابطة لكل حدث مربوط
function collectLogEvents(values, desc, add) {
  const evLabels = {};
  for (const [, evs] of desc.groups || []) for (const [k, l] of evs || []) evLabels[k] = l;
  let node = values;
  for (const k of desc.path) node = node?.[k];
  if (!node || typeof node !== 'object') return;
  for (const [evKey, ev] of Object.entries(node)) {
    if (ev && typeof ev.channel === 'string' && ev.channel) add(ev.channel, evLabels[evKey] || desc.label);
  }
}

// بيرجع { byChannel: { [channelId]: [{service, serviceLabel, field}] }, valuesByService }
// valuesByService فيها قيم readValues لكل خدمة ليها حقول رومات (بتتستخدم في الربط من نفس الصفحة)
export async function scanBindings(gid) {
  const byChannel = new Map();
  const valuesByService = {};
  const services = Object.entries(SVC).map(([key, svc]) => [key, svc, channelFieldsOf(svc)]).filter(([, , fs]) => fs.length);
  await Promise.all(services.map(async ([key, svc, descs]) => {
    const values = await readValues(gid, key).catch(() => null);
    if (!values) return;
    valuesByService[key] = values;
    const serviceLabel = `${svc.icon || ''} ${svc.title || key}`.trim();
    const add = (cid, field) => {
      if (!cid) return;
      const arr = byChannel.get(cid) || [];
      if (!arr.some((b) => b.service === key && b.field === field)) arr.push({ service: key, serviceLabel, field });
      byChannel.set(cid, arr);
    };
    for (const d of descs) {
      if (d.type === 'logevents') { collectLogEvents(values, d, add); continue; }
      const ids = [];
      collectIds(values, d.path, 0, d.type, ids);
      for (const cid of ids) add(cid, d.label);
    }
  }));
  // أعمدة قديمة في guild_settings مش ممثلة كحقل في سكيما خدمة (كاتيجوري التذاكر
  // بتتكتب من معالج الإعداد وتبويب الإعدادات، وخدمة التذاكر الحالية شغالة بلوحات)
  const { rows: [st] } = await q('SELECT ticket_category FROM guild_settings WHERE guild_id=$1', [gid]).catch(() => ({ rows: [null] }));
  if (st?.ticket_category) {
    const arr = byChannel.get(st.ticket_category) || [];
    if (!arr.some((b) => b.service === 'tickets' && b.field === 'كاتيجوري التذاكر')) {
      arr.push({ service: 'tickets', serviceLabel: '🎫 التذاكر', field: 'كاتيجوري التذاكر' });
      byChannel.set(st.ticket_category, arr);
    }
  }
  return { byChannel: Object.fromEntries(byChannel), valuesByService };
}
