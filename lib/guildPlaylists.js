import { q } from './db';

let ready = null;
export function ensureGuildPlaylists() {
  ready ||= (async () => {
    await q(`CREATE TABLE IF NOT EXISTS guild_playlists (
      id SERIAL PRIMARY KEY, guild_id TEXT NOT NULL, name TEXT NOT NULL,
      items JSONB NOT NULL DEFAULT '[]', created_by TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW())`);
    await q('CREATE UNIQUE INDEX IF NOT EXISTS guild_playlists_name_uq ON guild_playlists(guild_id, lower(name))');
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
// سطر لكل عنصر: رابط قائمة كاملة أو رابط/اسم أغنية. فواصل عربية/إنجليزية كمان.
export function parseItems(text) {
  const raw = Array.isArray(text) ? text : String(text || '').split(/[\n،,]+/);
  const items = raw.map((x) => String(x?.query || x?.url || x || '').trim()).filter(Boolean).slice(0, 100);
  return items.map((query) => ({ query: query.slice(0, 500) }));
}
export function validatePlaylist(name, itemsText) {
  const cleanName = String(name || '').trim().slice(0, 60);
  if (!cleanName) return { error: 'اكتب اسم البلاي ليست' };
  const items = parseItems(itemsText);
  if (!items.length) return { error: 'ضيف رابط قائمة أو أغنية واحدة على الأقل (سطر لكل عنصر)' };
  return { name: cleanName, items };
}
