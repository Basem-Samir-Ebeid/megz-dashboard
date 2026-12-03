// أوامر الداشبورد ← البوت (bot_commands) + صندوق أحداث الويبهوكات.
// enqueueBotCommand بيعمل نفس الـINSERT اللي الكود كان بيعمله يدويًا، وبعده
// بيبعت pg_notify عشان البوت (LISTEN megz_bot_commands) ينفّذ فورًا بدل ما
// يستنى دورة الـpolling — والإشعار best-effort: لو فشل، الـpolling شغال كاحتياط.
import { q } from './db';

export async function enqueueBotCommand(guildId, kind, payload, createdBy, createdByName) {
  const { rows: [row] } = await q(
    'INSERT INTO bot_commands(guild_id,kind,payload,created_by,created_by_name) VALUES($1,$2,$3,$4,$5) RETURNING id',
    [guildId ?? '', kind, JSON.stringify(payload ?? {}), createdBy ?? null, createdByName ?? null]);
  try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* الـpolling احتياطي */ }
  return row?.id;
}

// حدث ويبهوك: البوت بيوصّله لكل ويبهوكات السيرفر المشتركة في الحدث ده (توقيع HMAC).
export async function enqueueWebhookEvent(guildId, event, payload) {
  const { rows: [row] } = await q(
    'INSERT INTO webhook_outbox(guild_id,event,payload) VALUES($1,$2,$3) RETURNING id',
    [guildId, event, JSON.stringify(payload ?? {})]);
  return row?.id;
}
