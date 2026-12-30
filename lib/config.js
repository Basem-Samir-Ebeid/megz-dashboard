import crypto from 'crypto';
import { q, ensure, pool } from './db';
import { SVC } from './schema';
import WT from './welcomeTemplates.js';
import { getUnlocks } from './coins';
import { getRoles, getBotTopPosition, isDangerousRole, dangerousPermsOf } from './discord';
import { notifyConfig } from './notify';

const SNOW = /^\d{17,20}$/;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const NOSTORE = new Set(['welcomepreview']);
const MSG0 = () => ({ content: '', embeds: [] });
const defaultOf = (f) => f.def ?? ({ bool: false, template: -1, number: f.min ?? 0, list: [], roles: [], channels: [], vchannels: [], logevents: {}, message: MSG0(), color: '#7c5cff', image: '', hidden: '' }[f.type] ?? (/^(channel|voice|category|role)$/.test(f.type) ? null : ''));
const hexc = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
const url = (v) => (typeof v === 'string' && /^https?:\/\//.test(v.trim()) ? v.trim().slice(0, 500) : '');
const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

function meaningful(sub, val) {
  switch (sub.type) {
    case 'text': case 'textarea': case 'time': return !!val;
    case 'role': case 'channel': case 'voice': case 'category': return !!val;
    case 'roles': case 'channels': case 'vchannels': case 'list': return Array.isArray(val) && val.length > 0;
    case 'message': return !!(val && (val.content || val.embeds?.some((e) => e.title || e.description || e.image)));
    default: return false;
  }
}

export function clean(f, v, unl) {
  switch (f.type) {
    case 'channel': case 'voice': case 'category': case 'role':
      return typeof v === 'string' && SNOW.test(v) ? v : null;
    case 'bool': return !!v;
    case 'number': {
      const n = Number(v);
      return Number.isFinite(n) ? clamp(Math.round(n), f.min ?? 0, f.max ?? 1e9) : defaultOf(f);
    }
    case 'select': return f.options.some(([k]) => k === String(v)) ? String(v) : defaultOf(f);
    case 'text': case 'textarea': return str(v, f.max || (f.type === 'text' ? 200 : 1000));
    case 'time': return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.trim()) ? v.trim() : defaultOf(f);
    case 'imageurl': return url(v);
    case 'template': { const n = Number(v); return Number.isInteger(n) && n >= 0 && n < WT.COUNT && (WT.tierOf(n) === 'free' || (unl && unl.has(n))) ? n : -1; }
    case 'color': return hexc(v, defaultOf(f));
    case 'image': return typeof v === 'string' && /^data:image\/(png|jpe?g|gif|webp);base64,/.test(v) && v.length < 1.5e6 ? v : '';
    case 'roles': return Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && SNOW.test(x)))].slice(0, 25) : [];
    case 'channels': case 'vchannels': return Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && SNOW.test(x)))].slice(0, 50) : [];
    case 'logevents': {
      const out = {};
      for (const [, evs] of f.groups) for (const [k] of evs) {
        const e = v?.[k] || {};
        out[k] = { on: e.on !== false, channel: typeof e.channel === 'string' && SNOW.test(e.channel) ? e.channel : null, color: hexc(e.color, '#8b43f9') };
      }
      return out;
    }
    case 'adhan': return typeof v === 'string' && /^\d{1,10}$/.test(v) ? v : '';
    case 'hidden': return typeof v === 'string' && /^[a-f0-9]{8}$/.test(v) ? v : crypto.randomBytes(4).toString('hex');
    case 'message': {
      const m = v && typeof v === 'object' ? v : {};
      return {
        content: str(m.content, 2000),
        embeds: (Array.isArray(m.embeds) ? m.embeds : []).slice(0, 3).map((e) => ({
          title: str(e?.title, 256), description: str(e?.description, 4000), color: hexc(e?.color, '#7c5cff'),
          image: url(e?.image), thumbnail: url(e?.thumbnail), footer: str(e?.footer, 200),
        })).filter((e) => e.title || e.description || e.image || e.thumbnail || e.footer),
      };
    }
    case 'list': {
      if (!Array.isArray(v)) return [];
      return v.slice(0, f.max || 20)
        .map((it) => Object.fromEntries(f.item.map((sub) => [sub.key, clean(sub, it?.[sub.key])])))
        .filter((it) => f.item.some((sub) => meaningful(sub, it[sub.key])));
    }
    default: return null;
  }
}

export async function readValues(gid, service) {
  await ensure();
  const svc = SVC[service];
  const [{ rows: [st] }, { rows: [cf] }] = await Promise.all([
    q('SELECT * FROM guild_settings WHERE guild_id=$1', [gid]),
    q('SELECT config FROM service_config WHERE guild_id=$1 AND service=$2', [gid, service]),
  ]);
  const conf = cf?.config || {};
  return Object.fromEntries(svc.fields.filter((f) => !NOSTORE.has(f.type)).map((f) => {
    let raw = f.store === 'settings' ? st?.[f.key] : conf[f.key];
    // توافق خلفي: جدولة إذاعة القرآن كانت فترة واحدة (schedule_start/end) وبقت فترات متعددة
    if (f.key === 'schedule_periods' && (raw === undefined || raw === null) && conf.schedule_start)
      raw = [{ start: conf.schedule_start, end: conf.schedule_end || '20:00' }];
    return [f.key, raw === undefined || raw === null ? defaultOf(f) : raw];
  }));
}

