import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q, pool } from '@/lib/db';
import { getChannels, getRoles, isRiskyRole } from '@/lib/discord';
import { logActivity } from '@/lib/platform';
import { ensureStream, getStreamConfig, newOverlayToken, pushStreamEvent, STREAM_EVENT_TYPES } from '@/lib/stream';
import { notifyConfig } from '@/lib/notify';

export const dynamic = 'force-dynamic';

const SNOWFLAKE = /^\d{17,20}$/;
const str = (v, max) => String(v ?? '').trim().slice(0, max);

// اسم قناة Kick: نقبل الاسم لوحده أو رابط kick.com/name
function cleanKick(v) {
  let s = str(v, 200);
  if (!s) return '';
  s = s.replace(/^https?:\/\/(www\.)?kick\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  return /^[A-Za-z0-9_.-]{1,64}$/.test(s) ? s : null;
}
// معرّف قناة YouTube: UC… أو @handle أو رابط قناة
function cleanYoutube(v) {
  let s = str(v, 300);
  if (!s) return '';
  const m = s.match(/youtube\.com\/(channel\/(UC[\w-]{20,})|(@[\w.-]+))/i);
  if (m) s = m[2] || m[3];
  if (/^UC[\w-]{20,}$/.test(s) || /^@[\w.-]{3,30}$/.test(s)) return s;
  return null;
}

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const gid = params.id;
  const config = await getStreamConfig(gid);
  const [viewers, songs, predictions, bets, queue, session, totals] = await Promise.all([
    q(`SELECT platform, username, discord_id, points, watch_minutes, level, first_seen, last_seen
       FROM stream_viewers WHERE guild_id=$1 ORDER BY points DESC, watch_minutes DESC LIMIT 100`, [gid]),
    // النشطة كلها دايمًا (مهما كترت) + آخر 20 منتهية — عشان طلب قديم ميختفيش ورا الحد
    q(`SELECT id, title, url, requested_by, status, created_at FROM song_queue
       WHERE guild_id=$1 AND (status IN ('pending','approved')
         OR id IN (SELECT id FROM song_queue WHERE guild_id=$1 AND status NOT IN ('pending','approved') ORDER BY id DESC LIMIT 20))
       ORDER BY CASE status WHEN 'approved' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, id ASC`, [gid]),
    q(`SELECT id, title, options, status, winner, paid, created_at, closes_at FROM predictions
       WHERE guild_id=$1 AND (status='open'
         OR id IN (SELECT id FROM predictions WHERE guild_id=$1 AND status<>'open' ORDER BY id DESC LIMIT 20))
       ORDER BY CASE WHEN status='open' THEN 0 ELSE 1 END, id DESC`, [gid]),
    q(`SELECT b.prediction_id, b.option_idx, COUNT(*)::int AS bettors, COALESCE(SUM(b.points),0)::bigint AS points
       FROM prediction_bets b JOIN predictions p ON p.id=b.prediction_id
       WHERE b.guild_id=$1 AND (p.status='open'
         OR p.id IN (SELECT id FROM predictions WHERE guild_id=$1 AND status<>'open' ORDER BY id DESC LIMIT 20))
       GROUP BY b.prediction_id, b.option_idx`, [gid]),
    q(`SELECT id, username, discord_id, status, created_at FROM viewer_queue
       WHERE guild_id=$1 AND (status IN ('waiting','called')
         OR id IN (SELECT id FROM viewer_queue WHERE guild_id=$1 AND status NOT IN ('waiting','called') ORDER BY id DESC LIMIT 20))
       ORDER BY CASE status WHEN 'called' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END, id ASC`, [gid]),
    q(`SELECT id, platform, title, started_at FROM stream_sessions
       WHERE guild_id=$1 AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1`, [gid]),
    q(`SELECT COUNT(*)::int AS viewers, COALESCE(SUM(points),0)::bigint AS points,
              COALESCE(SUM(watch_minutes),0)::bigint AS watch_minutes
       FROM stream_viewers WHERE guild_id=$1`, [gid]),
  ]);
  return NextResponse.json({
    ok: true,
    config,
    viewers: viewers.rows,
    songs: songs.rows,
    predictions: predictions.rows,
    bets: bets.rows,
    queue: queue.rows,
    session: session.rows[0] || null,
    totals: totals.rows[0],
  });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const gid = params.id;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await ensureStream();
  const done = async (action, extra = {}) => {
    await logActivity(gid, g.session.user, 'stream', action);
    return NextResponse.json({ ok: true, ...extra });
  };

  switch (b.action) {
    case 'save_config': {
      const kick = cleanKick(b.kick_channel);
      if (kick === null) return bad('اسم قناة Kick مش صالح (اكتب اسم القناة بس، زي megz).');
      const yt = cleanYoutube(b.youtube_channel_id);
      if (yt === null) return bad('معرّف قناة YouTube مش صالح (UC… أو @handle).');
      const channel = str(b.discord_channel_id, 25);
      if (channel && !SNOWFLAKE.test(channel)) return bad('اختار روم إعلانات البث من القائمة.');
      if (channel) {
        const chans = await getChannels(gid);
        if (!Array.isArray(chans)) return bad('مقدرناش نتحقق من رومات السيرفر دلوقتي، جرّب تاني بعد شوية.', 502);
        if (!chans.some((c) => c.id === channel && (c.type === 0 || c.type === 5))) {
          return bad('الروم ده مش تابع للسيرفر.');
        }
      }
      const ppm = Math.round(Number(b.points_per_min));
      if (!Number.isFinite(ppm) || ppm < 0 || ppm > 10000) return bad('النقاط في الدقيقة من 0 لحد 10000.');

      // مكافآت الرتب: فحص صارم (fail-closed) — لو مقدرناش نجيب رتب السيرفر من ديسكورد
      // منرفضش الحفظ كله، لكن منقبلش أي رتبة من غير تحقق.
      const rewardsIn = Array.isArray(b.role_rewards) ? b.role_rewards : [];
      if (rewardsIn.length > 20) return bad('مكافآت الرتب 20 كحد أقصى.');
      const rewards = [];
      const seenLevels = new Set();
      for (const r of rewardsIn) {
        const level = Math.round(Number(r?.level));
        const roleId = str(r?.role_id, 25);
        if (!Number.isFinite(level) || level < 1 || level > 1000) return bad('مستوى المكافأة من 1 لحد 1000.');
        if (!SNOWFLAKE.test(roleId)) return bad('اختار رتبة لكل مكافأة مستوى.');
        if (seenLevels.has(level)) return bad(`فيه مكافأتين لنفس المستوى ${level}.`);
        seenLevels.add(level);
        rewards.push({ level, role_id: roleId });
      }
      if (rewards.length) {
        const roles = await getRoles(gid);
        if (!Array.isArray(roles)) return bad('مقدرناش نتحقق من رتب السيرفر دلوقتي، جرّب تاني بعد شوية.', 502);
        for (const r of rewards) {
          const role = roles.find((x) => x.id === r.role_id);
          if (!role) return bad('فيه رتبة مكافأة مش موجودة في السيرفر.');
          if (role.id === gid) return bad('رتبة @everyone مينفعش تكون مكافأة مستوى.');
          if (role.managed) return bad(`رتبة «${role.name}» مُدارة من بوت/تكامل ومينفعش تتوزع كمكافأة.`);
          if (isRiskyRole(role)) return bad(`رتبة «${role.name}» فيها صلاحيات خطيرة ومينفعش تكون مكافأة تلقائية.`);
        }
      }
      rewards.sort((a, z) => a.level - z.level);
      await getStreamConfig(gid); // يضمن وجود الصف + توكن الأوفرلاي
      const { rows: [cfg] } = await q(
        `UPDATE stream_config SET enabled=$2, kick_channel=$3, youtube_channel_id=$4,
           discord_channel_id=$5, points_per_min=$6, role_rewards=$7::jsonb,
           tts_enabled=$8, songs_enabled=$9, updated_at=now()
         WHERE guild_id=$1 RETURNING *`,
        [gid, !!b.enabled, kick || null, yt || null, channel || null, ppm,
          JSON.stringify(rewards), !!b.tts_enabled, b.songs_enabled !== false],
      );
      await notifyConfig(gid, 'stream');
      return done('حفظ إعدادات البث', { config: cfg });
    }

    case 'regen_token': {
      await getStreamConfig(gid);
      const { rows: [cfg] } = await q(
        'UPDATE stream_config SET overlay_token=$2, updated_at=now() WHERE guild_id=$1 RETURNING overlay_token',
        [gid, newOverlayToken()],
      );
      return done('تجديد توكن الأوفرلاي', { overlay_token: cfg.overlay_token });
    }

    case 'test_alert': {
      const type = STREAM_EVENT_TYPES.includes(b.type) ? b.type : 'test';
      const message = str(b.message, 200) || 'ده تنبيه تجريبي من لوحة تحكم M̷e̷G̷z̷ 🎥';
      await getStreamConfig(gid);
      await pushStreamEvent(gid, type, str(b.username, 60) || g.session.user.name || 'تجربة', message);
      // تنضيف خفيف: تنبيهات أقدم من أسبوع ملهاش لازمة للأوفرلاي
      await q(`DELETE FROM stream_events WHERE guild_id=$1 AND created_at < now() - interval '7 days'`, [gid]).catch(() => {});
      return done(`تنبيه تجريبي (${type})`);
    }

    case 'link_viewer': {
      const platform = str(b.platform, 20);
      const username = str(b.username, 100);
      const discordId = str(b.discord_id, 25);
      if (!platform || !username) return bad('بيانات المشاهد ناقصة.');
      if (discordId && !SNOWFLAKE.test(discordId)) return bad('معرّف ديسكورد لازم يكون رقم (17-20 رقم) أو فاضي لفك الربط.');
      const r = await q(
        'UPDATE stream_viewers SET discord_id=$4 WHERE guild_id=$1 AND platform=$2 AND username=$3',
        [gid, platform, username, discordId || null],
      );
      if (!r.rowCount) return bad('المشاهد ده مش موجود.', 404);
      return done(`ربط مشاهد ${username} بديسكورد`);
    }

    case 'song_add': {
      const url = str(b.url, 500);
      let parsed;
      try { parsed = new URL(url); } catch { return bad('رابط الأغنية مش صالح.'); }
      if (!['http:', 'https:'].includes(parsed.protocol)) return bad('رابط الأغنية لازم يكون http أو https.');
      const title = str(b.title, 200) || url;
      const { rows: [song] } = await q(
        `INSERT INTO song_queue(guild_id,title,url,requested_by,status) VALUES($1,$2,$3,$4,'approved') RETURNING id`,
        [gid, title, url, g.session.user.name || g.session.user.id],
      );
      await pushStreamEvent(gid, 'song', g.session.user.name || null, `اتضافت أغنية: ${title}`);
      return done('إضافة أغنية يدويًا', { id: song.id });
    }

    case 'song_status': {
      const id = Number(b.id);
      const to = str(b.status, 20);
      const allowedFrom = { approved: ['pending'], rejected: ['pending', 'approved'], played: ['approved', 'pending'] }[to];
      if (!Number.isSafeInteger(id) || !allowedFrom) return bad('حالة أغنية غير صالحة.');
      const r = await q(
        'UPDATE song_queue SET status=$3 WHERE id=$1 AND guild_id=$2 AND status = ANY($4)',
        [id, gid, to, allowedFrom],
      );
      if (!r.rowCount) return bad('الأغنية مش موجودة أو حالتها اتغيرت بالفعل.', 409);
      return done(`أغنية #${id}: ${to}`);
    }

    case 'prediction_create': {
      const title = str(b.title, 200);
      if (!title) return bad('اكتب عنوان التوقع.');
      const options = (Array.isArray(b.options) ? b.options : []).map((o) => str(o, 80)).filter(Boolean);
      if (options.length < 2 || options.length > 6) return bad('التوقع محتاج من اختيارين لحد 6 اختيارات.');
      if (new Set(options).size !== options.length) return bad('اختيارات التوقع مكررة.');
      const mins = Math.round(Number(b.closes_minutes));
      const closesAt = Number.isFinite(mins) && mins > 0 && mins <= 7 * 1440
        ? new Date(Date.now() + mins * 60000) : null;
      const { rows: [p] } = await q(
        `INSERT INTO predictions(guild_id,title,options,status,closes_at)
         VALUES($1,$2,$3::jsonb,'open',$4) RETURNING id`,
        [gid, title, JSON.stringify(options), closesAt],
      );
      await pushStreamEvent(gid, 'prediction', null, `توقع جديد: ${title}`);
      return done('إنشاء توقع', { id: p.id });
    }

    case 'prediction_close': {
      const id = Number(b.id);
      const winner = Math.round(Number(b.winner));
      if (!Number.isSafeInteger(id) || !Number.isFinite(winner)) return bad('بيانات إغلاق التوقع ناقصة.');
      const { rows: [p] } = await q('SELECT options, status FROM predictions WHERE id=$1 AND guild_id=$2', [id, gid]);
      if (!p) return bad('التوقع مش موجود.', 404);
      if (p.status !== 'open') return bad('التوقع ده مقفول بالفعل.', 409);
      const opts = Array.isArray(p.options) ? p.options : [];
      if (winner < 0 || winner >= opts.length) return bad('اختار الاختيار الفايز.');
      // الدفع نفسه على البوت: الحالة closed + paid=false هي إشارة الصرف
      const r = await q(
        `UPDATE predictions SET status='closed', winner=$3, paid=false
         WHERE id=$1 AND guild_id=$2 AND status='open'`,
        [id, gid, winner],
      );
      if (!r.rowCount) return bad('التوقع اتقفل بالفعل.', 409);
      await pushStreamEvent(gid, 'prediction', null, `انتهى التوقع — الفايز: ${opts[winner]}`);
      return done(`إغلاق توقع #${id} (الفايز ${winner})`);
    }

    case 'prediction_cancel': {
      const id = Number(b.id);
      if (!Number.isSafeInteger(id)) return bad('بيانات التوقع ناقصة.');
      // الإلغاء = إشارة استرجاع للبوت (status='cancelled' و paid=false)
      const r = await q(
        `UPDATE predictions SET status='cancelled', paid=false
         WHERE id=$1 AND guild_id=$2 AND status='open'`,
        [id, gid],
      );
      if (!r.rowCount) return bad('التوقع مش موجود أو مقفول بالفعل.', 409);
      await pushStreamEvent(gid, 'prediction', null, 'اتلغى التوقع وهيتم استرجاع النقاط.');
      return done(`إلغاء توقع #${id}`);
    }

    case 'queue_add': {
      const username = str(b.username, 100);
      if (!username) return bad('اكتب اسم المشاهد.');
      const discordId = str(b.discord_id, 25);
      if (discordId && !SNOWFLAKE.test(discordId)) return bad('معرّف ديسكورد لازم يكون رقم (17-20 رقم).');
      const { rows: [row] } = await q(
        `INSERT INTO viewer_queue(guild_id,username,discord_id,status) VALUES($1,$2,$3,'waiting') RETURNING id`,
        [gid, username, discordId || null],
      );
      return done('إضافة لقائمة الانتظار', { id: row.id });
    }

    case 'queue_next': {
      // تسلسل لكل سيرفر بقفل استشاري داخل ترانزاكشن: ضغطتين في نفس اللحظة
      // (تابين مفتوحين) مينادوش اتنين، واللي كان «بيتلعب» يخلص الأول.
      const client = await pool.connect();
      let next = null;
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`stream-queue:${gid}`]);
        await client.query(`UPDATE viewer_queue SET status='done' WHERE guild_id=$1 AND status='called'`, [gid]);
        const r = await client.query(
          `UPDATE viewer_queue SET status='called'
           WHERE id = (SELECT id FROM viewer_queue WHERE guild_id=$1 AND status='waiting' ORDER BY id ASC LIMIT 1)
           RETURNING id, username`, [gid]);
        next = r.rows[0] || null;
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally { client.release(); }
      if (!next) return bad('قائمة الانتظار فاضية.');
      await pushStreamEvent(gid, 'queue', next.username, `دورك دلوقتي يا ${next.username}! 🎮`);
      return done(`مناداة التالي في القائمة: ${next.username}`, { next });
    }

    case 'queue_status': {
      const id = Number(b.id);
      const to = str(b.status, 20);
      if (!Number.isSafeInteger(id) || !['called', 'done', 'removed'].includes(to)) return bad('حالة قائمة غير صالحة.');
      let row = null;
      if (to === 'called') {
        // مناداة يدوية: نفس تسلسل «اللي بعده» — الحالي يخلص، وده يتنادى، والأوفرلاي يعرف
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`stream-queue:${gid}`]);
          await client.query(
            `UPDATE viewer_queue SET status='done' WHERE guild_id=$1 AND status='called' AND id<>$2`, [gid, id]);
          const r = await client.query(
            `UPDATE viewer_queue SET status='called' WHERE id=$1 AND guild_id=$2 AND status IN ('waiting','called')
             RETURNING id, username`, [id, gid]);
          row = r.rows[0] || null;
          await client.query(row ? 'COMMIT' : 'ROLLBACK');
        } catch (e) {
          await client.query('ROLLBACK').catch(() => {});
          throw e;
        } finally { client.release(); }
        if (!row) return bad('العنصر مش موجود أو خلص بالفعل.', 409);
        await pushStreamEvent(gid, 'queue', row.username, `دورك دلوقتي يا ${row.username}! 🎮`);
      } else {
        const r = await q(
          `UPDATE viewer_queue SET status=$3 WHERE id=$1 AND guild_id=$2 AND status IN ('waiting','called')`,
          [id, gid, to],
        );
        if (!r.rowCount) return bad('العنصر مش موجود أو خلص بالفعل.', 409);
      }
      return done(`قائمة الانتظار #${id}: ${to}`);
    }

    default:
      return bad('إجراء غير معروف.');
  }
}
