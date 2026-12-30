import { NextResponse } from 'next/server';
import { guard } from '@/lib/guard';
import { guildAnalytics } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

// تحليلات السيرفر + درجة الصحة. قسم stats: الطاقم الممنوح «الإحصائيات» يقدر يشوفها.
export async function GET(req, { params }) {
  params = await params;
  const g = await guard(req, params.id, null, 'stats');
  if (g.res) return g.res;
  const days = new URL(req.url).searchParams.get('days');
  return NextResponse.json({ ok: true, ...(await guildAnalytics(params.id, days)) });
}
