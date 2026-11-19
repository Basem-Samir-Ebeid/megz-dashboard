import { cookies } from 'next/headers';
import crypto from 'crypto';
import { q, ensure } from './db';

export const COOKIE = 'megz_session';
export const TTL = 7 * 864e5;

export async function createSession(user, guilds) {
  await ensure();
  await q('DELETE FROM sessions WHERE expires_at < NOW()');
  const id = crypto.randomBytes(32).toString('hex');
  await q('INSERT INTO sessions(id,user_data,guilds,expires_at) VALUES($1,$2,$3,$4)',
    [id, JSON.stringify(user), JSON.stringify(guilds), new Date(Date.now() + TTL)]);
  return id;
}

export async function getSession() {
  const id = cookies().get(COOKIE)?.value;
  if (!id) return null;
  await ensure();
  const { rows } = await q('SELECT * FROM sessions WHERE id=$1 AND expires_at > NOW()', [id]);
  if (!rows[0]) return null;
  return { id, user: rows[0].user_data, guilds: rows[0].guilds };
}

export async function destroySession() {
  const id = cookies().get(COOKIE)?.value;
  if (id) await q('DELETE FROM sessions WHERE id=$1', [id]).catch(() => {});
}
