// قوالب سيرفرات مضافة من الأدمن بكود قالب Discord (discord.new/...).
// بنجلب القالب من Discord API ونحوّله لنفس بنية قوالب lib/templates.js
// (roles + categories/channels) عشان يتطبق بنفس آلية الدمج عند البوت من غير تعديل فيه.
// الصلاحيات محصورة في SAFE_PERMS: أي صلاحية خطرة (Administrator/ManageGuild/
// ManageRoles...) بتتشال من الرتبة، والرتبة بتتعلّم staff لو كانت إدارية أصلًا.
import { q, ensure } from './db';
import { SAFE_PERMS, templateCounts } from './templates';

let ready = null;
export function ensureCustomTemplates() {
  ready ||= (async () => {
    await ensure();
    await q(`CREATE TABLE IF NOT EXISTS custom_templates (
      id SERIAL PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      key TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      icon TEXT DEFAULT '🧩',
      cat TEXT DEFAULT 'مضافة',
      premium BOOLEAN NOT NULL DEFAULT FALSE,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      data JSONB NOT NULL,
      added_by TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW())`);
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

// قبول الكود الخام أو رابط discord.new/CODE أو discord.com/template/CODE
export function parseTemplateCode(input) {
  const s = String(input || '').trim();
  if (!s) return null;
  const m = s.match(/(?:discord\.new|discord\.com\/template|discord\.gg\/template)\/([A-Za-z0-9_-]+)/i);
  const code = m ? m[1] : s.replace(/^https?:\/\//i, '').split(/[/?#\s]/)[0];
  return /^[A-Za-z0-9_-]{4,64}$/.test(code) ? code : null;
}

const PERM_BITS = {
  ViewChannel: 1n << 10n, SendMessages: 1n << 11n, ReadMessageHistory: 1n << 16n,
  AddReactions: 1n << 6n, EmbedLinks: 1n << 14n, AttachFiles: 1n << 15n,
  Connect: 1n << 20n, Speak: 1n << 21n, Stream: 1n << 9n, UseVAD: 1n << 25n,
  ChangeNickname: 1n << 26n, ManageMessages: 1n << 13n, ModerateMembers: 1n << 40n,
  KickMembers: 1n << 1n, MoveMembers: 1n << 24n, MentionEveryone: 1n << 17n,
};
// بتات إدارية: وجودها يعلّم الرتبة staff لكنها نفسها مبتتنقلش أبدًا
const ADMIN_BITS = (1n << 3n) | (1n << 5n) | (1n << 28n) | (1n << 4n) | (1n << 29n);
const STAFF_PERMS = ['ManageMessages', 'ModerateMembers', 'KickMembers', 'MoveMembers', 'MentionEveryone'];

function bits(v) {
  try { return BigInt(v || 0); } catch { return 0n; }
}

// حدود البوت في template_apply: 25 رتبة، 20 تصنيف، 30 روم/تصنيف — بنقص هنا ونبلّغ
const MAX_ROLES = 25;
const MAX_CATS = 20;
const MAX_CH = 30;

export function convertDiscordTemplate(tpl) {
  const src = tpl?.serialized_source_guild || {};
  const srcRoles = Array.isArray(src.roles) ? src.roles : [];
  const srcChannels = Array.isArray(src.channels) ? src.channels : [];

  const roles = [];
  let droppedRoles = 0;
  for (const r of srcRoles) {
    const name = String(r?.name || '').trim().slice(0, 100);
    if (!name || name === '@everyone' || String(r?.id) === '0') continue;
    if (roles.length >= MAX_ROLES) { droppedRoles += 1; continue; }
    const b = bits(r.permissions);
    const perms = SAFE_PERMS.filter((p) => PERM_BITS[p] && (b & PERM_BITS[p]) !== 0n);
    const staff = (b & ADMIN_BITS) !== 0n || perms.some((p) => STAFF_PERMS.includes(p));
    roles.push({
      name,
      color: Number(r.color) || 0,
      ...(r.hoist ? { hoist: true } : {}),
      ...(staff ? { staff: true } : {}),
      ...(perms.length ? { perms } : {}),
    });
  }

  const everyoneIds = new Set(['0', ...srcRoles.filter((r) => r?.name === '@everyone').map((r) => String(r.id))]);
  const modeOf = (ch) => {
    for (const ow of Array.isArray(ch.permission_overwrites) ? ch.permission_overwrites : []) {
      if (!everyoneIds.has(String(ow?.id))) continue;
      const deny = bits(ow.deny);
      if ((deny & PERM_BITS.ViewChannel) !== 0n) return 'staff';
      if ((deny & PERM_BITS.SendMessages) !== 0n) return 'readonly';
    }
    return null;
  };
  // 0 نصي، 5 إعلانات، 15 منتدى = نصي؛ 2 صوتي، 13 مسرح = صوتي؛ غيره بيتخطى
  const typeOf = (t) => (t === 2 || t === 13 ? 'v' : t === 0 || t === 5 || t === 15 ? 't' : null);

  const cats = srcChannels.filter((c) => c?.type === 4)
    .sort((a, b) => (a.position || 0) - (b.position || 0));
  const byParent = new Map();
  const loose = [];
  let skippedChannels = 0;
  for (const ch of srcChannels) {
    if (ch?.type === 4) continue;
    const type = typeOf(ch?.type);
    const name = String(ch?.name || '').trim().slice(0, 100);
    if (!type || !name) { skippedChannels += 1; continue; }
    const opts = {};
    const mode = modeOf(ch) || (ch.type === 5 ? 'readonly' : null);
    if (mode) opts.mode = mode;
    if (type === 't' && ch.topic) opts.topic = String(ch.topic).slice(0, 1024);
    if (ch.rate_limit_per_user) opts.slow = Number(ch.rate_limit_per_user) || 0;
    const entry = Object.keys(opts).length ? [name, type, opts] : [name, type];
    const parent = ch.parent_id != null ? String(ch.parent_id) : null;
    if (parent && cats.some((c) => String(c.id) === parent)) {
      if (!byParent.has(parent)) byParent.set(parent, []);
      byParent.get(parent).push({ pos: ch.position || 0, entry });
    } else loose.push({ pos: ch.position || 0, entry });
  }

  const categories = [];
  let droppedCats = 0;
  let droppedChannels = 0;
  const pushCat = (name, list) => {
    if (categories.length >= MAX_CATS) { droppedCats += 1; droppedChannels += list.length; return; }
    const sorted = list.sort((a, b) => a.pos - b.pos).map((x) => x.entry);
    if (sorted.length > MAX_CH) droppedChannels += sorted.length - MAX_CH;
    categories.push({ name: String(name || 'تصنيف').trim().slice(0, 100), channels: sorted.slice(0, MAX_CH) });
  };
  for (const c of cats) pushCat(c.name, byParent.get(String(c.id)) || []);
  if (loose.length) pushCat('📂 | قنوات', loose);

  const data = { roles, categories };
  return {
    title: String(tpl?.name || src.name || 'قالب Discord').trim().slice(0, 100),
    description: String(tpl?.description || '').trim().slice(0, 500),
    usageCount: Number(tpl?.usage_count) || 0,
    data,
    counts: templateCounts(data),
    truncated: { roles: droppedRoles, categories: droppedCats, channels: droppedChannels, skippedChannels },
  };
}

export async function fetchDiscordTemplate(code) {
  const url = `https://discord.com/api/v10/guilds/templates/${encodeURIComponent(code)}`;
  const attempt = (headers) => fetch(url, { headers, cache: 'no-store', signal: AbortSignal.timeout(10000) });
  let r = await attempt({ 'User-Agent': 'MeGzDashboard (template import)' });
  // القالب العام بييجي من غير توكن؛ لو ديسكورد طلب مصادقة بنجرب توكن البوت server-side
  if ((r.status === 401 || r.status === 403) && process.env.DISCORD_BOT_TOKEN) {
    r = await attempt({
      'User-Agent': 'MeGzDashboard (template import)',
      Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
    });
  }
  if (r.status === 404) return { error: 'الكود ده مش موجود أو القالب اتمسح من ديسكورد.', status: 404 };
  if (!r.ok) return { error: `ديسكورد رد بخطأ (HTTP ${r.status}) — جرّب تاني بعد شوية.`, status: 502 };
  const tpl = await r.json().catch(() => null);
  if (!tpl?.serialized_source_guild) return { error: 'رد ديسكورد مش قالب صالح.', status: 502 };
  return { template: tpl };
}

const rowToTemplate = (r) => ({
  id: r.id,
  key: r.key,
  code: r.code,
  icon: r.icon || '🧩',
  title: r.title,
  cat: r.cat || 'مضافة',
  desc: r.description || '',
  premium: !!r.premium,
  enabled: !!r.enabled,
  custom: true,
  roles: r.data?.roles || [],
  categories: r.data?.categories || [],
  counts: templateCounts({ roles: r.data?.roles || [], categories: r.data?.categories || [] }),
  created_at: r.created_at,
});

export async function listCustomTemplates({ enabledOnly = false } = {}) {
  await ensureCustomTemplates();
  const { rows } = await q(
    `SELECT * FROM custom_templates ${enabledOnly ? 'WHERE enabled=TRUE' : ''} ORDER BY created_at DESC`);
  return rows.map(rowToTemplate);
}

export async function getCustomTemplate(key) {
  await ensureCustomTemplates();
  const { rows } = await q(
    'SELECT * FROM custom_templates WHERE key=$1 AND enabled=TRUE', [String(key || '')]);
  return rows[0] ? rowToTemplate(rows[0]) : null;
}
