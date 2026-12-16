import { q } from './db';

// تحديثات البوت: سجل إصدارات يديره المالك من لوحة الأدمن،
// ويُنشر اختياريًا في روم إشعارات Discord. البنود مصنفة: زادت/اتعدلت/اتحذفت.
export async function ensureBotUpdates() {
  await q(`CREATE TABLE IF NOT EXISTS bot_updates (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    version TEXT DEFAULT '',
    added JSONB DEFAULT '[]'::jsonb,
    changed JSONB DEFAULT '[]'::jsonb,
    removed JSONB DEFAULT '[]'::jsonb,
    status TEXT DEFAULT 'draft',
    channel_id TEXT,
    message_id TEXT,
    created_by TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    published_at TIMESTAMPTZ
  )`);
  await q(`CREATE INDEX IF NOT EXISTS bot_updates_status_idx ON bot_updates(status, id DESC)`);
}

const lines = (v) => {
  const arr = Array.isArray(v) ? v : String(v || '').split(/\r?\n/);
  return arr.map((s) => String(s).trim().slice(0, 300)).filter(Boolean).slice(0, 30);
};

export function normalizeUpdate(b) {
  const title = String(b?.title || '').trim().slice(0, 160);
  if (!title) return { error: 'اكتب عنوان التحديث الأول.' };
  const added = lines(b.added), changed = lines(b.changed), removed = lines(b.removed);
  if (!added.length && !changed.length && !removed.length) {
    return { error: 'اكتب بند واحد على الأقل: خدمة زادت أو اتعدلت أو اتحذفت.' };
  }
  return {
    title,
    description: String(b.description || '').trim().slice(0, 2000),
    version: String(b.version || '').trim().slice(0, 40),
    added, changed, removed,
  };
}

const parseItems = (v) => {
  if (Array.isArray(v)) return v;
  try { const x = JSON.parse(v || '[]'); return Array.isArray(x) ? x : []; } catch { return []; }
};
export const shapeUpdate = (r) => r && ({
  ...r,
  added: parseItems(r.added), changed: parseItems(r.changed), removed: parseItems(r.removed),
  created_at: r.created_at?.toISOString ? r.created_at.toISOString() : r.created_at,
  updated_at: r.updated_at?.toISOString ? r.updated_at.toISOString() : r.updated_at,
  published_at: r.published_at?.toISOString ? r.published_at.toISOString() : r.published_at,
});

export async function listBotUpdates(publishedOnly = false) {
  await ensureBotUpdates();
  const { rows } = await q(
    `SELECT * FROM bot_updates ${publishedOnly ? "WHERE status='published'" : ''} ORDER BY id DESC LIMIT 100`);
  return rows.map(shapeUpdate);
}

export async function getUpdateSettings() {
  const { rows } = await q("SELECT value FROM platform_settings WHERE key='bot_updates_channel'");
  const v = rows[0]?.value;
  return v && typeof v === 'object' ? v : { guild_id: '', channel_id: '', channel_name: '' };
}

export async function saveUpdateSettings(s) {
  await q(
    `INSERT INTO platform_settings(key,value) VALUES('bot_updates_channel',$1::jsonb)
     ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`,
    [JSON.stringify(s)]);
}

export function updateEmbed(u) {
  const fields = [];
  const add = (name, items) => {
    if (items?.length) fields.push({ name, value: items.map((x) => `• ${x}`).join('\n').slice(0, 1024) });
  };
  add('🆕 خدمات زادت', u.added);
  add('🔧 خدمات اتعدلت', u.changed);
  add('🗑️ خدمات اتحذفت', u.removed);
  return {
    title: `🚀 تحديث جديد${u.version ? ` — ${u.version}` : ''}: ${u.title}`.slice(0, 256),
    description: u.description || undefined,
    color: 0xd4af37,
    fields,
    footer: { text: 'M̷e̷G̷z̷ — تحديثات البوت' },
    timestamp: new Date().toISOString(),
  };
}
