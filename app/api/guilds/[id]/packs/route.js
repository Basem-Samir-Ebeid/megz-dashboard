import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q, ensure } from '@/lib/db';
import { SVC } from '@/lib/schema';
import { readValues, saveValues } from '@/lib/config';
import { getPlatform, getSub, getStates, isPremium, allowed, isDisabled, logActivity } from '@/lib/platform';
import { PACKS } from '@/lib/packs';
import { notifyConfig } from '@/lib/notify';

export const dynamic = 'force-dynamic';

// حالة خدمة واحدة بالنسبة للحزم: on (شغالة)، off (مقفولة وتقدر تتفعّل)،
// locked (مدفوعة والسيرفر مش مشترك)، disabled (معطّلة من إدارة المنصة)
async function svcStatus(gid, key, plat, sub, states) {
  const svc = SVC[key];
  if (!svc || svc.soon) return null;
  if (isDisabled(plat, key)) return { key, status: 'disabled' };
  if (isPremium(plat, key) && !allowed(plat, sub, key)) return { key, status: 'locked' };
  const masterOn = states[key]?.enabled !== false;
  let cfgOn = true;
  if (svc.fields?.some((f) => f.key === 'enabled')) {
    const v = await readValues(gid, key).catch(() => null);
    cfgOn = !!v?.enabled;
  }
  return { key, status: masterOn && cfgOn ? 'on' : 'off' };
}

async function packView(gid, plat, sub, states) {
  const out = [];
  for (const p of PACKS) {
    const services = [];
    for (const key of p.services) {
      const st = await svcStatus(gid, key, plat, sub, states);
      if (st) services.push({ ...st, title: SVC[key].title, icon: SVC[key].icon });
    }
    out.push({ key: p.key, icon: p.icon, title: p.title, desc: p.desc, services });
  }
  return out;
}

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  await ensure();
  const [plat, sub, states] = await Promise.all([getPlatform(), getSub(params.id), getStates(params.id)]);
  return NextResponse.json({ ok: true, packs: await packView(params.id, plat, sub, states) });
}

// POST {pack}: تفعيل خدمات الحزمة المقفولة بس، خدمة خدمة، بنفس مسار الحفظ العادي
// (saveValues + مفتاح service_state) — مع إمساك خطأ كل خدمة لوحدها والإبلاغ عنها،
// من غير استخدام مسار الإعداد الجماعي (اللي بيتحقق من إعدادات كاملة وقديمة وبيفشل كليًا).
export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const pack = PACKS.find((p) => p.key === body?.pack);
  if (!pack) return bad('حزمة غير معروفة');
  await ensure();
  const gid = params.id;
  const [plat, sub, states] = await Promise.all([getPlatform(), getSub(gid), getStates(gid)]);
  const results = [];
  for (const key of pack.services) {
    const svc = SVC[key];
    const title = svc?.title || key;
    try {
      const st = await svcStatus(gid, key, plat, sub, states);
      if (!st) { results.push({ service: key, title, status: 'failed', error: 'خدمة غير معروفة' }); continue; }
      if (st.status === 'on') { results.push({ service: key, title, status: 'already' }); continue; }
      if (st.status === 'locked') { results.push({ service: key, title, status: 'locked' }); continue; }
      if (st.status === 'disabled') { results.push({ service: key, title, status: 'disabled' }); continue; }
      // الخدمة مقفولة: فعّلها. لو ليها حقل enabled في إعداداتها بنقلبه لقيمتها الحالية
      // المحفوظة (saveValues بيحفظ باقي الإعدادات زي ما هي وبيطبّق الافتراضي للي ناقص)،
      // وبعدين مفتاح التفعيل العام في service_state مع الحفاظ على الأوامر المعطّلة.
      if (svc.fields?.some((f) => f.key === 'enabled')) {
        const values = await readValues(gid, key);
        if (!values.enabled) { values.enabled = true; await saveValues(gid, key, values); }
      }
      if (states[key]?.enabled === false) {
        await q(
          `INSERT INTO service_state(guild_id,service,enabled,disabled_commands) VALUES($1,$2,TRUE,$3)
           ON CONFLICT (guild_id,service) DO UPDATE SET enabled=TRUE`,
          [gid, key, states[key]?.disabled_commands || []]);
        await notifyConfig(gid, key);
      }
      results.push({ service: key, title, status: 'applied' });
    } catch (e) {
      results.push({ service: key, title, status: 'failed', error: String(e?.message || 'خطأ غير معروف').slice(0, 200) });
    }
  }
  const applied = results.filter((r) => r.status === 'applied').length;
  if (applied) await logActivity(gid, g.session.user, 'packs', `تطبيق حزمة «${pack.title}» (${applied} خدمة)`);
  return NextResponse.json({ ok: true, pack: pack.key, results });
}
