import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { pool, ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

// ويبهوك top.gg: مكافأة تصويت بعملات MeGz. مقفول لحد ما يتحط TOPGG_WEBHOOK_SECRET في Vercel.
// في top.gg حط الرابط: https://megz-dashboard.vercel.app/api/topgg ونفس السر في خانة Authorization.
const REWARD = 50, WEEKEND_MULT = 2;

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

export async function POST(req) {
  const secret = process.env.TOPGG_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'disabled' }, { status: 503 });
  if (!same(req.headers.get('authorization') || '', secret)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  let b; try { b = await req.json(); } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }
  const uid = String(b?.user || '');
  if (!/^\d{17,20}$/.test(uid)) return NextResponse.json({ error: 'bad user' }, { status: 400 });
  if (b.type && b.type !== 'upvote') return NextResponse.json({ ok: true, skipped: 'not upvote' });
  const amount = REWARD * (b.isWeekend ? WEEKEND_MULT : 1);
  const ref = `topgg:${uid}:${Math.floor(Date.now() / 43200000)}`; // مرة كل 12 ساعة (زي حد top.gg)
  await ensure();
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const dup = await c.query("SELECT 1 FROM coin_ledger WHERE kind='vote' AND ref=$1", [ref]);
    if (dup.rowCount) { await c.query('ROLLBACK'); return NextResponse.json({ ok: true, duplicate: true }); }
    const w = await c.query(`INSERT INTO coin_wallets(user_id,balance,earned) VALUES($1,$2,$2)
      ON CONFLICT (user_id) DO UPDATE SET balance=coin_wallets.balance+$2, earned=coin_wallets.earned+$2, updated_at=NOW()
      WHERE NOT coin_wallets.frozen RETURNING balance`, [uid, amount]);
    if (!w.rowCount) { await c.query('ROLLBACK'); return NextResponse.json({ ok: true, skipped: 'frozen' }); }
    await c.query("INSERT INTO coin_ledger(user_id,delta,balance_after,kind,ref,note) VALUES($1,$2,$3,'vote',$4,'top.gg vote')", [uid, amount, w.rows[0].balance, ref]);
    await c.query('COMMIT');
    return NextResponse.json({ ok: true, coins: amount });
  } catch (e) {
    try { await c.query('ROLLBACK'); } catch {}
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  } finally { c.release(); }
}
