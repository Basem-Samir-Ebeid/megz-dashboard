import { NextResponse } from 'next/server';
import { getSession, hasGuild } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { notifyConfig } from '@/lib/notify';

export const dynamic = 'force-dynamic';

const SNOWFLAKE = /^\d{17,20}$/;
const ID_KEYS = ['welcome_channel', 'leave_channel', 'log_channel', 'autorole', 'ticket_category', 'ticket_role'];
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
  const inGuild = await q('SELECT 1 FROM bot_guilds WHERE guild_id=$1', [id]);
  if (!inGuild.rowCount) return bad('البوت مش موجود في السيرفر ده', 404);

  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }

  const clean = {};
  for (const k of ID_KEYS) {
    const v = body[k];
    if (v === null || v === '' || v === undefined) clean[k] = null;
    else if (typeof v === 'string' && SNOWFLAKE.test(v)) clean[k] = v;
    else return bad(`قيمة غير صالحة: ${k}`);
  }
  clean.automod_links = !!body.automod_links;
  clean.automod_spam = !!body.automod_spam;
  const msg = typeof body.welcome_message === 'string' ? body.welcome_message.trim() : '';
  if (msg.length > 500) return bad('رسالة الترحيب طويلة (الحد 500 حرف)');
  clean.welcome_message = msg || null;
  const words = typeof body.automod_words === 'string' ? body.automod_words.trim() : '';
  if (words.length > 1000) return bad('قائمة الكلمات طويلة (الحد 1000 حرف)');
  clean.automod_words = words;

  const keys = Object.keys(clean);
  await q('INSERT INTO guild_settings(guild_id) VALUES($1) ON CONFLICT DO NOTHING', [id]);
  await q(`UPDATE guild_settings SET ${keys.map((k, i) => `${k}=$${i + 2}`).join(',')} WHERE guild_id=$1`,
    [id, ...keys.map((k) => clean[k])]);
  await notifyConfig(id, 'guild_settings');
  return NextResponse.json({ ok: true });
}
