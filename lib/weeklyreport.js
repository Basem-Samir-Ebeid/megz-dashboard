import { q, ensure } from '@/lib/db';

const API = 'https://discord.com/api/v10';
const hdr = () => ({ Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' });
const n = (x) => Number(x || 0).toLocaleString('en-US');
const val = async (k) => { const { rows: [r] } = await q('SELECT value FROM platform_settings WHERE key=$1', [k]); return typeof r?.value === 'string' ? r.value.trim() : ''; };

async function sendEmbed(userId, channelId, embed) {
  let ok = false;
  if (/^\d{17,20}$/.test(userId)) {
    const c = await fetch(`${API}/users/@me/channels`, { method: 'POST', headers: hdr(), body: JSON.stringify({ recipient_id: userId }) });
    if (c.ok) { const ch = await c.json(); ok = (await fetch(`${API}/channels/${ch.id}/messages`, { method: 'POST', headers: hdr(), body: JSON.stringify({ embeds: [embed] }) })).ok || ok; }
  }
  if (/^\d{17,20}$/.test(channelId)) ok = (await fetch(`${API}/channels/${channelId}/messages`, { method: 'POST', headers: hdr(), body: JSON.stringify({ embeds: [embed] }) })).ok || ok;
  return ok;
}

// تقرير أسبوعي للمالك (نشاط السيرفرات + الاشتراكات). بيتبعت مرة واحدة في الأسبوع (الحالة في platform_settings: last_weekly_report).
export async function weeklyReport() {
  try {
    await ensure();
    const [userId, channelId] = await Promise.all([val('notify_user_id'), val('reminder_channel_id')]);
    if (!userId && !channelId) return { skipped: 'no destination' };
    const { rows: [wk] } = await q(`SELECT to_char(NOW() AT TIME ZONE 'Africa/Cairo','IYYY-"W"IW') AS w`);
    if ((await val('last_weekly_report')) === wk.w) return { skipped: 'already sent' };

    const [{ rows: [act] }, { rows: top }, { rows: [sub] }, { rows: soon }, { rows: [rev] }, { rows: [guilds] }] = await Promise.all([
      q(`SELECT COALESCE(SUM(messages),0)::int AS msgs, COALESCE(SUM(joins),0)::int AS joins, COALESCE(SUM(leaves),0)::int AS leaves, COALESCE(SUM(voice_minutes),0)::int AS vm FROM daily_stats WHERE day >= CURRENT_DATE - 7 AND day < CURRENT_DATE`),
      q(`SELECT COALESCE(b.name, d.guild_id) AS name, SUM(d.messages)::int AS m FROM daily_stats d LEFT JOIN bot_guilds b ON b.guild_id=d.guild_id WHERE d.day >= CURRENT_DATE - 7 AND d.day < CURRENT_DATE GROUP BY 1 ORDER BY m DESC LIMIT 3`),
      q(`SELECT COUNT(*) FILTER (WHERE expires_at > NOW())::int AS active, COUNT(*) FILTER (WHERE expires_at <= NOW() AND expires_at > NOW() - interval '7 days')::int AS lapsed FROM subscriptions`),
      q(`SELECT COALESCE(b.name, s.guild_id) AS name, s.expires_at FROM subscriptions s LEFT JOIN bot_guilds b ON b.guild_id=s.guild_id WHERE s.expires_at > NOW() AND s.expires_at <= NOW() + interval '7 days' ORDER BY s.expires_at LIMIT 8`),
      q(`SELECT COUNT(*)::int AS cnt, COALESCE(SUM(amount_num),0)::float AS total FROM payment_requests WHERE status='approved' AND decided_at >= NOW() - interval '7 days'`),
      q('SELECT COUNT(*)::int AS c FROM bot_guilds'),
    ]);

    const fields = [
      { name: '📈 النشاط (آخر 7 أيام)', value: `رسايل: **${n(act.msgs)}**\nدخول: **${n(act.joins)}** · خروج: **${n(act.leaves)}**\nدقايق صوت: **${n(act.vm)}**`, inline: false },
    ];
    if (top.length) fields.push({ name: '🏆 أنشط سيرفرات', value: top.map((t, i) => `${i + 1}. ${t.name} (${n(t.m)} رسالة)`).join('\n'), inline: false });
    fields.push({ name: '👑 الاشتراكات', value: `فعّالة: **${n(sub.active)}** · انتهت هذا الأسبوع: **${n(sub.lapsed)}**\nإيراد الأسبوع: **${n(rev.total)}** جنيه (${n(rev.cnt)} عملية)`, inline: false });
    if (soon.length) fields.push({ name: '⏰ بتنتهي خلال 7 أيام', value: soon.map((s) => `• ${s.name} - ${new Date(s.expires_at).toLocaleDateString('en-GB', { timeZone: 'Africa/Cairo' })}`).join('\n'), inline: false });
    const embed = { title: `📋 التقرير الأسبوعي - ${wk.w}`, description: `السيرفرات اللي فيها البوت: ${n(guilds.c)}`, color: 0x7c5cff, fields, timestamp: new Date().toISOString() };

    // نحجز الأسبوع الأول (تحديث ذري) عشان مفيش تقريرين، ونرجّعه لو الإرسال فشل
    const prev = await val('last_weekly_report');
    const claim = await q(`INSERT INTO platform_settings(key,value) VALUES('last_weekly_report',$1::jsonb) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value WHERE platform_settings.value::text IS DISTINCT FROM EXCLUDED.value::text`, [JSON.stringify(wk.w)]);
    if (!claim.rowCount) return { skipped: 'claimed elsewhere' };
    const ok = await sendEmbed(userId, channelId, embed);
    if (!ok) await q(`INSERT INTO platform_settings(key,value) VALUES('last_weekly_report',$1::jsonb) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, [JSON.stringify(prev)]);
    return { sent: ok };
  } catch (e) { return { error: String(e.message || e).slice(0, 120) }; }
}
