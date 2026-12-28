import { q } from './db';
import { clean, readValues } from './config';
import { SVC } from './schema';
import { getChannels, getRoles, sendMessage, patchMe } from './discord';
import { toDiscord, componentsOf } from './message';
import { enqueueBotCommand } from './botCommands';

const EMBED_COLOR = 0x7c5cff;
const fail = (error) => ({ ok: false, error });

// نفس تنسيق مدة السحب بتاع البوت (src/giveaway.js formatDuration)
function formatDuration(ms) {
  let s = Math.floor((Number(ms) || 0) / 1000);
  if (s <= 0) return 'أقل من ثانية';
  const units = [
    [86400, 'يوم', 'يومان', 'أيام', 'يوم'],
    [3600, 'ساعة', 'ساعتان', 'ساعات', 'ساعة'],
    [60, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة'],
    [1, 'ثانية', 'ثانيتان', 'ثوانٍ', 'ثانية'],
  ];
  const parts = [];
  for (const [sec, one, two, few, many] of units) {
    const n = Math.floor(s / sec);
    if (!n) continue;
    s -= n * sec;
    parts.push(n === 1 ? one : n === 2 ? two : `${n} ${n <= 10 ? few : many}`);
    if (parts.length >= 3) break;
  }
  return parts.join(' و ');
}
const done = (message) => ({ ok: true, message });

export async function runAction(gid, service, action, p, user) {
  const svc = SVC[service];
  // أزرار «إرسال» جوه القوايم (itemAction) مش في actions، فبنعتبرها إجراء صالح لو معرّفة في حقول الخدمة
  const isItem = !!svc?.fields?.some((f) => f.itemAction?.key === action);
  const def = svc?.actions?.find((a) => a.key === action) || (isItem ? { key: action, fields: [] } : null);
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
      if (service === 'tickets') {
        const { panels } = await readValues(gid, 'tickets');
        const pn = panels[Number(p?.index)];
        if (!pn) return fail('احفظ اللوحة الأول وبعدين ابعتها.');
        const payload = toDiscord(pn.message, { serverName: 'السيرفر' }) || { embeds: [{ title: '🎫 الدعم الفني', description: 'اضغط الزر لفتح تذكرة.', color: EMBED_COLOR }] };
        const reasons = pn.reasons || [];
        let components;
        if (pn.style === 'menu' && reasons.length) {
          components = [{ type: 1, components: [{ type: 3, custom_id: `tkm:${pn.id}`, placeholder: 'اختر سبب التذكرة', options: reasons.slice(0, 25).map((r, i) => ({ label: r.label.slice(0, 100), value: String(i), ...(r.description ? { description: r.description.slice(0, 100) } : {}) })) }] }];
        } else {
          const list = reasons.length ? reasons.slice(0, 5).map((r, i) => ({ label: r.label, idx: i })) : [{ label: pn.button_label || 'فتح تذكرة', idx: 0 }];
          components = [{ type: 1, components: list.map((b) => ({ type: 2, style: 1, label: b.label.slice(0, 80), custom_id: `tko:${pn.id}:${b.idx}` })) }];
        }
        const r = await sendMessage(channelId, { ...payload, components });
        return r.ok ? done('تم إرسال لوحة التذاكر ✅') : fail(r.error);
      }
      if (service === 'applications') {
        const { apps } = await readValues(gid, 'applications');
        const a = apps[Number(p?.index)];
        if (!a) return fail('احفظ التقديم الأول وبعدين ابعته.');
        if (!a.review_channel || !a.questions.length) return fail('ضيف روم المراجعة وسؤال واحد على الأقل.');
        const r = await sendMessage(channelId, {
          embeds: [{ title: `📋 ${a.name || 'طلب تقديم'}`, description: 'اضغط الزر وعبّي النموذج.', color: EMBED_COLOR }],
          components: [{ type: 1, components: [{ type: 2, style: 1, label: 'قدّم الآن', emoji: { name: '📝' }, custom_id: `aps:${a.id}` }] }],
        });
        return r.ok ? done('تم إرسال لوحة التقديم ✅') : fail(r.error);
      }
      if (service === 'embeds' || service === 'components') {
        const { messages } = await readValues(gid, service);
        const m = messages[Number(p?.index)];
        if (!m) return fail('احفظ الرسالة الأول وبعدين ابعتها.');
        const payload = toDiscord(m.message, { serverName: 'السيرفر' });
        if (!payload) return fail('الرسالة فاضية.');
        const r = await sendMessage(channelId, { ...payload, components: service === 'components' ? componentsOf(m) : [] });
        return r.ok ? done('تم إرسال الرسالة ✅') : fail(r.error);
      }
      const { panels } = await readValues(gid, service);
      const panel = panels[Number(p?.index)];
      if (!panel) return fail(`اللوحة رقم ${Number(p?.index) + 1} مش متسجلة (المحفوظ ${panels.length} لوحة). احفظ وجرب تاني. [v3]`);
      if (!panel.roles?.length) return fail(`اللوحة اتحفظت من غير رتب (0 رتب محفوظة). اختار الرتب واحفظ. [v3]`);
      const roles = (await getRoles(gid)) || [];
      const needApproval = service === 'colors' && panel.approval === true;
      if (needApproval && !/^\d{17,20}$/.test(panel.review_channel || '')) return fail('حدد روم مراجعة الطلبات واحفظ الأول (الاختيار بموافقة الإدارة شغّال).');
      const buttons = panel.roles.map((rid) => ({ type: 2, style: 2, label: (roles.find((r) => r.id === rid)?.name || 'رتبة').slice(0, 80), custom_id: `${needApproval ? 'rq' : 'rr'}:${panel.id}:${rid}` }));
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
      const gc = await readValues(gid, 'giveaways');
      const dur = formatDuration(v.minutes * 60000);
      const custom = toDiscord(gc.start_msg, { prize: v.prize, starEmoji: '🎉', hoster: user?.id ? `<@${user.id}>` : 'الإدارة', endsAt: `<t:${Math.floor(ends / 1000)}:R>`, endsAtFull: `<t:${Math.floor(ends / 1000)}:F>`, winners: v.winners, duration: dur, minutes: v.minutes, 'مدة المسابقة': dur, 'مدة السحب': dur, 'المدة': dur });
      const r = await sendMessage(channelId, {
        ...(custom || { embeds: [{ title: '🎉 سحب جديد', description: `🎁 **${v.prize}**\n⏰ ينتهي: <t:${Math.floor(ends / 1000)}:R>\n🏆 الفائزين: ${v.winners}\n\nاضغط الزر عشان تشارك!`, color: EMBED_COLOR, footer: { text: `ID: ${id}` } }] }),
        components: [{ type: 1, components: [{ type: 2, style: 3, label: 'دخول / انسحاب', emoji: { name: '🎉' }, custom_id: `gw_join:${id}` }] }],
      });
      if (!r.ok) { await q('DELETE FROM giveaways WHERE id=$1', [id]); return fail(r.error); }
      await q('UPDATE giveaways SET message_id=$2, custom_start=$3 WHERE id=$1', [id, r.data.id, !!custom]);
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
    case 'mushaf_repost': {
      await enqueueBotCommand(gid, 'mushaf_repost', { target_bot: 'quran' }, user?.id, user?.name || null);
      return done('طلبت إعادة نشر المصحف من بوت MeGz Islamic 📖');
    }
    case 'verify_gate_setup': {
      // التنفيذ عند البوت (بيعدّل صلاحيات الرومات فعليًا) — هنا بنسجل الأمر بس والنتيجة بتظهر في روم سجل التحقق
      await enqueueBotCommand(gid, 'verify_gate_setup', {}, user?.id, user?.name || null);
      return done('اتسجل طلب تجهيز البوابة ✅ — البوت هينفّذه خلال ثواني. النتيجة (أو سبب أي مشكلة) هتظهر في روم سجل التحقق لو مضبوط.');
    }
    case 'verify_gate_teardown': {
      await enqueueBotCommand(gid, 'verify_gate_teardown', {}, user?.id, user?.name || null);
      return done('اتسجل طلب إلغاء تجهيز البوابة ✅ — البوت هينفّذه خلال ثواني ويرجّع الصلاحيات زي ما كانت.');
    }
    case 'apply_appearance': {
      const body = {};
      if (v.nick) body.nick = v.nick;
      if (v.avatar) body.avatar = v.avatar;
      if (v.banner) body.banner = v.banner;
      if (!Object.keys(body).length) return fail('اكتب اسم أو اختار صورة.');
      const r = await patchMe(gid, body);
      return r.ok ? done('تم تطبيق المظهر ✅') : fail(r.error);
    }
    default: return fail('إجراء غير معروف.');
  }
}
