import { q } from './db';
import { clean, readValues } from './config';
import { SVC } from './schema';
import { getChannels, getRoles, sendMessage } from './discord';

const EMBED_COLOR = 0x7c5cff;
const fail = (error) => ({ ok: false, error });
const done = (message) => ({ ok: true, message });

export async function runAction(gid, service, action, p) {
  const def = SVC[service]?.actions?.find((a) => a.key === action);
  if (!def) return fail('إجراء غير معروف.');

  // نفلتر القيم حسب تعريف الحقول
  const v = Object.fromEntries(def.fields.map((f) => [f.key, clean(f, p?.[f.key])]));
  const needsChannel = def.fields.some((f) => f.key === 'channel') || action === 'post_panel';
  const channelId = action === 'post_panel' ? clean({ type: 'channel' }, p?.channel) : v.channel;
  if (needsChannel) {
    if (!channelId) return fail('اختار الروم.');
    const chans = await getChannels(gid);
    if (!chans || !chans.some((c) => c.id === channelId && (c.type === 0 || c.type === 5))) return fail('الروم مش صالح.');
  }

  switch (action) {
    case 'send_embed': {
      if (!v.description) return fail('اكتب المحتوى.');
      const color = /^#[0-9a-f]{6}$/i.test(v.color || '') ? parseInt(v.color.slice(1), 16) : EMBED_COLOR;
      const embed = { description: v.description, color };
      if (v.title) embed.title = v.title;
      if (/^https?:\/\//.test(v.image || '')) embed.image = { url: v.image };
      if (v.footer) embed.footer = { text: v.footer };
      const r = await sendMessage(channelId, { embeds: [embed] });
      return r.ok ? done('تم الإرسال ✅') : fail(r.error);
    }
    case 'post_ticket_panel': {
      const r = await sendMessage(channelId, {
        embeds: [{ title: '🎫 الدعم الفني', description: 'محتاج مساعدة؟ اضغط الزر تحت وهنفتحلك تذكرة خاصة.', color: EMBED_COLOR }],
        components: [{ type: 1, components: [{ type: 2, style: 1, label: 'فتح تذكرة', emoji: { name: '🎫' }, custom_id: 'ticket_open' }] }],
      });
      return r.ok ? done('تم إرسال لوحة التذاكر ✅') : fail(r.error);
    }
    case 'post_application_panel': {
      const a = await readValues(gid, 'applications');
      if (!a.review_channel || !a.questions.length) return fail('ضيف روم المراجعة وسؤال واحد على الأقل واحفظ الأول.');
      const r = await sendMessage(channelId, {
        embeds: [{ title: `📋 ${a.title || 'طلب تقديم'}`, description: 'اضغط الزر وعبّي النموذج.', color: EMBED_COLOR }],
        components: [{ type: 1, components: [{ type: 2, style: 1, label: 'قدّم الآن', emoji: { name: '📝' }, custom_id: 'app_open' }] }],
      });
      return r.ok ? done('تم إرسال لوحة التقديم ✅') : fail(r.error);
    }
    case 'post_panel': {
      const { panels } = await readValues(gid, service);
      const panel = panels[Number(p?.index)];
      if (!panel) return fail('احفظ اللوحة الأول وبعدين ابعتها.');
      if (!panel.roles.length) return fail('اختار رتبة واحدة على الأقل.');
      const roles = (await getRoles(gid)) || [];
      const buttons = panel.roles.map((rid) => ({ type: 2, style: 2, label: (roles.find((r) => r.id === rid)?.name || 'رتبة').slice(0, 80), custom_id: `rr:${panel.id}:${rid}` }));
      const rows = [];
      for (let i = 0; i < buttons.length; i += 5) rows.push({ type: 1, components: buttons.slice(i, i + 5) });
      const r = await sendMessage(channelId, { embeds: [{ title: panel.title, description: panel.description, color: EMBED_COLOR }], components: rows });
      return r.ok ? done('تم إرسال اللوحة ✅') : fail(r.error);
    }
    case 'create_giveaway': {
      if (!v.prize) return fail('اكتب الجائزة.');
      const ends = new Date(Date.now() + v.minutes * 60000);
      const { rows } = await q(
        'INSERT INTO giveaways(guild_id,channel_id,prize,winners,ends_at) VALUES($1,$2,$3,$4,$5) RETURNING id', [gid, channelId, v.prize, v.winners, ends]);
      const id = rows[0].id;
      const r = await sendMessage(channelId, {
        embeds: [{ title: '🎉 سحب جديد', description: `🎁 **${v.prize}**\n⏰ ينتهي: <t:${Math.floor(ends / 1000)}:R>\n🏆 الفائزين: ${v.winners}\n\nاضغط الزر عشان تشارك!`, color: EMBED_COLOR, footer: { text: `ID: ${id}` } }],
        components: [{ type: 1, components: [{ type: 2, style: 3, label: 'دخول / انسحاب', emoji: { name: '🎉' }, custom_id: `gw_join:${id}` }] }],
      });
      if (!r.ok) { await q('DELETE FROM giveaways WHERE id=$1', [id]); return fail(r.error); }
      await q('UPDATE giveaways SET message_id=$2 WHERE id=$1', [id, r.data.id]);
      return done(`بدأ السحب (ID: ${id}) ✅`);
    }
    case 'create_backup': {
      const [channels, roles] = await Promise.all([getChannels(gid), getRoles(gid)]);
      if (!channels || !roles) return fail('معرفتش أجيب بيانات السيرفر — اتأكد من DISCORD_BOT_TOKEN.');
      const data = { guild: { id: gid }, roles, channels, createdAt: new Date().toISOString() };
      await q("INSERT INTO backups(guild_id,kind,data) VALUES($1,'manual',$2)", [gid, JSON.stringify(data)]);
      await q("DELETE FROM backups WHERE guild_id=$1 AND kind='manual' AND id NOT IN (SELECT id FROM backups WHERE guild_id=$1 AND kind='manual' ORDER BY id DESC LIMIT 10)", [gid]);
      return done('تم إنشاء النسخة ✅ — حدّث الصفحة لتظهر في القايمة.');
    }
    default: return fail('إجراء غير معروف.');
  }
}
