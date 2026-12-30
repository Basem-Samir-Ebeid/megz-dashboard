import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { normMusicBot } from '@/lib/family';
import { enqueueBotCommand } from '@/lib/botCommands';

export const dynamic = 'force-dynamic';

const ACTIONS = ['pause', 'resume', 'skip', 'prev', 'stop', 'shuffle', 'volume', 'loop', 'play', 'clear', 'remove', 'filter'];

// قراءة صف حالة موسيقى لبوت بعينه بعمود bot_role الجديد (main/pop/rock/jazz)
// اللي البوت بيضيفه على music_state/music_sessions/music_request_panel.
// توافق خلفي: لو العمود لسه مش موجود (قبل تركيب زيب البوت) بنقرأ الصف
// الوحيد القديم بمفتاح guild_id زي ما كنا، وlegacy=true في الرد.
// لو الجدول نفسه مش موجود بنرجع null من غير ما الصفحة تقع.
async function readBotRow(table, guildId, target, freshSql = '') {
  try {
    const { rows: [row] } = await q(
      `SELECT *, bot_role FROM ${table} WHERE guild_id=$1 AND bot_role=$2 ${freshSql}`, [guildId, target]);
    return { row: row || null, legacy: false };
  } catch (e) {
    if (e?.code === '42P01') return { row: null, legacy: false }; // الجدول لسه مش موجود
    if (e?.code !== '42703') throw e; // غير عمود bot_role المفقود: خطأ حقيقي
    try {
      const { rows: [row] } = await q(
        `SELECT * FROM ${table} WHERE guild_id=$1 ${freshSql}`, [guildId]);
      return { row: row || null, legacy: true };
    } catch (e2) {
      if (e2?.code === '42P01') return { row: null, legacy: true };
      throw e2;
    }
  }
}

// من صفوف الجلسة/اللوحة بنرجع بس حقول التعريف الآمنة للعرض
const pickRow = (row) => row ? {
  bot_role: row.bot_role || null,
  channel_id: row.channel_id || null,
  message_id: row.message_id || null,
  updated_at: row.updated_at || null,
} : null;

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'music', 'music');
  if (g.res) return g.res;
  const target = normMusicBot(new URL(req.url).searchParams.get('bot'));
  const [st, session, panel, { rows: cmds }] = await Promise.all([
    readBotRow('music_state', params.id, target, "AND updated_at > NOW() - interval '25 seconds'"),
    readBotRow('music_sessions', params.id, target),
    readBotRow('music_request_panel', params.id, target),
    q("SELECT id, kind, status, result, payload FROM bot_commands WHERE guild_id=$1 AND kind LIKE 'music_%' ORDER BY id DESC LIMIT 10", [params.id]),
  ]);
  // أوامر البوت المختار بس (الأوامر القديمة بلا target_bot بتاعة الرئيسي)
  const commands = cmds
    .filter((c) => normMusicBot(c.payload?.target_bot) === target)
    .slice(0, 3)
    .map(({ payload, ...c }) => c);
  let bot = null;
  try { bot = (await q("SELECT (last_heartbeat > NOW() - interval '3 minutes') AS online FROM bot_family_status WHERE bot_id=$1", [target])).rows[0]; } catch {}
  if (!bot && target === 'main') bot = (await q("SELECT (last_heartbeat > NOW() - interval '90 seconds') AS online FROM bot_status WHERE id=1")).rows[0];
  return NextResponse.json({
    ok: true,
    bot_role: target,
    state: st.row?.state || null,
    state_bot_role: st.row?.bot_role || (st.legacy ? null : target),
    legacy_state: st.legacy,
    session: pickRow(session.row),
    request_panel: pickRow(panel.row),
    commands,
    online: !!bot?.online,
  });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, 'music', 'music');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const action = String(b.action || '');
  if (!ACTIONS.includes(action)) return bad('أمر غير معروف');
  const payload = { target_bot: normMusicBot(b.target_bot) };
  if (action === 'volume') payload.value = Math.max(1, Math.min(100, Math.round(Number(b.value) || 50)));
  if (action === 'loop') { if (!['off', 'track', 'queue'].includes(b.value)) return bad('نمط غلط'); payload.value = b.value; }
  if (action === 'play') { payload.query = String(b.query || '').trim().slice(0, 300); if (!payload.query) return bad('اكتب اسم الأغنية أو الرابط'); }
  if (action === 'filter') { if (!['off','bassboost','nightcore','8d','karaoke','vaporwave','lofi'].includes(b.value)) return bad('فلتر غير معروف'); payload.value = b.value; }
  if (action === 'remove') payload.index = Math.max(0, Math.min(500, Math.round(Number(b.index) || 0)));
  const { rows: [c] } = await q("SELECT COUNT(*)::int AS n FROM bot_commands WHERE guild_id=$1 AND status IN ('pending','running')", [params.id]);
  if (c.n >= 10) return bad('فيه أوامر كتير بانتظار التنفيذ، استنى شوية.');
  const r = { id: await enqueueBotCommand(params.id, `music_${action}`, payload, g.session.user.id, g.session.user.name || null) };
  if (['play', 'stop', 'clear'].includes(action)) await logActivity(params.id, g.session.user, 'music', `تحكم موسيقى من اللوحة: ${action}`);
  return NextResponse.json({ ok: true, id: r.id });
}
