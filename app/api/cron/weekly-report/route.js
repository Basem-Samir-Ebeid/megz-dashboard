import { NextResponse } from 'next/server';
import { weeklyReport } from '@/lib/weeklyreport';
import { guildDigests } from '@/lib/guilddigest';

export const dynamic = 'force-dynamic';

// بيتنادى من كرون Vercel أسبوعيًا. آمن للنداء المتكرر: بيبعت مرة واحدة في الأسبوع بس.
export async function GET(req) {
  // حماية اختيارية: لو CRON_SECRET متظبط في Vercel لازم النداء ييجي بـ Authorization مطابق (Vercel Cron بيبعته تلقائيًا)
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }
  const r = await weeklyReport();
  const d = await guildDigests().catch(() => ({ error: 'digest' }));
  return NextResponse.json({ ok: !r.error, ...(r.sent !== undefined ? { sent: r.sent } : {}), ...(r.skipped ? { skipped: r.skipped } : {}), digests: d.sent ?? 0, ...(d.failed ? { digest_failed: d.failed } : {}), ...(d.error ? { digest_error: d.error } : {}) });
}
