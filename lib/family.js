// عائلة بوتات MêGz: main + pop/rock/jazz (MeGz Pop/Rock/Jazz) + quran + voice.
// الحالة من bot_family_status (بيكتبها كل بوت)، والـclient_id من family_bots
// (المالك بيخزنه من لوحة الأدمن). كله catch-guarded: الجداول ممكن ما تكونش
// موجودة قبل ما البوتات الجديدة تشتغل أول مرة.
import { q } from './db';

export const FAMILY = [
  { bot_id: 'main', role: 'main', label: 'البوت الرئيسي' },
  { bot_id: 'pop', role: 'music', label: 'MeGz Pop', gate: 'free', service: 'music' },
  { bot_id: 'rock', role: 'music', label: 'MeGz Rock', gate: 'subscription', service: 'music' },
  { bot_id: 'jazz', role: 'music', label: 'MeGz Jazz', gate: 'subscription', service: 'music' },
  { bot_id: 'quran', role: 'quran', label: 'MeGz Islamic', gate: 'service', service: 'quranradio' },
  { bot_id: 'voice', role: 'voice', label: 'حارس الصوت', gate: 'service', service: 'voiceguard' },
];
export const MUSIC_BOTS = ['main', 'pop', 'rock', 'jazz'];
export const normMusicBot = (v) => (MUSIC_BOTS.includes(v) ? v : 'main');

// كل بوتات العيلة تتضاف بصلاحية Administrator (8) بقرار المالك — اللي بيضيف البوت بيوافق عليها في شاشة Discord.
export function invitePerms() { return 8; }
export const inviteUrl = (clientId, role) =>
  clientId ? `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=${invitePerms(role)}&scope=bot%20applications.commands` : null;

// البوت الرئيسي: لو الـclient_id مش متخزن في family_bots بنرجع لClient ID العلني بتاعه
// (نفس الافتراضي في lib/discord.js) عشان كارت الرئيسي في صفحة العيلة يبقى له رابط إضافة دايمًا.
const MAIN_CLIENT_ID = process.env.DISCORD_CLIENT_ID || '1572890309623283842';

export async function ensureFamilyBots() {
  await q('CREATE TABLE IF NOT EXISTS family_bots(bot_id TEXT PRIMARY KEY, client_id TEXT, name TEXT)').catch(() => {});
}

// [{bot_id,role,name,online,guilds,ping,lastHeartbeat,client_id,invite}]
export async function getFamily() {
  let status = [], stored = [];
  try { status = (await q('SELECT * FROM bot_family_status')).rows; } catch {}
  try { await ensureFamilyBots(); stored = (await q('SELECT * FROM family_bots')).rows; } catch {}
  const sm = Object.fromEntries(status.map((r) => [r.bot_id, r]));
  const fm = Object.fromEntries(stored.map((r) => [r.bot_id, r]));
  return FAMILY.map((f) => {
    const s = sm[f.bot_id], b = fm[f.bot_id];
    const hb = s?.last_heartbeat ?? null;
    return {
      bot_id: f.bot_id, role: s?.role || f.role, label: f.label, gate: f.gate || null, service: f.service || null,
      // الاسم المعروض موحّد: بوت القرآن اسمه MeGz Islamic في كل حتة مهما كان الاسم المخزن
      name: f.bot_id === 'quran' ? 'MeGz Islamic' : (b?.name || s?.name || f.label), tag: s?.tag ?? null,
      version: s?.version ?? null,
      dbConnections: s?.db_connections ?? s?.connections ?? null,
      dbConnectionLimit: s?.db_connection_limit ?? s?.connection_limit ?? null,
      online: !!hb && Date.now() - new Date(hb).getTime() < 180000,
      guilds: s?.guild_count ?? null, ping: s?.ping ?? null, lastHeartbeat: hb,
      client_id: b?.client_id || (f.bot_id === 'main' ? MAIN_CLIENT_ID : null),
      invite: inviteUrl(b?.client_id || (f.bot_id === 'main' ? MAIN_CLIENT_ID : null), f.role),
    };
  });
}
