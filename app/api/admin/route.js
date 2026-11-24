import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { isOwner } from '@/lib/platform';
import { SVC } from '@/lib/schema';

export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const KEYS = Object.keys(SVC).filter((k) => !SVC[k].soon);
const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const str = (v, max) => String(v ?? '').trim().slice(0, max);

export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return bad('forbidden', 403);
  const s = await getSession();
  if (!s || !isOwner(s.user.id)) return bad('للمالك فقط', 403);
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  await ensure();

  switch (b.op) {
    case 'save_plan': {
      const features = (Array.isArray(b.features) ? b.features : []).filter((f) => f === '*' || KEYS.includes(f));
      const vals = [str(b.name, 60) || 'خطة', str(b.description, 300), str(b.price, 60), int(b.duration_days, 1, 3650, 30), features, int(b.sort, 0, 999, 0), b.active !== false];
      if (b.id) await q('UPDATE plans SET name=$2,description=$3,price=$4,duration_days=$5,features=$6,sort=$7,active=$8 WHERE id=$1', [Number(b.id), ...vals]);
      else await q('INSERT INTO plans(name,description,price,duration_days,features,sort,active) VALUES($1,$2,$3,$4,$5,$6,$7)', vals);
      break;
    }
    case 'delete_plan':
      await q('DELETE FROM plans WHERE id=$1', [Number(b.id)]);
      await q('DELETE FROM subscriptions WHERE plan_id=$1', [Number(b.id)]);
      break;
    case 'save_services': {
      const list = (Array.isArray(b.premium_services) ? b.premium_services : []).filter((k) => KEYS.includes(k));
      await q("INSERT INTO platform_settings(key,value) VALUES('premium_services',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(list)]);
      await q("INSERT INTO platform_settings(key,value) VALUES('all_premium',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(!!b.all_premium)]);
      break;
    }
    case 'save_settings':
      await q("INSERT INTO platform_settings(key,value) VALUES('contact_link',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(str(b.contact_link, 300))]);
      await q("INSERT INTO platform_settings(key,value) VALUES('contact_text',$1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(str(b.contact_text, 200))]);
      break;
    case 'grant': {
      const gid = str(b.guild_id, 25);
      if (!/^\d{17,20}$/.test(gid)) return bad('ID السيرفر غلط');
      const days = int(b.days, 1, 3650, 30);
      if (!(await q('SELECT 1 FROM plans WHERE id=$1', [Number(b.plan_id)])).rowCount) return bad('الخطة مش موجودة');
      await q(
        `INSERT INTO subscriptions(guild_id,plan_id,expires_at,granted_by) VALUES($1,$2,NOW()+make_interval(days => $3),$4)
         ON CONFLICT (guild_id) DO UPDATE SET plan_id=EXCLUDED.plan_id, expires_at=EXCLUDED.expires_at, granted_by=EXCLUDED.granted_by`,
        [gid, Number(b.plan_id), days, `admin:${s.user.id}`]);
      break;
    }
    case 'revoke':
      await q('DELETE FROM subscriptions WHERE guild_id=$1', [str(b.guild_id, 25)]);
      break;
    case 'gen_codes': {
      const n = int(b.count, 1, 50, 1), days = int(b.days, 1, 3650, 30);
      if (!(await q('SELECT 1 FROM plans WHERE id=$1', [Number(b.plan_id)])).rowCount) return bad('الخطة مش موجودة');
      const codes = [];
      for (let i = 0; i < n; i++) {
        const c = `MEGZ-${crypto.randomBytes(2).toString('hex')}-${crypto.randomBytes(2).toString('hex')}-${crypto.randomBytes(2).toString('hex')}`.toUpperCase();
        await q('INSERT INTO codes(code,plan_id,days) VALUES($1,$2,$3)', [c, Number(b.plan_id), days]);
        codes.push(c);
      }
      return NextResponse.json({ ok: true, codes });
    }
    case 'delete_code':
      await q('DELETE FROM codes WHERE code=$1', [str(b.code, 40)]);
      break;
    default: return bad('عملية غير معروفة');
  }
  return NextResponse.json({ ok: true });
}
