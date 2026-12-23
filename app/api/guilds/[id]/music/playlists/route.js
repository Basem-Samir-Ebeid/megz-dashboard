import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { getChannels } from '@/lib/discord';
import { logActivity } from '@/lib/platform';
import { ensureGuildPlaylists, validatePlaylist } from '@/lib/guildPlaylists';
import { normMusicBot } from '@/lib/family';

export const dynamic = 'force-dynamic';

// جلب رومات السيرفر من Discord قد يفشل مؤقتًا (rate limit 429 غالبًا لأن
// صفحات الداشبورد تجلب القنوات كثيرًا)، و getChannels ترجع null عند أي
// فشل. من غير معالجة كان الفشل المؤقت يظهر كأنه «مفيش رومات صوتية»
// ويمنع التشغيل برسالة «الروم الصوتية مش موجودة» رغم وجودها فعليًا.
// الحل: إعادة محاولة قصيرة + كاش لآخر قائمة ناجحة لكل سيرفر، والتمييز
// بين «فشل الجلب» (null) و«لا توجد رومات» (قائمة فارغة فعلًا).
const chanCache = (globalThis.__megzPlaylistChans ||= new Map());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchChannels(gid) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const channels = await getChannels(gid).catch(() => null);
    if (Array.isArray(channels)) {
      chanCache.set(gid, { channels, at: Date.now() });
      return channels;
    }
    if (attempt < 2) await sleep(700 * (attempt + 1));
  }
  const cached = chanCache.get(gid);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.channels;
  return null; // فشل جلب حقيقي، مش قائمة فارغة
}

const voiceOf = (channels) => (Array.isArray(channels) ? channels : [])
  .filter((c) => [2, 13].includes(c.type))
  .map((c) => ({ id: c.id, name: c.name, type: c.type }))
  .sort((a, b) => a.name.localeCompare(b.name, 'ar'));

export async function GET(req, { params }) {
  params = await params;
  const g = await guard(req, params.id, 'music', 'music');
  if (g.res) return g.res;
  await ensureGuildPlaylists();
  const [{ rows }, channels] = await Promise.all([
    q('SELECT id,name,items,updated_at FROM guild_playlists WHERE guild_id=$1 ORDER BY lower(name)', [params.id]),
    fetchChannels(params.id),
  ]);
  return NextResponse.json({
    ok: true,
    playlists: rows,
    voiceChannels: voiceOf(channels),
    voiceError: channels === null,
  });
}

export async function POST(req, { params }) {
  params = await params;
  const g = await guard(req, params.id, 'music', 'music');
  if (g.res) return g.res;
  let b; try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await ensureGuildPlaylists();
  const action = String(b.action || '');
  try {
    if (action === 'save') {
      const v = validatePlaylist(b.name, b.items);
      if (v.error) return bad(v.error);
      const count = await q('SELECT COUNT(*)::int AS n FROM guild_playlists WHERE guild_id=$1', [params.id]);
      if (!b.id && count.rows[0].n >= 50) return bad('وصلت لحد 50 بلاي ليست للسيرفر');
      let row;
      if (b.id) {
        const r = await q('UPDATE guild_playlists SET name=$3, items=$4, updated_at=NOW() WHERE guild_id=$1 AND id=$2 RETURNING id,name,items',
          [params.id, Number(b.id), v.name, JSON.stringify(v.items)]);
        row = r.rows[0]; if (!row) return bad('البلاي ليست مش موجودة', 404);
      } else {
        const r = await q('INSERT INTO guild_playlists(guild_id,name,items,created_by) VALUES($1,$2,$3,$4) RETURNING id,name,items',
          [params.id, v.name, JSON.stringify(v.items), g.session.user.id]);
        row = r.rows[0];
      }
      await logActivity(params.id, g.session.user, 'music', `حفظ بلاي ليست سيرفر: ${v.name}`);
      return NextResponse.json({ ok: true, playlist: row });
    }
    if (action === 'delete') {
      const r = await q('DELETE FROM guild_playlists WHERE guild_id=$1 AND id=$2 RETURNING name', [params.id, Number(b.id)]);
      if (!r.rows[0]) return bad('البلاي ليست مش موجودة', 404);
      await logActivity(params.id, g.session.user, 'music', `حذف بلاي ليست سيرفر: ${r.rows[0].name}`);
      return NextResponse.json({ ok: true });
    }
    if (action === 'play') {
      const channelId = String(b.channel_id || '');
      if (!/^\d{15,25}$/.test(channelId)) return bad('اختار روم صوتية');
      const { rows: [pl] } = await q('SELECT id,name FROM guild_playlists WHERE guild_id=$1 AND id=$2', [params.id, Number(b.id)]);
      if (!pl) return bad('البلاي ليست مش موجودة', 404);
      // من غير جلب قنوات هنا: الجلب كان بيضيف ثواني (وإعادة محاولات عند
      // rate limit) على كل ضغطة تشغيل. البوت نفسه يتحقق من الروم
      // وصلاحياته داخل السيرفر عند التنفيذ ويرجع رسالة واضحة لو غلط.
      const vc = { id: channelId, name: channelId };
      const { rows: [c] } = await q("SELECT COUNT(*)::int AS n FROM bot_commands WHERE guild_id=$1 AND status IN ('pending','running')", [params.id]);
      if (c.n >= 10) return bad('فيه أوامر كتير بانتظار التنفيذ، استنى شوية.');
      const { rows: [r] } = await q(
        "INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,'music_playlist',$2,$3,$4) RETURNING id",
        [params.id, JSON.stringify({ playlist_id: pl.id, channel_id: channelId, target_bot: normMusicBot(b.target_bot) }), g.session.user.id, g.session.user.name || null]);
      // إشعار فوري للبوت (LISTEN) — من غيره الأمر كان بيستنى دورة
      // الاستطلاع الاحتياطية (5 دقايق) وده سبب تأخير التشغيل ربع ساعة
      // مع تراكم أوامر. best-effort: الاستطلاع احتياطي لو فشل.
      try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
      await logActivity(params.id, g.session.user, 'music', `تشغيل بلاي ليست ${pl.name} في ${vc.name} من اللوحة`);
      return NextResponse.json({ ok: true, id: r.id });
    }
    return bad('أمر غير معروف');
  } catch (e) {
    if (e?.code === '23505') return bad('فيه بلاي ليست بنفس الاسم أصلًا');
    console.error('[guild-playlists]', e);
    return bad('حصل خطأ، جرّب تاني', 500);
  }
}
