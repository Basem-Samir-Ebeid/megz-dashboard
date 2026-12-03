import { NextResponse } from 'next/server';
import { guard, bad } from '@/lib/guard';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/platform';
import { needXp } from '@/lib/publicpage';
import { avatarOf, searchMembers, getMember, getUsers } from '@/lib/discord';

export const dynamic = 'force-dynamic';

const ID = /^\d{17,20}$/;
const MAX = 1e12;

async function rowsFor(gid, ids) {
  if (!ids.length) return {};
  const { rows } = await q('SELECT user_id, balance::text AS balance, xp, level FROM users WHERE guild_id=$1 AND user_id = ANY($2::text[])', [gid, ids]);
  return Object.fromEntries(rows.map((r) => [r.user_id, r]));
}

export async function GET(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, null, 'economy');
  if (g.res) return g.res;
  const qy = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 40);
  let people;
  if (!qy) {
    const { rows } = await q('SELECT user_id, balance::text AS balance, xp, level FROM users WHERE guild_id=$1 ORDER BY balance DESC LIMIT 25', [params.id]);
    const names = await getUsers(rows.map((r) => r.user_id));
    people = rows.map((r) => ({ id: r.user_id, name: names[r.user_id]?.username || r.user_id, avatar: avatarOf(names[r.user_id]), balance: r.balance, xp: r.xp, level: r.level }));
  } else {
    if (qy.length < 2 && !ID.test(qy)) return NextResponse.json({ people: [] });
    const r = ID.test(qy) ? await getMember(params.id, qy) : await searchMembers(params.id, qy);
    if (!r.ok) return bad(r.status === 404 ? 'مفيش عضو بالـ ID ده.' : 'البحث فشل. تأكد إن البوت معاه Server Members Intent.', r.status === 404 ? 404 : 502);
    const ms = (ID.test(qy) ? [r.data] : r.data || []).filter((m) => m?.user && !m.user.bot);
    const db = await rowsFor(params.id, ms.map((m) => m.user.id));
    people = ms.map((m) => ({ id: m.user.id, name: m.nick || m.user.global_name || m.user.username, avatar: avatarOf(m.user), balance: db[m.user.id]?.balance ?? '0', xp: db[m.user.id]?.xp ?? 0, level: db[m.user.id]?.level ?? 0 }));
  }
  return NextResponse.json({ people });
}

export async function POST(req, { params }) {
  params = await params; // Next 15: params is a Promise
  const g = await guard(req, params.id, null, 'economy');
  if (g.res) return g.res;
  let b;
  try { b = await req.json(); } catch { return bad('بيانات غير صالحة'); }
  const uid = String(b.user_id || '');
  if (!ID.test(uid)) return bad('ID العضو غلط');
  const m = await getMember(params.id, uid);
  if (!m.ok) return bad('العضو مش موجود في السيرفر.', 404);
  if (m.data.user.bot) return bad('ده بوت.');
  const name = `${m.data.user.username} (${uid})`;
  await q('INSERT INTO users(guild_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [params.id, uid]);
  const num = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : null; };
  let log;
  if (b.field === 'balance') {
    const n = num(b.value);
    if (n === null || Math.abs(n) > MAX) return bad('الرقم غلط');
    if (b.mode === 'add') {
      const { rows: [r] } = await q('UPDATE users SET balance=GREATEST(0, LEAST($3, balance+$4)) WHERE guild_id=$1 AND user_id=$2 RETURNING balance::text', [params.id, uid, MAX, n]);
      log = `${n >= 0 ? 'إضافة' : 'خصم'} ${Math.abs(n)} عملة (الرصيد الآن ${r.balance}) لـ ${name}`;
    } else {
      if (n < 0) return bad('الرصيد مينفعش يكون سالب.');
      await q('UPDATE users SET balance=$3 WHERE guild_id=$1 AND user_id=$2', [params.id, uid, n]);
      log = `ضبط الرصيد على ${n} لـ ${name}`;
    }
  } else if (b.field === 'level') {
    const n = num(b.value);
    if (n === null || n < 0 || n > 1000) return bad('اللفل بين 0 و 1000.');
    await q('UPDATE users SET level=$3, xp=0 WHERE guild_id=$1 AND user_id=$2', [params.id, uid, n]);
    log = `ضبط اللفل على ${n} (XP اتصفّر) لـ ${name}`;
  } else if (b.field === 'xp') {
    const n = num(b.value);
    if (n === null || Math.abs(n) > 1e9) return bad('الرقم غلط');
    if (b.mode === 'add' || b.mode === 'remove') {
      const d = b.mode === 'remove' ? -Math.abs(n) : n;
      let r;
      if (d > 0) {
        const { rows: [u] } = await q('SELECT xp, level FROM users WHERE guild_id=$1 AND user_id=$2', [params.id, uid]);
        let level = u?.level || 0;
        let xp = Math.min(1000000000, (u?.xp || 0) + d);
        while (xp >= needXp(level)) { xp -= needXp(level); level++; }
        ({ rows: [r] } = await q('UPDATE users SET xp=$3, level=$4 WHERE guild_id=$1 AND user_id=$2 RETURNING xp', [params.id, uid, xp, level]));
      } else {
        ({ rows: [r] } = await q('UPDATE users SET xp=GREATEST(0, LEAST(1000000000, xp+$3)) WHERE guild_id=$1 AND user_id=$2 RETURNING xp', [params.id, uid, d]));
      }
      log = `${d >= 0 ? 'إضافة' : 'خصم'} ${Math.abs(d)} XP (الآن ${r.xp}) لـ ${name}`;
    } else {
      if (n < 0) return bad('الـ XP مينفعش يكون سالب.');
      const { rows: [u] } = await q('SELECT level FROM users WHERE guild_id=$1 AND user_id=$2', [params.id, uid]);
      const cap = needXp(u?.level || 0) - 1;
      const v = Math.min(n, cap);
      await q('UPDATE users SET xp=$3 WHERE guild_id=$1 AND user_id=$2', [params.id, uid, v]);
      log = `ضبط الـ XP على ${v}${v < n ? ` (أقصى حد للفل ${u?.level || 0})` : ''} لـ ${name}`;
    }
  } else return bad('حقل غير معروف');
  await logActivity(params.id, g.session.user, 'economy', log);
  return NextResponse.json({ ok: true });
}
