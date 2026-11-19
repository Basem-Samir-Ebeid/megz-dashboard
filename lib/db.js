import pg from 'pg';

const g = globalThis;
export const pool = (g.__megzPool ||= new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 3,
}));
export const q = (text, params) => pool.query(text, params);

// نفس جداول البوت (CREATE IF NOT EXISTS) + جدول الجلسات
export function ensure() {
  return (g.__megzReady ||= (async () => {
    await q(`CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY, user_data JSONB, guilds JSONB, expires_at TIMESTAMPTZ)`);
    await q(`CREATE TABLE IF NOT EXISTS guild_settings (
      guild_id TEXT PRIMARY KEY, welcome_channel TEXT, welcome_message TEXT,
      leave_channel TEXT, autorole TEXT, log_channel TEXT, ticket_category TEXT, ticket_role TEXT,
      automod_links BOOLEAN DEFAULT FALSE, automod_spam BOOLEAN DEFAULT FALSE, automod_words TEXT DEFAULT '')`);
    await q(`CREATE TABLE IF NOT EXISTS warnings (
      id SERIAL PRIMARY KEY, guild_id TEXT, user_id TEXT, mod_id TEXT, reason TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW())`);
    await q(`CREATE TABLE IF NOT EXISTS users (
      guild_id TEXT, user_id TEXT, xp INTEGER DEFAULT 0, level INTEGER DEFAULT 0,
      balance BIGINT DEFAULT 0, last_daily TIMESTAMPTZ, last_work TIMESTAMPTZ,
      PRIMARY KEY (guild_id, user_id))`);
    await q(`CREATE TABLE IF NOT EXISTS giveaways (
      id SERIAL PRIMARY KEY, guild_id TEXT, channel_id TEXT, message_id TEXT, prize TEXT,
      winners INTEGER DEFAULT 1, ends_at TIMESTAMPTZ, ended BOOLEAN DEFAULT FALSE)`);
    await q(`ALTER TABLE guild_settings ADD COLUMN IF NOT EXISTS channels_default_off BOOLEAN DEFAULT FALSE`);
    await q(`CREATE TABLE IF NOT EXISTS channel_rules (
      guild_id TEXT, channel_id TEXT, services TEXT[] DEFAULT '{}', PRIMARY KEY (guild_id, channel_id))`);
    await q(`CREATE TABLE IF NOT EXISTS service_config (
      guild_id TEXT, service TEXT, config JSONB DEFAULT '{}', PRIMARY KEY (guild_id, service))`);
    await q(`CREATE TABLE IF NOT EXISTS backups (
      id SERIAL PRIMARY KEY, guild_id TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), kind TEXT, data JSONB)`);
    await q(`CREATE TABLE IF NOT EXISTS bot_status (
      id INTEGER PRIMARY KEY, last_heartbeat TIMESTAMPTZ, guild_count INTEGER,
      ping INTEGER, started_at TIMESTAMPTZ, tag TEXT)`);
    await q(`CREATE TABLE IF NOT EXISTS bot_guilds (
      guild_id TEXT PRIMARY KEY, name TEXT, icon TEXT, member_count INTEGER,
      updated_at TIMESTAMPTZ DEFAULT NOW())`);
  })().catch((e) => { g.__megzReady = null; throw e; }));
}
