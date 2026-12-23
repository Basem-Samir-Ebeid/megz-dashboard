import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { getAdminRole } from '@/lib/adminRoles';
import { gateOk } from '@/lib/adminGate';
import { FAMILY, getFamily, ensureFamilyBots } from '@/lib/family';

export const dynamic = 'force-dynamic';
const bad = (error, status = 400) => NextResponse.json({ error }, { status });

async function owner(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return false;
  const s = await getSession();
  if (!s || (await getAdminRole(s.user.id)) !== 'owner') return false;
  return gateOk(s.id);
}

export async function GET(req) {
  if (!(await owner(req))) return bad('للمالك فقط', 403);
  await ensure().catch(() => {});
  return NextResponse.json({ ok: true, family: await getFamily().catch(() => []) });
}

export async function POST(req) {
  if (!(await owner(req))) return bad('للمالك فقط', 403);
  let b; try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  if (!FAMILY.some((f) => f.bot_id === b.bot_id)) return bad('بوت غير معروف');
  const clientId = String(b.client_id || '').trim();
  if (clientId && !/^\d{17,20}$/.test(clientId)) return bad('الـ Client ID لازم يكون أرقام (17-20 رقم)');
  const name = String(b.name || '').trim().slice(0, 60) || null;
  await ensure().catch(() => {});
  await ensureFamilyBots();
  await q('INSERT INTO family_bots(bot_id,client_id,name) VALUES($1,$2,$3) ON CONFLICT(bot_id) DO UPDATE SET client_id=EXCLUDED.client_id, name=EXCLUDED.name',
    [b.bot_id, clientId || null, name]);
  return NextResponse.json({ ok: true, family: await getFamily().catch(() => []) });
}
