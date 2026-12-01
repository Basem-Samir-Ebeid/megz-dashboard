import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

// تعليم "آخر خطأ في البوت" كمقروء على مستوى الحساب (مش متصفح واحد):
// بنخزن توقيت آخر خطأ اتشاف في platform_settings بمفتاح لكل مستخدم، وجرس الإشعارات بيقارن بيه.
export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'سجّل دخولك الأول' }, { status: 401 });
  const { ts } = await req.json().catch(() => ({}));
  const t = Date.parse(ts || '');
  if (!t) return NextResponse.json({ error: 'bad ts' }, { status: 400 });
  await ensure();
  await q(
    'INSERT INTO platform_settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value',
    [`bot_err_seen:${s.user.id}`, JSON.stringify(new Date(t).toISOString())]
  );
  return NextResponse.json({ ok: true });
}
