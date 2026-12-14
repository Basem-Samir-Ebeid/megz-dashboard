import { q, ensure } from '@/lib/db';
import { readValues } from '@/lib/config';

export const needXp = (l) => 5 * l * l + 50 * l + 100;
const ID = /^\d{15,25}$/;
export const okId = (s) => ID.test(String(s || ''));
const SLUG = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;

// الصفحة العامة شغالة بس لو السيرفر فعّلها من إعدادات المستويات.
// العنوان يقبل رقم السيرفر أو الرابط المخصص (slug) المحجوز في leaderboard_slugs.
export async function publicGuild(idOrSlug) {
  await ensure();
  let id = String(idOrSlug || '');
  let slug = null;
  if (!okId(id)) {
    const s = id.trim().toLowerCase();
    if (!SLUG.test(s)) return null;
    const { rows: [row] } = await q(
      'SELECT guild_id FROM leaderboard_slugs WHERE slug=$1', [s]).catch(() => ({ rows: [] }));
    if (!row?.guild_id) return null;
    id = row.guild_id;
    slug = s;
  }
  const { rows: [bg] } = await q('SELECT name, icon FROM bot_guilds WHERE guild_id=$1', [id]).catch(() => ({ rows: [] }));
  if (!bg) return null;
  const v = await readValues(id, 'levels').catch(() => ({}));
  if (!v.public_page) return null;
  return { id, slug: slug || v.lb_slug || null, name: bg.name || 'Server', icon: bg.icon || null };
}
