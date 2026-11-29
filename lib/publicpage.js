import { q, ensure } from '@/lib/db';
import { readValues } from '@/lib/config';

export const needXp = (l) => 5 * l * l + 50 * l + 100;
const ID = /^\d{15,25}$/;
export const okId = (s) => ID.test(String(s || ''));

// الصفحة العامة شغالة بس لو السيرفر فعّلها من إعدادات المستويات
export async function publicGuild(id) {
  if (!okId(id)) return null;
  await ensure();
  const { rows: [bg] } = await q('SELECT name, icon FROM bot_guilds WHERE guild_id=$1', [id]).catch(() => ({ rows: [] }));
  if (!bg) return null;
  const v = await readValues(id, 'levels').catch(() => ({}));
  if (!v.public_page) return null;
  return { id, name: bg.name || 'Server', icon: bg.icon || null };
}
