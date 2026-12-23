import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { searchMembers, getMember, getUsers } from '@/lib/discord';
import { BADGE_DEFS } from '@/components/BadgesStats';

export const dynamic = 'force-dynamic';

// منح/سحب الشارات يدويًا من الداشبورد (خدمة achievements).
// الشارة نفسها بتتكتب في جدول badges بتاع البوت، فالنقاط والندرة
// ولوحة الجامعين بيتحسبوا منها تلقائيًا. السحب بيسجل في badge_revoked
// عشان مسح البوت التلقائي ما يرجّعش شارة اتسحبت يدويًا، والمنح اليدوي
// بيمسح السجل ده. كل حركة بتتسجل في badge_grants_log + audit_log،
// والمنح بيبعت أمر badge_announce للبوت عشان يعلن بنفس التوجلز.
let ready = null;
function ensureBadgeTables() {
  ready ||= (async () => {
    await q(`CREATE TABLE IF NOT EXISTS badges (
      guild_id TEXT, user_id TEXT, badge TEXT, awarded_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (guild_id, user_id, badge))`);
    await q(`CREATE TABLE IF NOT EXISTS badge_revoked (
      guild_id TEXT, user_id TEXT, badge TEXT, revoked_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (guild_id, user_id, badge))`);
    await q(`CREATE TABLE IF NOT EXISTS badge_grants_log (
      id SERIAL PRIMARY KEY, guild_id TEXT, user_id TEXT, badge TEXT,
      action TEXT, actor_id TEXT, actor_name TEXT, created_at TIMESTAMPTZ DEFAULT NOW())`);
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

async function recentLog(guildId) {
  const { rows } = await q(
    `SELECT user_id, badge, action, actor_name, created_at FROM badge_grants_log
     WHERE guild_id=$1 ORDER BY id DESC LIMIT 15`, [guildId]).catch(() => ({ rows: [] }));
  const names = await getUsers(rows.map((r) => r.user_id)).catch(() => ({}));
  return rows.map((r) => ({
    userId: r.user_id,
    userName: names[r.user_id]?.username || r.user_id,
    badge: r.badge,
    action: r.action,
    actorName: r.actor_name || '',
    at: r.created_at?.toISOString ? r.created_at.toISOString() : r.created_at,
  }));
}

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'achievements');
  if (g.res) return g.res;
  await ensureBadgeTables();
  const url = new URL(req.url);
  const query = (url.searchParams.get('q') || '').trim().slice(0, 60);
  const userId = url.searchParams.get('userId') || '';

  if (query) {
    const r = await searchMembers(params.id, query).catch(() => null);
    const members = (r?.ok && Array.isArray(r.data) ? r.data : [])
      .filter((m) => m.user && !m.user.bot)
      .map((m) => ({
        id: m.user.id,
        name: m.nick || m.user.global_name || m.user.username,
        username: m.user.username,
      }));
    return NextResponse.json({ ok: true, members });
  }
  if (userId) {
    if (!/^\d{17,20}$/.test(userId)) return bad('عضو غير صالح');
    const { rows } = await q('SELECT badge FROM badges WHERE guild_id=$1 AND user_id=$2', [params.id, userId]);
    return NextResponse.json({ ok: true, owned: rows.map((r) => r.badge) });
  }
  return NextResponse.json({ ok: true, log: await recentLog(params.id) });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'achievements');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const action = String(b.action || '');
  const userId = String(b.userId || '');
  const badge = String(b.badge || '');
  if (!['grant', 'revoke'].includes(action)) return bad('حركة غير معروفة');
  if (!/^\d{17,20}$/.test(userId)) return bad('اختار عضو الأول');
  if (!BADGE_DEFS[badge]) return bad('شارة غير معروفة');
  const member = await getMember(params.id, userId).catch(() => null);
  if (!member?.ok || !member.data?.user || member.data.user.bot) return bad('العضو ده مش موجود في السيرفر');
  const userName = member.data.nick || member.data.user.global_name || member.data.user.username;
  const [icon, name, points] = BADGE_DEFS[badge];
  await ensureBadgeTables();

  let changed = false;
  if (action === 'grant') {
    const r = await q(
      'INSERT INTO badges(guild_id,user_id,badge) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',
      [params.id, userId, badge]);
    changed = !!r.rowCount;
    // المنح اليدوي بيلغي أي سحب يدوي سابق عشان المسح ما يتعارضش
    await q('DELETE FROM badge_revoked WHERE guild_id=$1 AND user_id=$2 AND badge=$3', [params.id, userId, badge]);
    if (changed) {
      // إعلان من البوت بنفس توجلز الخدمة (بيسكت لو الإعلان مقفول/مفيش روم)
      await q(
        "INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,'badge_announce',$2,$3,$4)",
        [params.id, JSON.stringify({ user_id: userId, badge }), g.session.user.id, g.session.user.name || null],
      ).catch(() => {});
      try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
    }
  } else {
    const r = await q('DELETE FROM badges WHERE guild_id=$1 AND user_id=$2 AND badge=$3', [params.id, userId, badge]);
    changed = !!r.rowCount;
    if (changed) {
      await q(
        `INSERT INTO badge_revoked(guild_id,user_id,badge) VALUES($1,$2,$3)
         ON CONFLICT (guild_id,user_id,badge) DO UPDATE SET revoked_at=NOW()`,
        [params.id, userId, badge]);
    }
  }

  if (changed) {
    await q(
      'INSERT INTO badge_grants_log(guild_id,user_id,badge,action,actor_id,actor_name) VALUES($1,$2,$3,$4,$5,$6)',
      [params.id, userId, badge, action, g.session.user.id, g.session.user.name || null],
    ).catch(() => {});
    await logActivity(params.id, g.session.user, 'achievements',
      `${action === 'grant' ? 'منح' : 'سحب'} شارة ${icon} ${name} ${action === 'grant' ? 'لـ' : 'من'} ${userName} يدويًا من اللوحة`);
  }

  const { rows } = await q('SELECT badge FROM badges WHERE guild_id=$1 AND user_id=$2', [params.id, userId]);
  return NextResponse.json({
    ok: true,
    changed,
    already: action === 'grant' && !changed,
    missing: action === 'revoke' && !changed,
    message: changed
      ? (action === 'grant' ? `اتمنحت ${icon} ${name} (+${points} نقطة) لـ ${userName}` : `اتسحبت ${icon} ${name} من ${userName}`)
      : (action === 'grant' ? `${userName} معاه الشارة دي أصلًا` : `${userName} مش معاه الشارة دي`),
    owned: rows.map((r) => r.badge),
    log: await recentLog(params.id),
  });
}
