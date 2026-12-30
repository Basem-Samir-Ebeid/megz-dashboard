// إشعارات لحظية للبوت عبر pg_notify (LISTEN على جانب البوت):
// - megz_bot_commands: أمر جديد في bot_commands يتنفذ فورًا.
// - megz_config: إعدادات اتغيرت؛ الـpayload JSON فيه guild_id وservice
//   (service = مفتاح الخدمة، أو 'platform' لإعدادات المنصة العامة،
//   أو وصف النطاق زي 'guild_settings'/'channel_rules'/'stream').
// الإشعار best-effort دايمًا: لو فشل، استطلاع البوت الدوري احتياطي
// فالتعديل يوصل برضه — عشان كده مفيش حفظ بيقع بسبب الإشعار.
import { q } from './db';

export async function notifyBotCommands() {
  try { await q("SELECT pg_notify('megz_bot_commands','1')"); } catch { /* polling fallback */ }
}

export async function notifyConfig(guildId, service) {
  try {
    await q("SELECT pg_notify('megz_config', $1)",
      [JSON.stringify({ guild_id: guildId ? String(guildId) : null, service: service || 'platform' })]);
  } catch { /* polling fallback */ }
}
