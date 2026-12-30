// عملات M̷e̷G̷z̷: محفظة لكل مستخدم ديسكورد. بتتكسب بالاستخدام ومش بتتشرى بفلوس حقيقية.
import { pool, q, ensure } from './db';
import { getPlatform } from './platform';
import { notifyConfig } from './notify';
import WT from './welcomeTemplates.js';

export const CAPS = { general: 40, games: 100 };
export const CHECKIN = 5;
export const MIN_MEMBERS = 30;
export const MIN_AGE_DAYS = 7;
export const KIND_LABEL = {
  checkin: 'تسجيل يومي', streak: 'مكافأة تتابع', setup: 'إعداد السيرفر', members: 'عدد الأعضاء', activity: 'نشاط السيرفر', addbot: 'إضافة العيلة لسيرفر',
  feature: 'أول استخدام ميزة', renew: 'تجديد اشتراك', game: 'ألعاب', purchase: 'شراء قالب', refund: 'استرجاع', admin: 'تعديل من المالك',
};

const today = "(now() AT TIME ZONE 'Africa/Cairo')::date";

async function tx(fn) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
  finally { c.release(); }
}

async function lockWallet(c, uid) {
  await c.query('INSERT INTO coin_wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING', [uid]);
  return (await c.query('SELECT *, last_checkin::text AS lc FROM coin_wallets WHERE user_id=$1 FOR UPDATE', [uid])).rows[0];
}

// بيضيف/بيخصم بشكل ذرّي. ref فريد لكل مستخدم عشان ما يتكررش. cap = 'general' | 'games' للحد اليومي.
export async function credit(uid, delta, kind, o = {}) {
  await ensure();
  delta = Math.trunc(Number(delta));
  if (!/^\d{17,20}$/.test(String(uid)) || !Number.isFinite(delta) || delta === 0) return { ok: false, why: 'bad' };
  return tx(async (c) => {
    const w = await lockWallet(c, uid);
    if (delta > 0 && w.frozen && !o.force) return { ok: false, why: 'frozen' };
    if (o.ref && (await c.query('SELECT 1 FROM coin_ledger WHERE user_id=$1 AND ref=$2', [uid, o.ref])).rowCount) return { ok: false, why: 'dup' };
    let amt = delta;
    if (o.cap && delta > 0) {
      const { rows: [d] } = await c.query(`SELECT amount FROM coin_daily WHERE user_id=$1 AND day=${today} AND kind=$2`, [uid, o.cap]);
      amt = Math.min(delta, CAPS[o.cap] - (d?.amount || 0));
      if (amt <= 0) return { ok: false, why: 'cap' };
    }
    if (amt < 0 && Number(w.balance) + amt < 0) { if (o.clamp) amt = -Number(w.balance); else return { ok: false, why: 'funds' }; }
    if (amt === 0) return { ok: false, why: 'zero' };
    const bal = Number(w.balance) + amt;
    await c.query('UPDATE coin_wallets SET balance=$2, earned=earned+$3, spent=spent+$4, updated_at=now() WHERE user_id=$1', [uid, bal, amt > 0 ? amt : 0, amt < 0 ? -amt : 0]);
    const { rows: [l] } = await c.query('INSERT INTO coin_ledger(user_id,delta,balance_after,kind,ref,note,guild_id,actor) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id', [uid, amt, bal, kind, o.ref || null, String(o.note || '').slice(0, 200), o.guildId || null, o.actor || null]);
    if (o.cap && amt > 0) await c.query(`INSERT INTO coin_daily(user_id,day,kind,amount) VALUES($1,${today},$2,$3) ON CONFLICT (user_id,day,kind) DO UPDATE SET amount=coin_daily.amount+EXCLUDED.amount`, [uid, o.cap, amt]);
    return { ok: true, amount: amt, balance: bal, ledgerId: Number(l.id) };
  });
}

export async function getWallet(uid) {
  await ensure();
  const { rows: [w] } = await q('SELECT *, last_checkin::text AS lc FROM coin_wallets WHERE user_id=$1', [uid]);
  return w ? { ...w, balance: Number(w.balance) } : { user_id: uid, balance: 0, earned: 0, spent: 0, frozen: false, streak: 0, last_checkin: null };
}
export async function getBalance(uid) { try { return (await getWallet(uid)).balance; } catch { return null; } }

export async function getUnlocks(gid) {
  await ensure();
  const { rows } = await q('SELECT template FROM template_unlocks WHERE guild_id=$1', [gid]);
  return rows.map((r) => r.template);
}

