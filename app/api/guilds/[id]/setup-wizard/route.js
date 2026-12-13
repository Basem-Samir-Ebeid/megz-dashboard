import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { readValues, saveValues } from '@/lib/config';
import { logActivity } from '@/lib/platform';
import { getChannels, getRoles, createChannel } from '@/lib/discord';

export const dynamic = 'force-dynamic';

const SNOW = /^\d{17,20}$/;
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '-');

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id);
  if (g.res) return g.res;
  const gid = params.id;
  let body;
  try { body = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const [chans, roles] = await Promise.all([getChannels(gid), getRoles(gid)]);
  if (!chans || !roles) return bad('مقدرتش أقرا رومات ورتب السيرفر.', 502);
  const done = [], created = [], reused = [];
  const app = process.env.DISCORD_CLIENT_ID;

  // يرجّع id الروم: موجود (يتأكد إنه في السيرفر) أو يتعمل جديد أو يستخدم روم موجود بنفس الاسم
  async function resolveChannel(spec, { name, type, priv }) {
    if (!spec || spec.mode === 'skip' || !spec.mode) return null;
    if (spec.mode === 'existing') {
      if (!SNOW.test(String(spec.id)) || !chans.some((c) => c.id === spec.id && (type === 4 ? c.type === 4 : c.type === 0 || c.type === 5))) throw new Error('الاختيار مش موجود في السيرفر.');
      return spec.id;
    }
    const same = chans.find((c) => norm(c.name) === norm(name) && (type === 4 ? c.type === 4 : c.type === 0 || c.type === 5));
    if (same) { reused.push(type === 4 ? same.name : `#${same.name}`); return same.id; }
    const b = { name, type };
    if (priv) b.permission_overwrites = [{ id: gid, type: 0, deny: '1024' }, { id: app, type: 1, allow: '52224' }];
    const r = await createChannel(gid, b, 'M̷e̷G̷z̷: الإعداد السريع');
    if (!r.ok) throw new Error(r.status === 403 ? 'البوت محتاج صلاحية Manage Channels عشان يعمل الروم.' : `ديسكورد رفض: ${r.error}`);
    chans.push(r.data); created.push(type === 4 ? r.data.name : `#${r.data.name}`);
    return r.data.id;
  }
  const roleId = (v) => {
    if (!v) return null;
    if (!SNOW.test(String(v)) || !roles.some((r) => r.id === v)) throw new Error('الرتبة مش موجودة في السيرفر.');
    return v;
  };
  async function setVals(svc, patch) {
    const v = await readValues(gid, svc);
    await saveValues(gid, svc, { ...v, ...patch });
    done.push(svc);
  }

  try {
    const w = await resolveChannel(body.welcome, { name: 'الترحيب', type: 0 });
    const ar = roleId(body.autorole);
    const patch = {};
    if (w) patch.welcome_channel = w;
    if (ar) patch.autorole = ar;
    if (Object.keys(patch).length) await setVals('welcome', patch);

    const l = await resolveChannel(body.logs, { name: 'سجلات-البوت', type: 0, priv: true });
    if (l) await setVals('logs', { log_channel: l });

    const tc = await resolveChannel(body.ticket_category, { name: 'التذاكر', type: 4 });
    const tr = roleId(body.ticket_role);
    const tp = {};
    if (tc) tp.ticket_category = tc;
    if (tr) tp.ticket_role = tr;
    if (Object.keys(tp).length) await setVals('tickets', tp);
  } catch (e) {
    return bad(`${created.length ? `اتعمل قبل الخطأ: ${created.join('، ')}. ` : ''}${e.message}`, 400);
  }
  if (!done.length) return bad('مفيش حاجة اتختارت. اختار خطوة واحدة على الأقل.');
  await logActivity(gid, g.session.user, 'setup', `الإعداد السريع (${done.join('، ')})`);
  return NextResponse.json({ ok: true, done, created, reused });
}
