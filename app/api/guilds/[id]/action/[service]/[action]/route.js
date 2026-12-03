import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { runAction } from '@/lib/actions';
import { logActivity } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, params.service);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const r = await runAction(params.id, params.service, params.action, body?.payload || {}, g.session.user);
  if (r.ok) await logActivity(params.id, g.session.user, params.service, `تنفيذ: ${params.action}`);
  return r.ok ? NextResponse.json(r) : bad(r.error);
}