// خطأ منع الحفظ بسبب رتبة خطيرة/أعلى من البوت — الروتات بتعرض رسالته للمستخدم زي ما هي
export class RoleSafetyError extends Error {
  constructor(message) { super(message); this.code = 'RISKY_ROLE'; }
}

// بيجمع كل معرّفات الرتب من القيم المنضّفة: حقول role/roles في أي خدمة، بما فيها عناصر القوائم (list) المتداخلة.
// حقول الاستثناء (exempt) بتتخطى: الرتبة المستثناة مش بتتمنح لحد، فكونها إدارية مش خطر منح.
function collectRoleIds(fields, values, out = []) {
  for (const f of fields || []) {
    if (/exempt/i.test(f.key || '')) continue;
    const v = values?.[f.key];
    if (f.type === 'role' && typeof v === 'string' && v) out.push(v);
    else if (f.type === 'roles' && Array.isArray(v)) out.push(...v.filter((x) => typeof x === 'string' && x));
    else if (f.type === 'list' && Array.isArray(v)) for (const it of v) collectRoleIds(f.item, it, out);
  }
  return out;
}

// فحص أمان الرتب قبل الحفظ: أي رتبة مختارة في أي حقل role/roles لازم تكون من غير صلاحيات خطيرة
// (Administrator/ManageGuild/ManageRoles/ManageWebhooks/MentionEveryone) وأقل من أعلى رتبة للبوت.
// لو قايمة رتب السيرفر مقدرتش تتحمّل، بنتخطى الفحص مع تحذير في السجل (الأولوية إن الحفظ ميوقعش)،
// لكن لو البيانات موجودة والرتبة خطيرة بنمنع الحفظ فعليًا.
export async function assertSafeRoles(gid, service, cleaned, alreadyStored = new Set()) {
  // الرتب المحفوظة أصلًا قبل الحفظ ده مش اختيار جديد من المستخدم، فمش بتمنع حفظ باقي الحقول
  // (مثال: auto-role قديمة BOT بصلاحية Administrator كانت بتعطّل الإعداد السريع كله).
  // الحماية بتفضل كاملة على أي رتبة خطيرة يختارها المستخدم جديدًا في الحفظ ده.
  const ids = [...new Set(collectRoleIds(SVC[service]?.fields, cleaned))]
    .filter((id) => id !== gid && !alreadyStored.has(id)); // @everyone مش رتبة قابلة للمنح
  if (!ids.length) return;
  let roles = null;
  try { roles = await getRoles(gid); } catch { roles = null; }
  if (!Array.isArray(roles)) {
    console.warn(`[config] تخطي فحص أمان الرتب: مقدرتش أحمّل رتب السيرفر ${gid} (خدمة ${service})`);
    return;
  }
  const byId = new Map(roles.map((r) => [r.id, r]));
  const botTop = await getBotTopPosition(gid, roles).catch(() => null);
  for (const id of ids) {
    const r = byId.get(id);
    if (!r) continue; // رتبة مش موجودة (اتمسحت مثلًا): منقدرش نتحقق منها فمنوقفش الحفظ
    if (isDangerousRole(r)) {
      throw new RoleSafetyError(`مينفعش تختار رتبة «${r.name}» لأن فيها صلاحيات خطيرة (${dangerousPermsOf(r).join('، ')}). اختار رتبة عادية من غير صلاحيات إدارية.`);
    }
    if (botTop != null && (r.position || 0) >= botTop) {
      throw new RoleSafetyError(`مينفعش تختار رتبة «${r.name}» لأنها أعلى من رتبة البوت أو في نفس مستواها، والبوت مش هيقدر يمنحها لحد. اختار رتبة أقل من رتبة البوت.`);
    }
  }
}

