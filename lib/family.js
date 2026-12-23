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
  { bot_id: 'quran', role: 'quran', label: 'إذاعة القرآن', gate: 'service', service: 'quranradio' },
  { bot_id: 'voice', role: 'voice', label: 'حارس الصوت', gate: 'service', service: 'voiceguard' },
];
export const MUSIC_BOTS = ['main', 'pop', 'rock', 'jazz'];
export const normMusicBot = (v) => (MUSIC_BOTS.includes(v) ? v : 'main');

const P = { VIEW: 1024, SEND: 2048, EMBED: 16384, MANAGE_MSG: 8192, CONNECT: 1048576, SPEAK: 2097152, VAD: 33554432, MOVE: 16777216, MUTE: 4194304, DEAFEN: 8388608, KICK: 2, MODERATE: 1099511627776 };
export function invitePerms(role) {
  if (role === 'voice') return P.VIEW + P.SEND + P.EMBED + P.MANAGE_MSG + P.CONNECT + P.SPEAK + P.VAD + P.MOVE + P.MUTE + P.DEAFEN + P.KICK + P.MODERATE;
  return P.VIEW + P.SEND + P.EMBED + P.CONNECT + P.SPEAK + P.VAD; // music / quran / main (main دعوته الأصلية من مكانها)
}
export const inviteUrl = (clientId, role) =>
  clientId ? `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=${invitePerms(role)}&scope=bot%20applications.commands` : null;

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
      name: b?.name || s?.name || f.label, tag: s?.tag ?? null,
      online: !!hb && Date.now() - new Date(hb).getTime() < 180000,
      guilds: s?.guild_count ?? null, ping: s?.ping ?? null, lastHeartbeat: hb,
      client_id: b?.client_id || null, invite: inviteUrl(b?.client_id, f.role),
    };
  });
}
