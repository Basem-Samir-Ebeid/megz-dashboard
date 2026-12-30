import { NextResponse } from 'next/server';
import { getSession, hasGuild } from '@/lib/session';
import { getChannels } from '@/lib/discord';
import { q, ensure } from '@/lib/db';
import { ALL } from '@/lib/services';
import { notifyConfig } from '@/lib/notify';

export const dynamic = 'force-dynamic';

const SNOWFLAKE = /^\d{17,20}$/;
const bad = (error, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  if (!(req.headers.get('content-type') || '').includes('application/json')) return bad('bad request');

  const s = await getSession();
  if (!s) return bad('سجّل دخولك الأول', 401);
  const id = params.id;
  if (!hasGuild(s, id)) return bad('مش مسموحلك تعدّل السيرفر ده', 403);
  await ensure();
  if (!(await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [id])).rowCount) return bad('البوت مش موجود في السيرفر ده', 404);

  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  if (!body || typeof body.rules !== 'object' || body.rules === null) return bad('بيانات غير صالحة');

  // وضع الدمج (merge) بيستخدمه تبويب «فحص الرومات»: بيضيف/يحدّث قواعد الرومات
  // المبعوتة بس (وبيقبل الرومات الصوتية type 2)، من غير ما يمسح قواعد رومات
  // تانية ولا يغيّر channels_default_off.
  const merge = body.merge === true;
  const chans = await getChannels(id);
  const valid = chans ? new Set(chans.filter((c) => (merge ? c.type === 0 || c.type === 5 || c.type === 2 : c.type === 0 || c.type === 5)).map((c) => c.id)) : null;
  const entries = Object.entries(body.rules)
    .filter(([cid]) => SNOWFLAKE.test(cid) && (!valid || valid.has(cid)))
    .slice(0, 500)
    .map(([cid, svcs]) => [cid, [...new Set((Array.isArray(svcs) ? svcs : []).filter((x) => ALL.includes(x)))]]);

  await q('INSERT INTO guild_settings(guild_id) VALUES($1) ON CONFLICT DO NOTHING', [id]);
  if (!merge) {
    await q('UPDATE guild_settings SET channels_default_off=$2 WHERE guild_id=$1', [id, !!body.default_off]);
    await q('DELETE FROM channel_rules WHERE guild_id=$1 AND channel_id <> ALL($2::text[])', [id, entries.map(([c]) => c)]);
  }
  if (entries.length) {
    await q(
      `INSERT INTO channel_rules(guild_id,channel_id,services)
       SELECT $1::text, a, string_to_array(b, ',') FROM unnest($2::text[], $3::text[]) AS t(a,b)
       ON CONFLICT (guild_id,channel_id) DO UPDATE SET services=EXCLUDED.services`,
      [id, entries.map(([c]) => c), entries.map(([, v]) => v.join(','))]);
  }
  await notifyConfig(id, 'channel_rules');
  return NextResponse.json({ ok: true });
}