export async function checkin(uid) {
  await ensure();
  const r = await tx(async (c) => {
    const w = await lockWallet(c, uid);
    const { rows: [t] } = await c.query(`SELECT ${today} AS d, (${today} - 1) AS y`);
    const fmt = (d) => String(d).slice(0, 10);
    const { rows: [t2] } = await c.query(`SELECT ${today}::text AS d, (${today} - 1)::text AS y`); t.d = t2.d; t.y = t2.y;
    const last = w.lc || null;
    if (last === fmt(t.d)) return { done: true };
    const streak = last === fmt(t.y) ? w.streak + 1 : 1;
    await c.query('UPDATE coin_wallets SET streak=$2, last_checkin=$3 WHERE user_id=$1', [uid, streak, fmt(t.d)]);
    return { done: false, streak, day: fmt(t.d) };
  });
  if (r.done) return { ok: false, why: 'already' };
  const p = await getPlatform();
  const dailyAmt = Math.max(1, Math.min(100000, Math.trunc(Number(p.daily_checkin_amount)) || CHECKIN));
  const a = await credit(uid, dailyAmt, 'checkin', { ref: `checkin:${r.day}`, note: `تسجيل يومي (تتابع ${r.streak})`, cap: 'general' });
  let bonus = 0;
  const b = r.streak === 7 ? 10 : r.streak === 30 ? 30 : 0;
  if (b) { const x = await credit(uid, b, 'streak', { ref: `streak:${r.day}`, note: `${r.streak} يوم ورا بعض`, cap: 'general' }); if (x.ok) bonus = x.amount; }
  return { ok: !!a.ok, amount: (a.amount || 0) + bonus, streak: r.streak, why: a.why };
}

const FEATURES = ['levels', 'giveaways', 'tickets', 'music', 'economy', 'fun', 'polls', 'suggestions', 'starboard', 'birthdays'];
const MEM = [[100, 25], [500, 50], [1000, 100]];
const ACT = [[100, 25], [500, 50], [1000, 100], [5000, 250], [10000, 500]];

// بيراجع المكافآت اللي اتحققت ويصرفها (بدون تكرار). guilds = السيرفرات اللي المستخدم هو مالكها.
export async function evaluate(uid, ownedIds) {
  await ensure();
  const out = [];
  const add = async (amt, kind, ref, note, gid) => { const r = await credit(uid, amt, kind, { ref, note, guildId: gid }); if (r.ok) out.push({ amount: r.amount, note }); };
  // تجديد الاشتراك (مرتبط بطلبات الدفع المقبولة بتاعت المستخدم)
  const { rows: pays } = await q("SELECT id, guild_id FROM payment_requests WHERE user_id=$1 AND status='approved' ORDER BY id LIMIT 200", [uid]);
  for (const p of pays) await add(50, 'renew', `renew:${p.id}`, 'ولاء: تجديد اشتراك', p.guild_id);
  if (!ownedIds.length) return out;
  const { rows: gs } = await q(`SELECT guild_id, name, member_count, first_seen FROM bot_guilds WHERE guild_id = ANY($1::text[]) AND member_count >= $2 AND first_seen <= now() - ($3 || ' days')::interval`, [ownedIds, MIN_MEMBERS, String(MIN_AGE_DAYS)]);
  for (const g of gs) {
    const id = g.guild_id, nm = g.name || id;
    await add(100, 'addbot', `addbot:${id}`, `إضافة العيلة لسيرفر ${nm}`, id);
    const [{ rows: [st] }, { rows: sc }, { rows: ss }, { rows: rr }, { rows: [msgs] }] = await Promise.all([
      q('SELECT welcome_channel, log_channel, automod_links, automod_spam FROM guild_settings WHERE guild_id=$1', [id]),
      q('SELECT service FROM service_config WHERE guild_id=$1', [id]),
      q('SELECT service, enabled FROM service_state WHERE guild_id=$1', [id]),
      q('SELECT 1 FROM reaction_roles WHERE guild_id=$1 LIMIT 1', [id]).catch(() => ({ rows: [] })),
      q("SELECT COALESCE(SUM(messages),0)::int AS n FROM daily_stats WHERE guild_id=$1 AND day >= (now() AT TIME ZONE 'Africa/Cairo')::date - 7", [id]),
    ]);
    const have = new Set(sc.map((r) => r.service)), on = new Set(ss.filter((r) => r.enabled).map((r) => r.service));
    const items = [
      ['welcome', 'رسالة ترحيب', !!st?.welcome_channel], ['logs', 'روم اللوج', !!st?.log_channel],
      ['protection', 'الحماية', !!(st?.automod_links || st?.automod_spam || on.has('protection') || on.has('automod'))],
      ['panel', 'بانل تذاكر أو رتب بالريأكشن', rr.length > 0 || have.has('tickets') || have.has('reactionroles')],
    ];
    for (const [k, l, ok] of items) if (ok) await add(20, 'setup', `setup:${id}:${k}`, `إعداد ${l} في ${nm}`, id);
    for (const [n, amt] of MEM) if (g.member_count >= n) await add(amt, 'members', `mem:${id}:${n}`, `${n} عضو في ${nm}`, id);
    for (const [n, amt] of ACT) if (msgs.n >= n) await add(amt, 'activity', `act:${id}:${n}`, `${n} رسالة في أسبوع في ${nm}`, id);
    for (const f of FEATURES) if (have.has(f)) await add(10, 'feature', `feat:${id}:${f}`, `أول استخدام ${f} في ${nm}`, id);
  }
  return out;
}

