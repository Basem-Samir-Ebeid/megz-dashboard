// مصادقة الـPublic API: Authorization: Bearer <key> → بنبص على هاش SHA-256
// في api_keys، والمفتاح ملزوم بسيرفره (guild_id اللي في الصف نفسه).
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { q, ensure } from '@/lib/db';

export const errJson = (error, status) => NextResponse.json({ ok: false, error }, { status });

// بيرجع { key } عند النجاح أو { res } رد جاهز (401/403)
export async function authApiKey(req, scope = 'read') {
  const h = req.headers.get('authorization') || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return { res: errJson('missing_api_key', 401) };
  await ensure();
  const hash = crypto.createHash('sha256').update(m[1].trim()).digest('hex');
  const { rows: [key] } = await q('SELECT * FROM api_keys WHERE key_hash=$1', [hash]);
  if (!key) return { res: errJson('invalid_api_key', 401) };
  const scopes = String(key.scopes || 'read').split(/[,\s]+/).filter(Boolean);
  if (!scopes.includes('*') && !scopes.includes(scope)) return { res: errJson('insufficient_scope', 403) };
  if (!key.guild_id) return { res: errJson('key_not_bound_to_guild', 403) };
  await q('UPDATE api_keys SET last_used_at=NOW() WHERE id=$1', [key.id]).catch(() => {});
  return { key };
}
