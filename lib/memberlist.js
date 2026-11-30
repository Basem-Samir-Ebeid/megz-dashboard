import { avatarOf, listMembers } from '@/lib/discord';

export const MAXLIST = 5000;
const cache = (globalThis.__megzMemberCache ||= new Map());
export const memberView = (m) => ({ id: m.user.id, name: m.nick || m.user.global_name || m.user.username, username: m.user.username, avatar: avatarOf(m.user), joined_at: m.joined_at || null, timeout_until: m.communication_disabled_until || null });

// كل أعضاء السيرفر (من غير البوتات) لحد MAXLIST، كاش دقيقة
export async function allMembers(gid) {
  const c = cache.get(gid);
  if (c && Date.now() - c.t < 60000) return c;
  let out = [], after = '', truncated = false;
  for (let i = 0; i < MAXLIST / 1000; i++) {
    const r = await listMembers(gid, after);
    if (!r.ok) { if (!out.length) return { error: true }; break; }
    const page = r.data || [];
    out = out.concat(page.filter((m) => m?.user && !m.user.bot));
    if (page.length < 1000) break;
    after = page[page.length - 1].user.id;
    if (i === MAXLIST / 1000 - 1) truncated = true;
  }
  const v = { t: Date.now(), members: out.map(memberView).sort((a, b) => a.name.localeCompare(b.name)), truncated };
  cache.set(gid, v);
  return v;
}
