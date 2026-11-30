const API = 'https://discord.com/api/v10';
const MANAGE_GUILD = 0x20n, ADMIN = 0x8n;

export const canManage = (perms) => {
  const p = BigInt(perms || 0);
  return (p & ADMIN) === ADMIN || (p & MANAGE_GUILD) === MANAGE_GUILD;
};

export const iconUrl = (id, hash, size = 128) =>
  hash ? `https://cdn.discordapp.com/icons/${id}/${hash}.${hash.startsWith('a_') ? 'gif' : 'png'}?size=${size}` : null;

export const avatarOf = (u) => {
  if (!u) return 'https://cdn.discordapp.com/embed/avatars/0.png';
  if (u.avatar) return `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64`;
  return `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id) >> 22n) % 6n)}.png`;
};

async function bot(path) {
  const r = await fetch(API + path, {
    headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    cache: 'no-store',
  });
  return r.ok ? r.json() : null;
}
export const getChannels = (gid) => bot(`/guilds/${gid}/channels`);
const ownerCache = (globalThis.__megzOwners ||= new Map());
export async function getOwnerIds(ids) {
  await Promise.all(ids.filter((id) => !ownerCache.has(id)).map(async (id) => {
    const g = await bot(`/guilds/${id}`);
    if (g?.owner_id) ownerCache.set(id, g.owner_id);
  }));
  return Object.fromEntries(ids.map((id) => [id, ownerCache.get(id) || null]));
}
export const getRoles = (gid) => bot(`/guilds/${gid}/roles`);

const userCache = (globalThis.__megzUsers ||= new Map());
export async function getUsers(ids) {
  const uniq = [...new Set(ids.filter(Boolean))];
  await Promise.all(uniq.filter((id) => !userCache.has(id)).map(async (id) => {
    const u = await bot(`/users/${id}`);
    userCache.set(id, u ? { id, username: u.global_name || u.username, avatar: u.avatar } : { id, username: id, avatar: null });
  }));
  return Object.fromEntries(uniq.map((id) => [id, userCache.get(id)]));
}

// صلاحيات دعوة البوت
export const INVITE_PERMS = [28n, 4n, 1n, 2n, 5n, 10n, 11n, 13n, 14n, 15n, 16n, 18n, 6n, 20n, 21n, 24n, 40n, 7n, 29n]
  .reduce((a, b) => a | (1n << b), 0n).toString();

export async function patchMe(gid, body) {
  const r = await fetch(`${API}/guilds/${gid}/members/@me`, {
    method: 'PATCH', cache: 'no-store',
    headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (r.ok) return { ok: true };
  const j = await r.json().catch(() => ({}));
  return { ok: false, error: r.status === 403 ? 'البوت محتاج صلاحية Change Nickname.' : (j.message || 'فشل التطبيق (ديسكورد بيحدّد مرات تغيير الصورة).') };
}

export async function sendMessage(channelId, body) {
  const r = await fetch(`${API}/channels/${channelId}/messages`, {
    method: 'POST', cache: 'no-store',
    headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (r.ok) return { ok: true, data: await r.json() };
  return { ok: false, error: r.status === 403 ? 'البوت معندوش صلاحية الكتابة في الروم ده.' : r.status === 404 ? 'الروم مش موجود.' : 'فشل الإرسال.' };
}

// إدارة الأعضاء من الداشبورد (بنكلّم ديسكورد مباشرة بتوكن البوت)
async function botCall(method, path, body, reason) {
  const headers = { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` };
  if (body) headers['Content-Type'] = 'application/json';
  if (reason) headers['X-Audit-Log-Reason'] = encodeURIComponent(String(reason).slice(0, 400));
  const r = await fetch(API + path, { method, cache: 'no-store', headers, body: body ? JSON.stringify(body) : undefined });
  if (r.ok) return { ok: true, data: r.status === 204 ? null : await r.json().catch(() => null) };
  const j = await r.json().catch(() => ({}));
  return { ok: false, status: r.status, error: j.message || `HTTP ${r.status}` };
}
export const listMembers = (gid, after) => botCall('GET', `/guilds/${gid}/members?limit=1000${after ? `&after=${after}` : ''}`);
export const searchMembers = (gid, query) => botCall('GET', `/guilds/${gid}/members/search?query=${encodeURIComponent(query)}&limit=10`);
export const getMember = (gid, uid) => botCall('GET', `/guilds/${gid}/members/${uid}`);
export const getGuildInfo = (gid) => botCall('GET', `/guilds/${gid}?with_counts=true`);
export const banMember = (gid, uid, reason, deleteSeconds = 0) => botCall('PUT', `/guilds/${gid}/bans/${uid}`, { delete_message_seconds: deleteSeconds }, reason);
export const kickMember = (gid, uid, reason) => botCall('DELETE', `/guilds/${gid}/members/${uid}`, null, reason);
export const timeoutMember = (gid, uid, untilIso, reason) => botCall('PATCH', `/guilds/${gid}/members/${uid}`, { communication_disabled_until: untilIso }, reason);

export const createChannel = (gid, body, reason) => botCall('POST', `/guilds/${gid}/channels`, body, reason);
export const botRaw = botCall;

// صلاحيات خطيرة: مينفعش رتبة فيها أي منها تتدّي كمكافأة تلقائية (نفس قائمة البوت)
const RISKY_BITS = [0x8n, 0x20n, 0x10000000n, 0x10n, 0x4n, 0x2n, 0x2000n, 0x20000n, 0x10000000000n];
export const isRiskyRole = (r) => { try { const p = BigInt(r.permissions || 0); return RISKY_BITS.some((b) => (p & b) === b); } catch { return false; } };
export const listBans = (gid, after) => botCall('GET', `/guilds/${gid}/bans?limit=1000${after ? `&after=${after}` : ''}`);
export const unbanMember = (gid, uid, reason) => botCall('DELETE', `/guilds/${gid}/bans/${uid}`, null, reason);
