import { q } from './db';

const sumNeed = (L) => { L = Math.max(0, Number(L) || 0); return 5 * ((L - 1) * L * (2 * L - 1)) / 6 + 50 * (L * (L - 1)) / 2 + 100 * L; };
export const totalXp = (u) => sumNeed(u?.level) + (Number(u?.xp) || 0) + sumNeed(u?.vlevel) + (Number(u?.vxp) || 0);

export async function balanceOf(gid, uid) {
  const [{ rows: [u] }, { rows: [w] }] = await Promise.all([
    q('SELECT xp, level, vxp, vlevel FROM users WHERE guild_id=$1 AND user_id=$2', [gid, uid]),
    q('SELECT spent FROM shop_wallet WHERE guild_id=$1 AND user_id=$2', [gid, uid]),
  ]);
  const earned = totalXp(u), spent = Number(w?.spent) || 0;
  return { earned, spent, points: Math.max(0, earned - spent) };
}
