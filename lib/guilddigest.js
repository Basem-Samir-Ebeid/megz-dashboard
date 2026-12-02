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
        // 💰 الاقتصاد: من اللقطات اليومية (economy_snapshots) لو موجودة، وإلا من الأرصدة الحالية. أي خطأ هنا ميوقعش الملخص.
        try {
          const { rows: snaps } = await q('SELECT day, total_balance, holders FROM economy_snapshots WHERE guild_id=$1 ORDER BY day DESC LIMIT 60', [g.guild_id]);
          const { rows: [rich] } = await q('SELECT user_id, balance FROM users WHERE guild_id=$1 ORDER BY balance DESC LIMIT 1', [g.guild_id]);
          const richLine = rich ? `أغنى عضو: <@${rich.user_id}> (${n(rich.balance)})` : null;
          if (snaps.length) {
            const latest = snaps[0];
            const target = new Date(new Date(latest.day).getTime() - 7 * 864e5);
            let old = null, bestDiff = Infinity;
            for (const s of snaps) { const d = Math.abs(new Date(s.day).getTime() - target.getTime()); if (d < bestDiff) { bestDiff = d; old = s; } }
            const lines = [`إجمالي العملات: **${n(latest.total_balance)}**${latest.holders != null ? ` · عند ${n(latest.holders)} عضو` : ''}`];
            if (old && old !== latest) { const delta = Number(latest.total_balance) - Number(old.total_balance); lines.push(`صافي التغير في ٧ أيام: **${delta >= 0 ? '+' : '−'}${n(Math.abs(delta))}**`); }
            if (richLine) lines.push(richLine);
            fields.push({ name: '💰 الاقتصاد', value: lines.join('\n'), inline: false });
          } else {
            const { rows: [sum] } = await q('SELECT COALESCE(SUM(balance),0)::bigint AS s, COUNT(*) FILTER (WHERE balance > 0)::int AS h FROM users WHERE guild_id=$1', [g.guild_id]);
            const lines = [`إجمالي العملات: **${n(sum.s)}**`];
            if (richLine) lines.push(richLine);
            lines.push('📊 حركة الاقتصاد هتظهر كاملة من الأسبوع الجاي (اللقطات اليومية بدأت تتجمع)');
            fields.push({ name: '💰 الاقتصاد', value: lines.join('\n'), inline: false });
          }
        } catch { /* جدول اللقطات لسه مش موجود — تجاهل */ }
        // 🗣️ الأكثر نشاطًا: من member_daily_stats (جدول جديد، ممكن يكون فاضي لسه)
        try {
          const { rows: act } = await q(`SELECT user_id, SUM(messages)::int AS m FROM member_daily_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - 7 AND day < CURRENT_DATE GROUP BY user_id ORDER BY m DESC LIMIT 3`, [g.guild_id]);
          if (act.length) fields.push({ name: '🗣️ الأكثر نشاطًا هذا الأسبوع', value: act.map((u, i) => `${i + 1}. <@${u.user_id}> — ${n(u.m)} رسالة`).join('\n'), inline: false });
        } catch { /* الجدول لسه مش موجود — تجاهل */ }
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
