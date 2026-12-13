import crypto from 'crypto';
import { q, ensure } from '@/lib/db';
import { readValues } from '@/lib/config';

export const dynamic = 'force-dynamic';
// M̷e̷G̷z̷ Wave2/STAFF — نسخة تذكرة عامة للقراءة فقط: GET /transcripts/[token]
// من غير أي تسجيل دخول. الحماية: التوكين 32 بايت عشوائي (base64url)، واللي متخزّن
// في DB هو هاشه SHA-256 بس — تسريب الجدول مبيكشفش الروابط. الرابط بينتهي حسب
// إعداد السيرفر (transcript_expire_days)، وبيشتغل بس لو السيرفر مفعّل الميزة
// (tickets.public_transcripts_enabled) — إيقافها بيقفل كل الروابط فورًا.
const TOKEN_RE = /^[A-Za-z0-9_-]{40,48}$/;
const notFound = () => new Response('<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>مش موجود</title></head><body style="font-family:system-ui,sans-serif;background:#1e1f22;color:#e3e5e8;padding:24px"><h2>🔗 الرابط ده مش موجود أو انتهت صلاحيته</h2></body></html>',
  { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' } });

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const token = String(params.token || '');
  if (!TOKEN_RE.test(token)) return notFound();
  await ensure();
  await q(`CREATE TABLE IF NOT EXISTS public_transcripts (
    id SERIAL PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, guild_id TEXT NOT NULL, channel_id TEXT,
    ticket_number INTEGER, html TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), expires_at TIMESTAMPTZ)`).catch(() => {});
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const { rows: [t] } = await q('SELECT * FROM public_transcripts WHERE token_hash=$1', [hash]).catch(() => ({ rows: [] }));
  if (!t) return notFound();
  if (t.expires_at && new Date(t.expires_at).getTime() <= Date.now()) return notFound();
  // opt-in لكل سيرفر: لو الإدارة وقّفت الميزة بعد النشر، الرابط بيقفل
  const cfg = await readValues(t.guild_id, 'tickets').catch(() => ({}));
  if (cfg?.public_transcripts_enabled !== true) return notFound();
  return new Response(String(t.html), {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-robots-tag': 'noindex, nofollow',
      // الـ HTML متخزّن من البوت (محتوى رسائل أعضاء) — sandbox بيمنع أي سكربت/فورم جواه
      'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; media-src https:",
      'cache-control': 'private, no-store',
    },
  });
}
