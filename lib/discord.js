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

// صلاحيات ديسكورد بمسمياتها (رقم البت لكل صلاحية) — مصدر واحد لكل حسابات الصلاحيات في المشروع
export const PERMS = {
  CreateInstantInvite: 0n, KickMembers: 1n, BanMembers: 2n, Administrator: 3n,
  ManageChannels: 4n, ManageGuild: 5n, AddReactions: 6n, ViewAuditLog: 7n,
  ViewChannel: 10n, SendMessages: 11n, ManageMessages: 13n, EmbedLinks: 14n,
  AttachFiles: 15n, ReadMessageHistory: 16n, MentionEveryone: 17n, UseExternalEmojis: 18n,
  Connect: 20n, Speak: 21n, MoveMembers: 24n, ManageRoles: 28n, ManageWebhooks: 29n,
  ModerateMembers: 40n,
};
const flag = (name) => 1n << PERMS[name];
const hasPerm = (r, name) => { try { return (BigInt(r?.permissions || 0) & flag(name)) === flag(name); } catch { return false; } };

// صلاحيات دعوة البوت: قائمة مسماة واحدة بيتحسب منها الرقم (INVITE_PERMS) والرابط (inviteUrl)
const INVITE_PERMISSION_NAMES = [
  'ManageRoles', 'ManageChannels', 'KickMembers', 'BanMembers', 'ManageGuild',
  'ViewChannel', 'SendMessages', 'ManageMessages', 'EmbedLinks', 'AttachFiles',
  'ReadMessageHistory', 'UseExternalEmojis', 'AddReactions', 'Connect', 'Speak',
  'MoveMembers', 'ModerateMembers', 'ViewAuditLog', 'ManageWebhooks',
];
export const INVITE_PERMS = INVITE_PERMISSION_NAMES.reduce((a, n) => a | flag(n), 0n).toString();

// رابط دعوة البوت — مصدر واحد لكل الصفحات (القيمة الافتراضية هي Client ID العلني بتاع البوت)
export function inviteUrl() {
  const cid = process.env.DISCORD_CLIENT_ID || '1572890309623283842';
  return `https://discord.com/oauth2/authorize?client_id=${cid}&scope=bot%20applications.commands&permissions=${INVITE_PERMS}`;
}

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
const RISKY_NAMES = ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageWebhooks', 'ManageChannels', 'BanMembers', 'KickMembers', 'ManageMessages', 'MentionEveryone', 'ModerateMembers'];
export const isRiskyRole = (r) => RISKY_NAMES.some((n) => hasPerm(r, n));

// أخطر الصلاحيات: دي اللي بتمنع حفظ أي رتبة في إعدادات أي خدمة (lib/config.js)
export const DANGEROUS_ROLE_PERMS = ['Administrator', 'ManageGuild', 'ManageRoles', 'ManageWebhooks', 'MentionEveryone'];
export const isDangerousRole = (r) => DANGEROUS_ROLE_PERMS.some((n) => hasPerm(r, n));
export const dangerousPermsOf = (r) => DANGEROUS_ROLE_PERMS.filter((n) => hasPerm(r, n));

// أعلى Position لرتب البوت نفسه في السيرفر (null لو مقدرناش نحددها)
export async function getBotTopPosition(gid, roles) {
  if (!Array.isArray(roles)) return null;
  try {
    const me = await bot(`/guilds/${gid}/members/@me`);
    const mine = new Set(me?.roles || []);
    if (!mine.size) return null;
    return Math.max(0, ...roles.filter((r) => mine.has(r.id)).map((r) => r.position || 0));
  } catch { return null; }
}
export const listBans = (gid, after) => botCall('GET', `/guilds/${gid}/bans?limit=1000${after ? `&after=${after}` : ''}`);
export const unbanMember = (gid, uid, reason) => botCall('DELETE', `/guilds/${gid}/bans/${uid}`, null, reason);
