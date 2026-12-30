import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { SVC } from '@/lib/schema';
import { logActivity } from '@/lib/platform';
import { notifyConfig } from '@/lib/notify';

export const dynamic = 'force-dynamic';

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, params.service);
  if (g.res) return g.res;
  const svc = SVC[params.service];
  if (!svc || svc.soon) return bad('خدمة غير معروفة');
  if (svc.only && !svc.only.includes(params.id)) return bad('الخدمة دي مش متاحة للسيرفر ده', 403);
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }

  const allowedCmds = (svc.commands || []).map((c) => c.replace(/^\//, '').split(' ')[0]);
  const enabled = body.enabled !== false;
  const disabled = Array.isArray(body.disabled_commands)
    ? [...new Set(body.disabled_commands.filter((c) => allowedCmds.includes(c)))] : [];
  await q(
    `INSERT INTO service_state(guild_id,service,enabled,disabled_commands) VALUES($1,$2,$3,$4)
     ON CONFLICT (guild_id,service) DO UPDATE SET enabled=EXCLUDED.enabled, disabled_commands=EXCLUDED.disabled_commands`,
    [params.id, params.service, enabled, disabled]);
  await notifyConfig(params.id, params.service);
  await logActivity(params.id, g.session.user, params.service, enabled ? 'تفعيل/تحديث الأوامر' : 'إيقاف الخدمة');
  return NextResponse.json({ ok: true });
}
