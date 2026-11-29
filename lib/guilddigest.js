import { q, ensure } from '@/lib/db';
import { sendMessage } from '@/lib/discord';

const n = (x) => Number(x || 0).toLocaleString('en-US');
const arrow = (cur, prev) => { if (!prev) return cur ? ' 🆕' : ''; const d = Math.round(((cur - prev) / prev) * 100); return d === 0 ? ' (=)' : ` (${d > 0 ? '▲' : '▼'} ${Math.abs(d)}%)`; };

// ملخص أسبوعي لكل سيرفر مفعّل فيه الخدمة (weeklydigest) في روم الإدارة. بيتنادى من كرون التقرير الأسبوعي. آمن للنداء المتكرر (مرة في الأسبوع لكل سيرفر).
export async function guildDigests() {
  try {
    await ensure();
    await q('CREATE TABLE IF NOT EXISTS guild_digest_sent (guild_id TEXT, week TEXT, PRIMARY KEY (guild_id, week))');
    const { rows: [wk] } = await q(`SELECT to_char(NOW() AT TIME ZONE 'Africa/Cairo','IYYY-"W"IW') AS w`);
    const { rows: gs } = await q(`SELECT sc.guild_id, sc.config::jsonb->>'channel' AS channel, b.name, b.member_count
      FROM service_config sc LEFT JOIN bot_guilds b ON b.guild_id=sc.guild_id
      WHERE sc.service='weeklydigest' AND sc.config::jsonb->>'enabled'='true' AND sc.config::jsonb->>'channel' ~ '^[0-9]{17,20}$' LIMIT 100`);
    let sent = 0, failed = 0;
    for (const g of gs) {
      const claim = await q('INSERT INTO guild_digest_sent(guild_id,week) VALUES($1,$2) ON CONFLICT DO NOTHING', [g.guild_id, wk.w]);
      if (!claim.rowCount) continue;
      try {
        const [{ rows: [cur] }, { rows: [prev] }, { rows: [warn] }, { rows: chans }, { rows: top }] = await Promise.all([
          q(`SELECT COALESCE(SUM(messages),0)::int AS m, COALESCE(SUM(joins),0)::int AS j, COALESCE(SUM(leaves),0)::int AS l, COALESCE(SUM(voice_minutes),0)::int AS v FROM daily_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - 7 AND day < CURRENT_DATE`, [g.guild_id]),
          q(`SELECT COALESCE(SUM(messages),0)::int AS m, COALESCE(SUM(joins),0)::int AS j, COALESCE(SUM(leaves),0)::int AS l, COALESCE(SUM(voice_minutes),0)::int AS v FROM daily_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - 14 AND day < CURRENT_DATE - 7`, [g.guild_id]),
          q(`SELECT COUNT(*)::int AS c FROM warnings WHERE guild_id=$1 AND created_at >= NOW() - interval '7 days'`, [g.guild_id]),
          q(`SELECT channel_id, SUM(messages)::int AS m FROM channel_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - 7 AND day < CURRENT_DATE GROUP BY channel_id ORDER BY m DESC LIMIT 3`, [g.guild_id]),
          q(`SELECT user_id, level, xp FROM users WHERE guild_id=$1 ORDER BY level DESC, xp DESC LIMIT 3`, [g.guild_id]),
        ]);
        const fields = [
          { name: '👥 الأعضاء', value: `دخول: **${n(cur.j)}**${arrow(cur.j, prev.j)}\nخروج: **${n(cur.l)}**${arrow(cur.l, prev.l)}\nالصافي: **${cur.j - cur.l >= 0 ? '+' : ''}${n(cur.j - cur.l)}**${g.member_count ? ` · الإجمالي ${n(g.member_count)}` : ''}`, inline: true },
          { name: '💬 النشاط', value: `رسائل: **${n(cur.m)}**${arrow(cur.m, prev.m)}\nدقايق صوت: **${n(cur.v)}**${arrow(cur.v, prev.v)}`, inline: true },
          { name: '⚠️ الإدارة', value: `تحذيرات الأسبوع: **${n(warn.c)}**`, inline: true },
        ];
        if (chans.length) fields.push({ name: '🔥 أنشط الرومات', value: chans.map((c, i) => `${i + 1}. <#${c.channel_id}> (${n(c.m)})`).join('\n'), inline: false });
        if (top.length) fields.push({ name: '🏆 أعلى المستويات حاليًا', value: top.map((u, i) => `${i + 1}. <@${u.user_id}> - لفل ${u.level}`).join('\n'), inline: false });
        const r = await sendMessage(g.channel, { embeds: [{ title: `📋 ملخص ${g.name || 'السيرفر'} الأسبوعي`, description: `آخر 7 أيام · ${wk.w}`, color: 0x7c5cff, fields, timestamp: new Date().toISOString() }], allowed_mentions: { parse: [] } });
        if (!r.ok) throw new Error(r.error);
        sent++;
      } catch (e) {
        failed++;
        await q('DELETE FROM guild_digest_sent WHERE guild_id=$1 AND week=$2', [g.guild_id, wk.w]).catch(() => {});
      }
    }
    return { sent, failed };
  } catch (e) { return { error: String(e.message || e).slice(0, 120) }; }
}
