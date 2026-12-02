import { q, ensure } from './db';

// لقطات يومية للمنصة (سيرفرات/أعضاء، اقتصاد السيرفرات، عملات المنصة) — بتتنادى من كرون bot-watch.
// Idempotent: إعادة النداء في نفس اليوم بتحدّث صف اليوم (ON CONFLICT DO UPDATE).
export async function recordSnapshots() {
  try {
    await ensure();
    const day = `(NOW() AT TIME ZONE 'Africa/Cairo')::date`;
    await q(`INSERT INTO guild_snapshots(day, guilds, members)
      SELECT ${day}, COUNT(*)::int, COALESCE(SUM(member_count),0)::bigint FROM bot_guilds
      ON CONFLICT (day) DO UPDATE SET guilds=EXCLUDED.guilds, members=EXCLUDED.members`);
    await q(`INSERT INTO economy_snapshots(guild_id, day, total_balance, holders, top_balance)
      SELECT guild_id, ${day}, COALESCE(SUM(balance),0)::bigint, COUNT(*) FILTER (WHERE balance > 0)::int, COALESCE(MAX(balance),0)::bigint
      FROM users GROUP BY guild_id
      ON CONFLICT (guild_id, day) DO UPDATE SET total_balance=EXCLUDED.total_balance, holders=EXCLUDED.holders, top_balance=EXCLUDED.top_balance`);
    await q(`INSERT INTO coin_snapshots(day, total, wallets)
      SELECT ${day}, COALESCE(SUM(balance),0)::bigint, COUNT(*)::int FROM coin_wallets
      ON CONFLICT (day) DO UPDATE SET total=EXCLUDED.total, wallets=EXCLUDED.wallets`);
    return { ok: true };
  } catch { return { error: true }; }
}
