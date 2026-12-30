import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { pool, ensure } from '@/lib/db';

export const dynamic = 'force-dynamic';

// ويبهوك top.gg: مكافأة تصويت بعملات M̷e̷G̷z̷ + بوست XP (+10% لمدة 12 ساعة، البوت بيقرأ vote_boosts).
// مقفول لحد ما يتحط TOPGG_WEBHOOK_SECRET في Vercel (env-gated — جاهز قبل اعتماد top.gg).
// في top.gg حط الرابط: https://megz-dashboard.vercel.app/api/topgg ونفس السر في خانة Authorization.
const REWARD = 50, WEEKEND_MULT = 2;

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function verifyV1(raw, header, secret) {
  const m = /t=(\d+),\s*v1=([0-9a-f]+)/i.exec(header || '');
  if (!m) return false;
  if (Math.abs(Date.now() / 1000 - Number(m[1])) > 300) return false;
  const exp = crypto.createHmac('sha256', secret).update(`${m[1]}.${raw}`).digest('hex');
  return same(exp, m[2].toLowerCase());
}

export async function POST(req) {
  const secret = process.env.TOPGG_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'disabled' }, { status: 503 });
  const raw = await req.text();
  const sig = req.headers.get('x-topgg-signature');
  // v1 (توقيع HMAC، السر whs_...) أو v0 القديم (هيدر Authorization بنفس السر)
  const okAuth = sig ? verifyV1(raw, sig, secret) : same(req.headers.get('authorization') || '', secret);
  if (!okAuth) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  let b; try { b = JSON.parse(raw); } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }
  let uid, weekend = false, voteId = '';
  if (b?.type === 'vote.create') { uid = String(b.data?.user?.platform_id || ''); weekend = Number(b.data?.weight) >= 2; voteId = String(b.data?.id || ''); }
  else if (b?.type === 'upvote') { uid = String(b.user || ''); weekend = !!b.isWeekend; }
  else return NextResponse.json({ ok: true, skipped: 'not a vote' });
  if (!/^\d{17,20}$/.test(uid)) return NextResponse.json({ error: 'bad user' }, { status: 400 });
  const amount = REWARD * (weekend ? WEEKEND_MULT : 1);
  const ref = voteId ? `topgg:${voteId}` : `topgg:${uid}:${Math.floor(Date.now() / 43200000)}`;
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
    // بوست XP لمدة 12 ساعة — تصويت جديد بيجدّد الانتهاء (مش بيقلّله أبدًا)
    await c.query(`CREATE TABLE IF NOT EXISTS vote_boosts (
      user_id TEXT PRIMARY KEY, expires_at TIMESTAMPTZ NOT NULL,
      voted_at TIMESTAMPTZ DEFAULT NOW(), source TEXT DEFAULT 'topgg')`);
    const boost = await c.query(`INSERT INTO vote_boosts(user_id, expires_at, voted_at, source)
      VALUES($1, NOW() + INTERVAL '12 hours', NOW(), 'topgg')
      ON CONFLICT (user_id) DO UPDATE SET
        expires_at=GREATEST(vote_boosts.expires_at, EXCLUDED.expires_at),
        voted_at=NOW(), source='topgg'
      RETURNING expires_at`, [uid]);
    await c.query('COMMIT');
    return NextResponse.json({ ok: true, coins: amount, xpBoostUntil: boost.rows[0]?.expires_at || null });
  } catch (e) {
    try { await c.query('ROLLBACK'); } catch {}
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  } finally { c.release(); }
}
