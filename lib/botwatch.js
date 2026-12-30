import { q, ensure } from '@/lib/db';

const API = 'https://discord.com/api/v10';
const DOWN_AFTER_MS = 5 * 60 * 1000; // مش بنعتبره واقع إلا لو النبض متوقف 5 دقايق (عشان إعادة التشغيل العادية)

async function dm(userId, content) {
  const h = { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' };
  const c = await fetch(`${API}/users/@me/channels`, { method: 'POST', headers: h, body: JSON.stringify({ recipient_id: userId }) });
  if (!c.ok) return false;
  const ch = await c.json();
  const m = await fetch(`${API}/channels/${ch.id}/messages`, { method: 'POST', headers: h, body: JSON.stringify({ content }) });
  return m.ok;
}

// بيتنادى من: كرون يومي، /api/cron/bot-watch (لو حد نادى عليه من خدمة مراقبة)، وكمان من فتح أي صفحة داشبورد.
// بيبعت رسالة واحدة لكل انقطاع + رسالة "رجع" واحدة. الحالة متخزنة في platform_settings (bot_watch).
export async function botWatch() {
  try {
    await ensure();
    const [{ rows: [b] }, { rows: [u] }, { rows: [st] }] = await Promise.all([
      q('SELECT last_heartbeat FROM bot_status WHERE id=1'),
      q("SELECT value FROM platform_settings WHERE key='notify_user_id'"),
      q("SELECT value FROM platform_settings WHERE key='bot_watch'"),
    ]);
    const userId = typeof u?.value === 'string' ? u.value.trim() : '';
    if (!b?.last_heartbeat || !/^\d{17,20}$/.test(userId)) return { skipped: true };
    const age = Date.now() - new Date(b.last_heartbeat).getTime();
    const state = st?.value && typeof st.value === 'object' ? st.value : { down: false };
    const put = async (next) => {
      // تحديث ذري عشان مفيش رسالتين لو الدالة اتنادت مرتين في نفس اللحظة
      if (!st) {
        const r = await q("INSERT INTO platform_settings(key,value) VALUES('bot_watch',$1::jsonb) ON CONFLICT (key) DO NOTHING", [JSON.stringify(next)]);
        return r.rowCount > 0;
      }
      const r = await q("UPDATE platform_settings SET value=$2::jsonb WHERE key='bot_watch' AND value::text=$1::jsonb::text", [JSON.stringify(state), JSON.stringify(next)]);
      return r.rowCount > 0;
    };
    if (age > DOWN_AFTER_MS && !state.down) {
      const next = { down: true, since: new Date(b.last_heartbeat).toISOString() };
      if (await put(next)) {
        await q('INSERT INTO status_incidents(started_at) VALUES($1)', [b.last_heartbeat]).catch(() => {});
        const ok = await dm(userId, `⛔ **M̷e̷G̷z̷ Bot واقف**\nآخر نبض كان من ${Math.round(age / 60000)} دقيقة. شغّله على الجهاز: \`schtasks /run /tn "MeGz Bot"\`\nهبعتلك رسالة تانية أول ما يرجع.`);
        if (!ok) await q("UPDATE platform_settings SET value=$1::jsonb WHERE key='bot_watch'", [JSON.stringify({ down: false })]); // مقدرتش أبعت: جرّب تاني بعدين
        return { sent: ok, kind: 'down' };
      }
    } else if (age < 150000 && state.down) {
      if (await put({ down: false })) {
        await q('UPDATE status_incidents SET ended_at=NOW() WHERE ended_at IS NULL').catch(() => {});
        const mins = state.since ? Math.round((Date.now() - new Date(state.since).getTime()) / 60000) : null;
        await dm(userId, `✅ **M̷e̷G̷z̷ Bot رجع يشتغل**${mins ? `\nكان واقف حوالي ${mins} دقيقة.` : ''}`);
        return { sent: true, kind: 'up' };
      }
    }
    return { ok: true };
  } catch { return { error: true }; }
}