export async function ledger(uid, n = 40) {
  await ensure();
  const { rows } = await q('SELECT id, delta, balance_after, kind, note, guild_id, reversed, created_at FROM coin_ledger WHERE user_id=$1 ORDER BY id DESC LIMIT $2', [uid, n]);
  return rows.map((r) => ({ ...r, id: Number(r.id), delta: Number(r.delta), balance_after: Number(r.balance_after) }));
}

export async function buy(uid, gid, template) {
  await ensure();
  const n = Number(template);
  if (!Number.isInteger(n) || n < 0 || n >= WT.COUNT) return { ok: false, error: 'قالب غير صالح' };
  const price = WT.PRICE[WT.tierOf(n)];
  if (!price) return { ok: false, error: 'القالب ده مجاني' };
  return tx(async (c) => {
    const w = await lockWallet(c, uid);
    if (w.frozen) return { ok: false, error: 'محفظتك متجمّدة. كلّم المالك.' };
    if ((await c.query('SELECT 1 FROM template_unlocks WHERE guild_id=$1 AND template=$2', [gid, n])).rowCount) return { ok: false, error: 'القالب ده مفتوح قبل كده للسيرفر ده' };
    if (Number(w.balance) < price) return { ok: false, error: `رصيدك ${w.balance} وسعر القالب ${price}` };
    const bal = Number(w.balance) - price;
    await c.query('UPDATE coin_wallets SET balance=$2, spent=spent+$3, updated_at=now() WHERE user_id=$1', [uid, bal, price]);
    const { rows: [l] } = await c.query("INSERT INTO coin_ledger(user_id,delta,balance_after,kind,note,guild_id) VALUES($1,$2,$3,'purchase',$4,$5) RETURNING id", [uid, -price, bal, `شراء قالب #${n + 1}`, gid]);
    await c.query('INSERT INTO template_unlocks(guild_id,template,user_id,price,ledger_id) VALUES($1,$2,$3,$4,$5)', [gid, n, uid, price, l.id]);
    return { ok: true, balance: bal, price };
  });
}

// المالك: استرجاع عملية شراء (بيرجّع العملات وبيقفل القالب تاني)
export async function reversePurchase(ledgerId, actor) {
  await ensure();
  const r = await tx(async (c) => {
    const { rows: [l] } = await c.query("SELECT * FROM coin_ledger WHERE id=$1 AND kind='purchase' FOR UPDATE", [ledgerId]);
    if (!l || l.reversed) return { ok: false, error: 'العملية مش موجودة أو اتراجعت قبل كده' };
    const w = await lockWallet(c, l.user_id);
    const bal = Number(w.balance) - Number(l.delta);
    await c.query('UPDATE coin_wallets SET balance=$2, spent=GREATEST(spent+$3,0), updated_at=now() WHERE user_id=$1', [l.user_id, bal, Number(l.delta)]);
    await c.query('UPDATE coin_ledger SET reversed=true WHERE id=$1', [ledgerId]);
    await c.query("INSERT INTO coin_ledger(user_id,delta,balance_after,kind,note,guild_id,actor) VALUES($1,$2,$3,'refund',$4,$5,$6)", [l.user_id, -Number(l.delta), bal, `استرجاع: ${l.note}`, l.guild_id, actor || null]);
    const { rows: us } = await c.query('SELECT guild_id, template FROM template_unlocks WHERE ledger_id=$1', [ledgerId]);
    await c.query('DELETE FROM template_unlocks WHERE ledger_id=$1', [ledgerId]);
    // لو القالب كان مستخدم على أي كارت في السيرفر، بنرجّع الكارت للشكل الافتراضي
    for (const u of us) {
      for (const [svc, key] of [['welcome', 'image_template'], ['welcome', 'leave_image_template'], ['welcome', 'info_image_template'], ['boosts', 'image_template'], ['levels', 'image_template']]) {
        await c.query('UPDATE service_config SET config = config || jsonb_build_object($3::text, -1) WHERE guild_id=$1 AND service=$2 AND config->>$3 = $4', [u.guild_id, svc, key, String(u.template)]);
      }
    }
    return { ok: true, guilds: [...new Set(us.map((u) => u.guild_id))] };
  });
  // القالب اتقفل والكروت رجعت للافتراضي في service_config: بلّغ البوت فورًا
  if (r.ok) for (const gid of r.guilds || []) await notifyConfig(gid, 'welcome');
  return r;
}
