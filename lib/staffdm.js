import { q } from '@/lib/db';

const API = 'https://discord.com/api/v10';
const clip = (s, n) => String(s || '').slice(0, n);
const unix = (d) => Math.floor(new Date(d).getTime() / 1000);

async function dcall(method, path, body) {
  const r = await fetch(API + path, { method, cache: 'no-store', headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data: j };
}

export async function getStaffCfg(gid) {
  const { rows } = await q("SELECT config FROM service_config WHERE guild_id=$1 AND service='staffdm'", [gid]);
  const c = rows[0]?.config || {};
  return typeof c === 'string' ? JSON.parse(c) : c;
}

// نفس شكل رسالة البوت (src/events/staffdm.js)
const timeline = () => '🟢 اتبعتت · Sent  ▬  🟡 مستني ردك · Awaiting your reply  ▬  ⚪ اتقفلت · Closed';
export function dmEmbed(t, g, body) {
  const icon = g.icon ? `https://cdn.discordapp.com/icons/${g.guild_id}/${g.icon}.png?size=128` : undefined;
  return {
    author: { name: `${g.name} · OFFICIAL STAFF MESSAGE`, icon_url: icon },
    title: t.subject ? `موضوع: ${clip(t.subject, 200)}` : 'رسالة من الإدارة | Message from staff',
    description: clip(body, 3500), color: 0x5865f2, thumbnail: icon ? { url: icon } : undefined,
    fields: [
      { name: 'من | From', value: `${t.display_name} · ${g.name}`, inline: true },
      { name: 'الرد متاح حتى | Reply until', value: `<t:${unix(t.expires_at)}:R> (<t:${unix(t.expires_at)}:f>)`, inline: true },
      { name: 'الحالة | Status', value: timeline(), inline: false },
    ],
    footer: { text: `رسالة رسمية من إدارة السيرفر | Official message from the server staff · S-${t.id}` },
  };
}

export async function sendStaffDm({ guild, cfg, user, staff, subject, message, hours, display }) {
  const hrs = Math.min(720, Math.max(1, Number(hours) || Number(cfg.default_hours) || 48));
  const dn = clip(display, 60) || clip(cfg.display_name, 60) || 'فريق الإدارة';
  const { rows: [t] } = await q(`INSERT INTO staffdm_threads (guild_id,user_id,user_name,staff_id,staff_name,subject,display_name,hours,status,expires_at,source)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'waiting', now() + make_interval(hours => $8::int), 'dashboard') RETURNING *`,
  [guild.guild_id, user.id, user.username, staff.id, staff.name || staff.id, clip(subject, 200) || null, dn, hrs]);
  const ch = await dcall('POST', '/users/@me/channels', { recipient_id: user.id });
  let m = null;
  if (ch.ok) {
    m = await dcall('POST', `/channels/${ch.data.id}/messages`, {
      embeds: [dmEmbed(t, guild, message)],
      components: [{ type: 1, components: [
        { type: 2, style: 1, label: 'رد على الإدارة | Reply', custom_id: `stfU:${t.id}` },
        { type: 2, style: 2, label: 'تم، مفيش رد | No reply needed', custom_id: `stfN:${t.id}` }] }],
    });
  }
  if (!ch.ok || !m?.ok) {
    await q("UPDATE staffdm_threads SET status='failed' WHERE id=$1", [t.id]);
    return { ok: false, error: 'مقدرتش أبعت للعضو. غالبًا الخاص مقفول عنده.', id: t.id };
  }
  await q('UPDATE staffdm_threads SET dm_channel_id=$2, dm_message_id=$3 WHERE id=$1', [t.id, m.data.channel_id, m.data.id]);
  await q("INSERT INTO staffdm_msgs (thread_id,dir,author_id,author_name,content) VALUES ($1,'out',$2,$3,$4)", [t.id, staff.id, staff.name || staff.id, clip(message, 4000)]);
  if (cfg.staff_channel) {
    await dcall('POST', `/channels/${cfg.staff_channel}/messages`, {
      embeds: [{ title: `📤 رسالة رسمية S-${t.id}`, color: 0x5865f2, description: `${staff.name || staff.id} (من الداشبورد) بعت لـ <@${user.id}> (${user.username})${t.subject ? `\nالموضوع: ${clip(t.subject, 100)}` : ''}\n>>> ${clip(message, 900)}`, footer: { text: `الرد متاح لحد ${hrs} ساعة` }, timestamp: new Date().toISOString() }],
      allowed_mentions: { parse: [] },
    });
  }
  return { ok: true, id: t.id, expires_at: t.expires_at };
}