// رابط المتصدرين المخصص: slug فريد على مستوى كل السيرفرات (جدول leaderboard_slugs
// بمفتاح أساسي على الـ slug نفسه فالتفرّد مضمون حتى مع حفظ متزامن).
const LB_SLUG = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;
const LB_RESERVED = new Set(['admin', 'api', 'dashboard', 'lb', 'login', 'profile', 'invite', 'commands', 'status', 'docs', 'terms', 'privacy', 'refund', 'r']);
export class SlugError extends Error {
  constructor(message) { super(message); this.code = 'LB_SLUG'; }
}
// الحجز بيتنفذ على client معاملة الحفظ نفسه (claimLbSlug بتتنادى من saveValues جوه
// نفس الـ transaction اللي بتكتب service_config) فمفيش حالة slug محجوز من غير إعدادات
// محفوظة أو العكس. تغيير الـ slug بيحدّث صف السيرفر نفسه (guild_id فريد) بدل إدخال صف تاني.
async function claimLbSlug(client, gid, raw) {
  const slug = String(raw || '').trim().toLowerCase();
  await client.query(`CREATE TABLE IF NOT EXISTS leaderboard_slugs (
    slug TEXT PRIMARY KEY, guild_id TEXT UNIQUE, created_at TIMESTAMPTZ DEFAULT NOW())`);
  if (!slug) {
    await client.query('DELETE FROM leaderboard_slugs WHERE guild_id=$1', [gid]);
    return '';
  }
  if (!LB_SLUG.test(slug) || LB_RESERVED.has(slug) || /^\d+$/.test(slug))
    throw new SlugError('رابط المتصدرين المخصص لازم يكون 3–32 حرف: حروف إنجليزية صغيرة وأرقام وشرطات، ويبدأ وينتهي بحرف أو رقم، ومينفعش يكون أرقام بس.');
  const { rows: [cur] } = await client.query('SELECT slug FROM leaderboard_slugs WHERE guild_id=$1', [gid]);
  if (cur?.slug === slug) return slug;
  if (cur?.slug) {
    const r = await client.query(
      `UPDATE leaderboard_slugs SET slug=$2 WHERE guild_id=$1
       AND NOT EXISTS (SELECT 1 FROM leaderboard_slugs WHERE slug=$2) RETURNING slug`, [gid, slug]);
    if (!r.rowCount) throw new SlugError(`الرابط «${slug}» محجوز لسيرفر تاني — اختار اسم تاني.`);
    return slug;
  }
  const r = await client.query(
    `INSERT INTO leaderboard_slugs(slug, guild_id) VALUES($1,$2)
     ON CONFLICT (slug) DO NOTHING RETURNING slug`, [slug, gid]);
  if (!r.rowCount) throw new SlugError(`الرابط «${slug}» محجوز لسيرفر تاني — اختار اسم تاني.`);
  return slug;
}

export async function saveValues(gid, service, values) {
  await ensure();
  const svc = SVC[service];
  const settings = {}, conf = {};
  const unl = svc.fields.some((f) => f.type === 'template') ? new Set(await getUnlocks(gid).catch(() => [])) : null;
  for (const f of svc.fields) {
    if (NOSTORE.has(f.type)) continue;
    const v = clean(f, values[f.key], unl);
    if (f.store === 'settings') settings[f.key] = v;
    else conf[f.key] = v;
  }
  // فحص الرتب بيتم على القيم المنضّفة وقبل أي كتابة في قاعدة البيانات،
  // وعلى الاختيارات الجديدة بس: اللي محفوظ أصلًا قبل الحفظ ده بيستثنى من المنع
  // عشان قيمة قديمة محدش لمسها متعطّلش حفظ باقي الحقول.
  let alreadyStored = new Set();
  try {
    const stored = await readValues(gid, service);
    const storedCleaned = {};
    for (const f of svc.fields) {
      if (NOSTORE.has(f.type)) continue;
      storedCleaned[f.key] = clean(f, stored[f.key], unl);
    }
    alreadyStored = new Set(collectRoleIds(svc.fields, storedCleaned));
  } catch { /* لو القراءة وقعت، الفحص بيكمل على الكل زي قبل كده */ }
  await assertSafeRoles(gid, service, { ...settings, ...conf }, alreadyStored);

  const keys = Object.keys(settings);
  if (keys.length) {
    await q('INSERT INTO guild_settings(guild_id) VALUES($1) ON CONFLICT DO NOTHING', [gid]);
    await q(`UPDATE guild_settings SET ${keys.map((k, i) => `${k}=$${i + 2}`).join(',')} WHERE guild_id=$1`, [gid, ...keys.map((k) => settings[k])]);
  }
  if (svc.fields.some((f) => f.store !== 'settings')) {
    if (service === 'levels' && 'lb_slug' in conf) {
      // حجز الـ slug وكتابة الإعدادات في معاملة واحدة (يا الاتنين يا ولا واحد)
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        conf.lb_slug = await claimLbSlug(client, gid, conf.lb_slug);
        await client.query(
          `INSERT INTO service_config(guild_id,service,config) VALUES($1,$2,$3)
           ON CONFLICT (guild_id,service) DO UPDATE SET config=EXCLUDED.config`, [gid, service, JSON.stringify(conf)]);
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally { client.release(); }
    } else {
      await q(
        `INSERT INTO service_config(guild_id,service,config) VALUES($1,$2,$3)
         ON CONFLICT (guild_id,service) DO UPDATE SET config=EXCLUDED.config`, [gid, service, JSON.stringify(conf)]);
    }
  }
  // إشعار لحظي للبوت يعيد قراءة إعدادات الخدمة دي فورًا (megz_config)
  await notifyConfig(gid, service);
}
