import crypto from 'crypto';
import { q, ensure } from './db';

// ===== خدمة البث المباشر (Kick + YouTube) — جداول مشتركة مع البوت =====
// البوت بينشئ نفس الجداول، والدّاشبورد بينشئها دفاعيًا (CREATE TABLE IF NOT EXISTS)
// عشان الصفحة والأوفرلاي يشتغلوا حتى قبل أول تشغيل للبوت بعد التحديث.

export const STREAM_EVENT_TYPES = ['live', 'follow', 'levelup', 'song', 'prediction', 'queue', 'tts', 'test'];

const DDL = [
  `CREATE TABLE IF NOT EXISTS stream_config (
     guild_id TEXT PRIMARY KEY, enabled BOOLEAN DEFAULT false, kick_channel TEXT,
     youtube_channel_id TEXT, discord_channel_id TEXT, points_per_min INT DEFAULT 10,
     role_rewards JSONB DEFAULT '[]', overlay_token TEXT, tts_enabled BOOLEAN DEFAULT false,
     songs_enabled BOOLEAN DEFAULT true, updated_at TIMESTAMPTZ)`,
  `CREATE TABLE IF NOT EXISTS stream_viewers (
     guild_id TEXT, platform TEXT, username TEXT, discord_id TEXT,
     points BIGINT DEFAULT 0, watch_minutes BIGINT DEFAULT 0, level INT DEFAULT 1,
     first_seen TIMESTAMPTZ, last_seen TIMESTAMPTZ,
     PRIMARY KEY (guild_id, platform, username))`,
  `CREATE TABLE IF NOT EXISTS stream_events (
     id BIGSERIAL PRIMARY KEY, guild_id TEXT, type TEXT, username TEXT, message TEXT,
     created_at TIMESTAMPTZ DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS song_queue (
     id BIGSERIAL PRIMARY KEY, guild_id TEXT, title TEXT, url TEXT, requested_by TEXT,
     status TEXT DEFAULT 'pending', created_at TIMESTAMPTZ DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS predictions (
     id BIGSERIAL PRIMARY KEY, guild_id TEXT, title TEXT, options JSONB,
     status TEXT DEFAULT 'open', winner INT, paid BOOLEAN DEFAULT false,
     created_at TIMESTAMPTZ DEFAULT now(), closes_at TIMESTAMPTZ)`,
  `CREATE TABLE IF NOT EXISTS prediction_bets (
     prediction_id BIGINT, guild_id TEXT, discord_id TEXT, option_idx INT, points BIGINT,
     PRIMARY KEY (prediction_id, discord_id))`,
  `CREATE TABLE IF NOT EXISTS viewer_queue (
     id BIGSERIAL PRIMARY KEY, guild_id TEXT, username TEXT, discord_id TEXT,
     status TEXT DEFAULT 'waiting', created_at TIMESTAMPTZ DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS stream_sessions (
     id BIGSERIAL PRIMARY KEY, guild_id TEXT, platform TEXT, title TEXT,
     started_at TIMESTAMPTZ DEFAULT now(), ended_at TIMESTAMPTZ)`,
  // فهارس القراءة المتكررة: بولينج الأوفرلاي كل 3 ثواني + بحث التوكن
  `CREATE UNIQUE INDEX IF NOT EXISTS stream_config_overlay_token_uq
     ON stream_config (overlay_token) WHERE overlay_token IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS stream_events_guild_id_idx ON stream_events (guild_id, id)`,
  `CREATE INDEX IF NOT EXISTS stream_viewers_guild_points_idx ON stream_viewers (guild_id, points DESC)`,
  `CREATE INDEX IF NOT EXISTS song_queue_guild_status_idx ON song_queue (guild_id, status, id)`,
  `CREATE INDEX IF NOT EXISTS predictions_guild_idx ON predictions (guild_id, id DESC)`,
  `CREATE INDEX IF NOT EXISTS prediction_bets_pred_idx ON prediction_bets (prediction_id, option_idx)`,
  `CREATE INDEX IF NOT EXISTS viewer_queue_guild_status_idx ON viewer_queue (guild_id, status, id)`,
  `CREATE INDEX IF NOT EXISTS stream_sessions_guild_idx ON stream_sessions (guild_id, started_at DESC)`,
];

let ready = null;
export function ensureStream() {
  ready ||= (async () => {
    await ensure();
    for (const sql of DDL) await q(sql);
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

export const newOverlayToken = () => crypto.randomBytes(24).toString('base64url');
export const isOverlayTokenShape = (t) => /^[A-Za-z0-9_-]{32,64}$/.test(String(t || ''));

// إعدادات السيرفر (تتنشئ بتوكن أوفرلاي عند أول فتح للصفحة)
export async function getStreamConfig(guildId) {
  await ensureStream();
  await q(
    `INSERT INTO stream_config(guild_id, overlay_token, updated_at) VALUES($1,$2,now())
     ON CONFLICT (guild_id) DO NOTHING`,
    [guildId, newOverlayToken()],
  );
  let { rows: [cfg] } = await q('SELECT * FROM stream_config WHERE guild_id=$1', [guildId]);
  if (cfg && !cfg.overlay_token) {
    const { rows } = await q(
      `UPDATE stream_config SET overlay_token=$2, updated_at=now()
       WHERE guild_id=$1 AND overlay_token IS NULL RETURNING *`,
      [guildId, newOverlayToken()],
    );
    cfg = rows[0] || (await q('SELECT * FROM stream_config WHERE guild_id=$1', [guildId])).rows[0];
  }
  return cfg;
}

// بحث الأوفرلاي بالتوكن: التوكن هو السر الوحيد، فالمقارنة الأخيرة ثابتة الزمن
// والرد على أي توكن غلط واحد (404) من غير أي معلومة إضافية.
export async function configByOverlayToken(token) {
  if (!isOverlayTokenShape(token)) return null;
  await ensureStream();
  const { rows: [cfg] } = await q('SELECT * FROM stream_config WHERE overlay_token=$1', [token]);
  if (!cfg?.overlay_token) return null;
  const a = Buffer.from(String(cfg.overlay_token));
  const b = Buffer.from(String(token));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return cfg;
}

// حد معدل مشترك لبحث توكن الأوفرلاي (صفحة HTML + API) بالـIP بس —
// تدوير توكنات وهمية ميفتحش عدّاد جديد، والبولينج الشرعي ~20/دقيقة فالحد 90.
const overlayHits = (globalThis.__megzOverlayHits ||= new Map());
export function overlayRateLimited(ip, max = 90, windowMs = 60000) {
  const now = Date.now();
  const key = String(ip || 'local');
  const arr = (overlayHits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  overlayHits.set(key, arr);
  if (overlayHits.size > 5000) for (const [k, v] of overlayHits) if (!v.length || now - v[v.length - 1] > windowMs) overlayHits.delete(k);
  return arr.length > max;
}

export async function pushStreamEvent(guildId, type, username, message) {
  const { rows: [ev] } = await q(
    'INSERT INTO stream_events(guild_id,type,username,message) VALUES($1,$2,$3,$4) RETURNING id',
    [guildId, type, username ? String(username).slice(0, 100) : null, message ? String(message).slice(0, 300) : null],
  );
  return ev;
}
