import { AxTable } from '../../../components/AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import SettingsForm from '@/components/SettingsForm';
import OwnerRecoveryCard from '@/components/OwnerRecoveryCard';
import ChannelsForm from '@/components/ChannelsForm';
import CoverageForm from '@/components/CoverageForm';
import { suggestServices, suggestBinding, BIND_TARGETS } from '@/lib/coverage';
import { scanBindings } from '@/lib/bindings';
import ServicesHub from '@/components/ServicesHub';
import { getPlatform, getSub, isPremium, allowed } from '@/lib/platform';
import { SVC, CATEGORIES } from '@/lib/schema';
import { SERVICES, ALL } from '@/lib/services';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { iconUrl, avatarOf, getChannels, getRoles, getUsers, getGuildInfo } from '@/lib/discord';
import Bars from '@/components/Bars';
import ApiKeysCard from '@/components/ApiKeysCard';
import ReferralCard from '@/components/ReferralCard';
import SubReferralCard from '@/components/SubReferralCard';
import PacksCard from '@/components/PacksCard';
import { cookies } from 'next/headers';
import { bindReferral } from '@/lib/refshare';
import { fmt, ago, uptime } from '@/lib/format';
import { readValues } from '@/lib/config';
import { BOT_COOKIE, normBot, botHome, serviceInScope } from '@/lib/familyScope';
import { computeHealth } from '@/lib/healthscore';

export const dynamic = 'force-dynamic';

const TABS = [['services', '🧩 الخدمات'], ['overview', '📊 نظرة عامة'], ['settings', '⚙️ الإعدادات'], ['channels', '📡 القنوات'], ['coverage', '🔍 فحص الرومات'], ['leaderboard', '🏆 المتصدرين'], ['warnings', '⚠️ التحذيرات']];

function User({ u, id }) {
  return (
    <div className="ucell">
      <img src={avatarOf(u)} alt="" />
      <span>{u?.username || id}</span>
    </div>
  );
}

async function LiveStats({ id, bg }) {
  const [info, today, topCh, week, chans] = await Promise.all([
    getGuildInfo(id),
    q('SELECT messages, joins, leaves FROM daily_stats WHERE guild_id=$1 AND day=CURRENT_DATE', [id]),
    q('SELECT channel_id, SUM(messages)::int AS m FROM channel_stats WHERE guild_id=$1 AND day=CURRENT_DATE GROUP BY channel_id ORDER BY m DESC LIMIT 1', [id]),
    q("SELECT to_char(day,'YYYY-MM-DD') AS d, messages FROM daily_stats WHERE guild_id=$1 AND day >= CURRENT_DATE - 6", [id]),
    getChannels(id),
  ]);
  const online = info.ok ? info.data?.approximate_presence_count : null;
  const t = today.rows[0] || {};
  const top = topCh.rows[0];
  const chName = top ? (chans || []).find((c) => c.id === top.channel_id)?.name || top.channel_id : null;
  const map = Object.fromEntries(week.rows.map((r) => [r.d, Number(r.messages)]));
  const series = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10); return { label: d, value: map[d] || 0 }; });
  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h2>🔴 مباشر الآن</h2>
      <div className="grid g3">
        <AxCard className="card stat"><div className="label">🟢 أونلاين دلوقتي</div><div className="value">{online != null ? fmt(online) : '—'}</div><div className="sub">من {fmt(info.ok ? info.data?.approximate_member_count : bg.member_count)} عضو</div></AxCard>
        <AxCard className="card stat"><div className="label">💬 رسائل النهاردة</div><div className="value">{fmt(t.messages || 0)}</div><div className="sub">دخول {fmt(t.joins || 0)} · خروج {fmt(t.leaves || 0)}</div></AxCard>
        <AxCard className="card stat"><div className="label">🔥 أنشط روم النهاردة</div><div className="value" style={{ fontSize: '1.3rem' }}>{chName ? `#${chName}` : '—'}</div><div className="sub">{top ? `${fmt(top.m)} رسالة` : 'لسه مفيش نشاط'}</div></AxCard>
      </div>
      <h3 style={{ margin: '16px 0 8px' }}>💬 الرسائل آخر 7 أيام</h3>
      <Bars data={series} />
      <div style={{ marginTop: 10 }}><Link href={`/dashboard/${id}/stats`} className="btn sm ghost">كل الإحصائيات ←</Link></div>
    </AxCard>
  );
}

async function HealthCard({ id }) {
  let h = null;
  try { h = await computeHealth(id); } catch { /* الدرجة اختيارية — لو فشلت متوقعش النظرة العامة */ }
  if (!h) return null;
  const pct = (v) => Math.round(v * 100);
  const color = h.score >= 70 ? 'var(--green, #2ecc71)' : h.score >= 40 ? 'var(--gold, #f5b301)' : 'var(--red)';
  const parts = [['💬 النشاط', h.parts.activity], ['📈 النمو', h.parts.growth], ['🎙️ الصوت', h.parts.voice], ['🧭 الاتساع', h.parts.breadth], ['🛡️ الإشراف', h.parts.moderation]];
  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h2>🩺 درجة صحة السيرفر</h2>
      <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ textAlign: 'center', minWidth: 110 }}>
          <div style={{ fontSize: '2.6rem', fontWeight: 800, color }}>{h.score}</div>
          <div className="muted" style={{ fontSize: '.8rem' }}>من 100</div>
          <div style={{ height: 8, borderRadius: 4, background: 'var(--panel2)', overflow: 'hidden', marginTop: 6, width: 110 }}><div style={{ height: '100%', width: `${h.score}%`, background: color }} /></div>
        </div>
        <div style={{ flex: 1, minWidth: 220 }}>
          {parts.map(([l, v]) => (
            <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span style={{ width: 92, fontSize: '.85rem' }}>{l}</span>
              <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'var(--panel2)', overflow: 'hidden' }}><div style={{ height: '100%', width: `${pct(v)}%`, background: v >= 0.5 ? 'var(--green, #2ecc71)' : 'var(--red)' }} /></div>
              <span className="muted" style={{ fontSize: '.8rem', width: 36 }}>{pct(v)}%</span>
            </div>
          ))}
        </div>
      </div>
      {h.days < 7 && <p className="muted" style={{ marginTop: 8 }}>📥 البيانات لسه بتتجمع — الدرجة هتدق أكتر مع الوقت.</p>}
      {h.tips.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <b style={{ fontSize: '.9rem' }}>💡 نصايح للتحسين</b>
          <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>{h.tips.map((t, i) => <li key={i} style={{ marginBottom: 4 }}>{t}</li>)}</ul>
        </div>
      )}
    </AxCard>
  );
}

// بطاقة «اكتمال الإعداد»: نسبة الخدمات اللي اتحفظ لها إعدادات فعلية من كل الخدمات
// المتاحة للسيرفر (مشتقة من lib/schema.js + صفوف service_config) وأهم الخطوات الناقصة.
async function SetupCompletion({ id }) {
  let rows = [];
  try { ({ rows } = await q('SELECT service FROM service_config WHERE guild_id=$1', [id])); } catch { return null; }
  const configured = new Set(rows.map((r) => r.service));
  const eligible = Object.entries(SVC).filter(([, v]) => !v.soon && (!v.only || v.only.includes(id)));
  const done = eligible.filter(([k]) => configured.has(k));
  const missing = eligible.filter(([k]) => !configured.has(k));
  const pct = eligible.length ? Math.round((done.length / eligible.length) * 100) : 100;
  const color = pct >= 70 ? 'var(--green, #2ecc71)' : pct >= 40 ? 'var(--gold, #f5b301)' : 'var(--red)';
  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h2>🧭 اكتمال الإعداد <span className="sub" style={{ fontSize: '.8rem', fontWeight: 400 }}>{done.length} من {eligible.length} خدمة اتظبطت</span></h2>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ textAlign: 'center', minWidth: 90 }}>
          <div style={{ fontSize: '2.2rem', fontWeight: 800, color }}>{pct}%</div>
          <div className="muted" style={{ fontSize: '.8rem' }}>مكتمل</div>
        </div>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ height: 8, borderRadius: 4, background: 'var(--panel2)', overflow: 'hidden' }}><div style={{ height: '100%', width: `${pct}%`, background: color }} /></div>
          {missing.length === 0 ? (
            <p className="muted" style={{ marginTop: 10 }}>🎉 كل الخدمات المتاحة اتظبطت — السيرفر جاهز بالكامل.</p>
          ) : (
            <>
              <p style={{ margin: '10px 0 6px', fontSize: '.9rem' }}><b>أهم الخطوات الناقصة:</b></p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {missing.slice(0, 5).map(([k, v]) => (
                  <div key={k} className="check"><span>⬜ {v.icon} {v.title}<span className="sub" style={{ marginInlineStart: 8 }}>{v.desc}</span></span><Link href={`/dashboard/${id}/s/${k}`} className="st btn sm">إعداد</Link></div>
                ))}
              </div>
              {missing.length > 5 && <p className="muted" style={{ marginTop: 8 }}>…وكمان {missing.length - 5} خدمة لسه من غير إعدادات محفوظة — هتلاقيها في تبويب «الخدمات».</p>}
            </>
          )}
        </div>
      </div>
    </AxCard>
  );
}

async function Overview({ id, bg }) {
  const [users, warns, coins, gws, st, set] = await Promise.all([
    q('SELECT COUNT(*)::int AS c FROM users WHERE guild_id=$1', [id]),
    q('SELECT COUNT(*)::int AS c FROM warnings WHERE guild_id=$1', [id]),
    q('SELECT COALESCE(SUM(balance),0)::text AS s FROM users WHERE guild_id=$1', [id]),
    q('SELECT COUNT(*)::int AS c FROM giveaways WHERE guild_id=$1 AND ended=FALSE', [id]),
    q('SELECT * FROM bot_status WHERE id=1'),
    q('SELECT * FROM guild_settings WHERE guild_id=$1', [id]),
  ]);
  const b = st.rows[0];
  const online = !!b && Date.now() - new Date(b.last_heartbeat).getTime() < 150000;
  const s = set.rows[0] || {};
  const [cfgRows, stRows] = await Promise.all([
    q('SELECT service, config FROM service_config WHERE guild_id=$1', [id]),
    q('SELECT service FROM service_state WHERE guild_id=$1 AND enabled=FALSE', [id]),
  ]);
  // الخدمة تتعتبر «معدّة» لو إعداداتها اتحفظت ومش متقفلة من مفتاح التفعيل. اللي عندها حقل enabled صريح (زي التحقق) لازم يكون مفعّل
  const savedCfg = new Map(cfgRows.rows.map((r) => [r.service, r.config || {}]));
  const stOff = new Set(stRows.rows.map((r) => r.service));
  const on = (k) => (savedCfg.get(k)?.enabled === true || (savedCfg.has(k) && !('enabled' in (savedCfg.get(k) || {})))) && !stOff.has(k);
  const S = `/dashboard/${id}`;
  const checks = [
    ['الترحيب', s.welcome_channel, `${S}?tab=settings`, 'حدد روم الترحيب'],
    ['روم اللوجات', s.log_channel, `${S}?tab=settings`, 'سجّل أحداث السيرفر'],
    ['الرتبة التلقائية', s.autorole, `${S}?tab=settings`, 'رتبة للأعضاء الجداد'],
    ['نظام التذاكر', s.ticket_category && s.ticket_role, `${S}?tab=settings`, 'كاتيجوري ورتبة الدعم'],
    ['الحماية التلقائية', s.automod_links || s.automod_spam || s.automod_words, `${S}?tab=settings`, 'روابط وسبام وكلمات'],
    ['المستويات', on('levels'), `${S}/s/levels`, 'نقاط خبرة ومستويات'],
    ['حماية السيرفر', on('protection'), `${S}/s/protection`, 'ضد التخريب والبوتات'],
    ['التحقق من الأعضاء', on('verify'), `${S}/s/verify`, 'زرار تحقق للجداد'],
    ['سجلات الأحداث', on('logs'), `${S}/s/logs`, 'تفاصيل التعديل والحذف'],
  ];
  const doneN = checks.filter((c) => c[1]).length;
  const stats = [
    ['👥 الأعضاء', fmt(bg.member_count)], ['💬 أعضاء متفاعلين', fmt(users.rows[0].c)],
    ['⚠️ التحذيرات', fmt(warns.rows[0].c)], ['💰 العملات المتداولة', fmt(coins.rows[0].s)],
  ];
  return (
    <>
      <SetupCompletion id={id} />
      <ReferralCard guildId={id} />
      <SubReferralCard guildId={id} />
      <PacksCard guildId={id} />
      <ApiKeysCard guildId={id} />
      <HealthCard id={id} />
      <LiveStats id={id} bg={bg} />
      <div className="grid g3">
        {stats.map(([l, v]) => <AxCard key={l} className="card stat"><div className="label">{l}</div><div className="value">{v}</div></AxCard>)}
        <AxCard className="card stat"><div className="label">🎁 سحوبات شغالة</div><div className="value">{fmt(gws.rows[0].c)}</div></AxCard>
        <AxCard className="card stat">
          <div className="label">🤖 حالة البوت</div>
          <div className="value" style={{ fontSize: '1.3rem' }}><span className={`badge ${online ? 'green' : 'red'}`}>{online ? 'متصل' : 'غير متصل'}</span></div>
          <div className="sub">{online ? `${b.ping}ms · شغال من ${uptime(b.started_at)}` : b ? `آخر ظهور ${ago(b.last_heartbeat)}` : 'لسه مبعتش إشارة'}</div>
        </AxCard>
      </div>
      <AxCard className="card" style={{ marginTop: 16 }}>
        <h2>✅ حالة الإعداد <span className="sub" style={{ fontSize: '.8rem', fontWeight: 400 }}>{doneN} من {checks.length}</span></h2>
        <div style={{ height: 6, borderRadius: 3, background: 'var(--panel2)', overflow: 'hidden', margin: '4px 0 8px' }}><div style={{ height: '100%', width: `${Math.round((doneN / checks.length) * 100)}%`, background: 'linear-gradient(90deg,var(--accent),var(--accent2))' }} /></div>
        {checks.map(([l, v, href, hint]) => (
          <div key={l} className="check"><span>{v ? '✅' : '⬜'} {l}{!v && hint ? <span className="sub" style={{ marginInlineStart: 8 }}>{hint}</span> : null}</span>{v ? <span className="st badge green">مفعّل</span> : <Link href={href} className="st btn sm">إعداد</Link>}</div>
        ))}
        <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}><Link href={`/dashboard/${id}/setup`} className="btn sm primary">🚀 الإعداد السريع</Link><Link href={`/dashboard/${id}?tab=settings`} className="btn sm">فتح الإعدادات</Link></div>
      </AxCard>
    </>
  );
}

async function Settings({ id }) {
  const [{ rows }, channels, roles] = await Promise.all([
    q('SELECT * FROM guild_settings WHERE guild_id=$1', [id]), getChannels(id), getRoles(id),
  ]);
  const s = rows[0] || {};
  const mapC = (c) => ({ id: c.id, name: `# ${c.name}` });
  const textChannels = (channels || []).filter((c) => c.type === 0 || c.type === 5).sort((a, b) => a.position - b.position).map(mapC);
  const categories = (channels || []).filter((c) => c.type === 4).sort((a, b) => a.position - b.position).map((c) => ({ id: c.id, name: c.name }));
  const roleList = (roles || []).filter((r) => r.id !== id && !r.managed).sort((a, b) => b.position - a.position).map((r) => ({ id: r.id, name: `@${r.name}` }));
  const initial = {
    welcome_channel: s.welcome_channel || null, welcome_message: s.welcome_message || '', leave_channel: s.leave_channel || null,
    log_channel: s.log_channel || null, autorole: s.autorole || null, ticket_category: s.ticket_category || null,
    ticket_role: s.ticket_role || null, automod_links: !!s.automod_links, automod_spam: !!s.automod_spam, automod_words: s.automod_words || '',
  };
  return (
    <>
      {!channels && <AxCard className="card" style={{ marginBottom: 16, borderColor: 'var(--red)' }}>مقدرتش أجيب الرومات والرتب — اتأكد من DISCORD_BOT_TOKEN في إعدادات الداشبورد.</AxCard>}
      <OwnerRecoveryCard guildId={id} />
      <SettingsForm guildId={id} initial={initial} textChannels={textChannels} categories={categories} roles={roleList} />
    </>
  );
}

async function Channels({ id }) {
  const [{ rows }, { rows: [st] }, chans] = await Promise.all([
    q('SELECT channel_id, services FROM channel_rules WHERE guild_id=$1', [id]),
    q('SELECT channels_default_off FROM guild_settings WHERE guild_id=$1', [id]),
    getChannels(id),
  ]);
  if (!chans) return <AxCard className="card" style={{ borderColor: 'var(--red)' }}>مقدرتش أجيب الرومات — اتأكد من DISCORD_BOT_TOKEN في إعدادات الداشبورد.</AxCard>;
  const defaultOff = !!st?.channels_default_off;
  const saved = Object.fromEntries(rows.map((r) => [r.channel_id, r.services || []]));
  const cats = Object.fromEntries(chans.filter((c) => c.type === 4).map((c) => [c.id, c]));
  const text = chans.filter((c) => c.type === 0 || c.type === 5)
    .map((c) => ({ id: c.id, name: c.name, category: cats[c.parent_id]?.name || '', cp: cats[c.parent_id]?.position ?? -1, pos: c.position }))
    .sort((a, b) => a.cp - b.cp || a.pos - b.pos);
  const initial = Object.fromEntries(text.map((c) => [c.id, saved[c.id] ?? (defaultOff ? [] : ALL)]));
  return <ChannelsForm guildId={id} services={SERVICES} channels={text} initial={initial} defaultOff={defaultOff} />;
}

async function Coverage({ id }) {
  const [{ rows }, { rows: [st] }, chans, bindingScan] = await Promise.all([
    q('SELECT channel_id, services FROM channel_rules WHERE guild_id=$1', [id]),
    q('SELECT channels_default_off FROM guild_settings WHERE guild_id=$1', [id]),
    getChannels(id),
    scanBindings(id).catch(() => ({ byChannel: {}, valuesByService: {} })),
  ]);
  if (!chans) return <AxCard className="card" style={{ borderColor: 'var(--red)' }}>مقدرتش أجيب الرومات — اتأكد من DISCORD_BOT_TOKEN في إعدادات الداشبورد.</AxCard>;
  const defaultOff = !!st?.channels_default_off;
  const saved = Object.fromEntries(rows.map((r) => [r.channel_id, r.services || []]));
  const cats = Object.fromEntries(chans.filter((c) => c.type === 4).map((c) => [c.id, c]));
  const scan = chans.filter((c) => c.type === 0 || c.type === 5 || c.type === 2 || c.type === 4)
    .map((c) => {
      const isCategory = c.type === 4;
      // الكاتيجوريات ملهاش «خدمات بوابة» (البوابة بتتطبق على الرومات اللي الأوامر بتتكتب فيها)
      const eff = isCategory ? [] : (saved[c.id] ?? (defaultOff ? [] : ALL));
      const bindings = bindingScan.byChannel[c.id] || [];
      const targetId = bindings.length ? null : suggestBinding(c.name, c.type);
      const t = targetId ? BIND_TARGETS[targetId] : null;
      return {
        id: c.id, name: c.name, type: c.type, isCategory,
        category: isCategory ? '' : (cats[c.parent_id]?.name || ''),
        cp: isCategory ? c.position : (cats[c.parent_id]?.position ?? -1),
        pos: isCategory ? -1 : c.position,
        explicit: saved[c.id] !== undefined, services: eff,
        suggestion: (!isCategory && !eff.length) ? suggestServices(c.name) : null,
        bindings,
        bindingSuggestion: t ? { target: targetId, service: t.service, field: t.field || null, mode: t.mode, label: t.label, serviceLabel: t.serviceLabel, fieldLabel: t.fieldLabel || '' } : null,
      };
    })
    .sort((a, b) => a.cp - b.cp || a.pos - b.pos);
  // قيم كل الخدمات اللي ليها هدف ربط فعلي (mode=bind) في كتالوج BIND_TARGETS —
  // مش بس اللي ليها اقتراح حسب الاسم — عشان صاحب السيرفر يقدر يربط أي روم بأي
  // خدمة مستقلة من صف الروم نفسه (الربط بيتم من نفس مسار حفظ إعدادات الخدمة:
  // قيم كاملة + تعديل حقل واحد).
  const bindValues = {};
  for (const t of Object.values(BIND_TARGETS)) {
    if (t.mode === 'bind' && bindingScan.valuesByService[t.service] && !(t.service in bindValues)) {
      bindValues[t.service] = bindingScan.valuesByService[t.service];
    }
  }
  return <CoverageForm guildId={id} services={SERVICES} channels={scan} bindValues={bindValues} bindTargets={BIND_TARGETS} />;
}

async function Leaderboard({ id }) {
  const pub = await readValues(id, 'levels').then((v) => !!v.public_page).catch(() => false);
  const [lv, co] = await Promise.all([
    q('SELECT user_id, level, xp FROM users WHERE guild_id=$1 ORDER BY level DESC, xp DESC LIMIT 20', [id]),
    q('SELECT user_id, balance::text AS balance FROM users WHERE guild_id=$1 ORDER BY balance DESC LIMIT 10', [id]),
  ]);
  const names = await getUsers([...lv.rows, ...co.rows].map((r) => r.user_id));
  const medal = (n) => ['🥇', '🥈', '🥉'][n] || n + 1;
  return (
    <>
    <AxCard className="card" style={{ marginBottom: 14 }}>
      <b>🔗 الصفحة العامة للمتصدرين</b>
      <div className="muted" style={{ marginTop: 4 }}>{pub ? <>مفعّلة. اللينك: <a href={`/lb/${id}`} target="_blank" rel="noreferrer"><code>{`/lb/${id}`}</code></a> (ضيف دومين الموقع قبله وشاركه).</> : <>مقفولة. فعّلها من <a href={`/dashboard/${id}/s/levels`}>إعدادات المستويات</a> (خيار «صفحة المتصدرين العامة»).</>}</div>
    </AxCard>
    <div className="grid g2">
      <AxCard className="card">
        <h2>⭐ أعلى المستويات</h2>
        {!lv.rows.length ? <div className="empty">لسه مفيش نشاط.</div> : (
          <div className="table-wrap"><AxTable><tbody>
            {lv.rows.map((r, n) => (
              <tr key={r.user_id}><td className="rank">{medal(n)}</td><td><User u={names[r.user_id]} id={r.user_id} /></td><td>لفل <b>{r.level}</b></td><td className="muted">{fmt(r.xp)} XP</td></tr>
            ))}
          </tbody></AxTable></div>
        )}
      </AxCard>
      <AxCard className="card">
        <h2>💰 أغنى الأعضاء</h2>
        {!co.rows.length ? <div className="empty">لسه مفيش بيانات.</div> : (
          <div className="table-wrap"><AxTable><tbody>
            {co.rows.map((r, n) => (
              <tr key={r.user_id}><td className="rank">{medal(n)}</td><td><User u={names[r.user_id]} id={r.user_id} /></td><td><b>{fmt(r.balance)}</b></td></tr>
            ))}
          </tbody></AxTable></div>
        )}
      </AxCard>
    </div>
    </>
  );
}

async function Warnings({ id }) {
  const { rows } = await q('SELECT * FROM warnings WHERE guild_id=$1 ORDER BY id DESC LIMIT 50', [id]);
  const names = await getUsers(rows.flatMap((r) => [r.user_id, r.mod_id]));
  return (
    <AxCard className="card">
      <h2>⚠️ آخر التحذيرات</h2>
      {!rows.length ? <div className="empty">مفيش تحذيرات 🎉</div> : (
        <div className="table-wrap"><AxTable>
          <thead><tr><th>#</th><th>العضو</th><th>السبب</th><th>المشرف</th><th>الوقت</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="muted">{r.id}</td>
                <td><User u={names[r.user_id]} id={r.user_id} /></td>
                <td>{r.reason}</td>
                <td><User u={names[r.mod_id]} id={r.mod_id} /></td>
                <td className="muted">{ago(r.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </AxTable></div>
      )}
    </AxCard>
  );
}

export default async function GuildPage({ params, searchParams }) {
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  params = await params; // Next 15: params is a Promise
  searchParams = await searchParams; // Next 15: searchParams is a Promise
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  const g = s.guilds.find((x) => x.id === params.id);
  if (!g) redirect('/dashboard');
  // لوحة كل بوت لوحده: الصفحة دي (الخدمات/النظرة/الإعدادات) بتاعة الأساسي بس —
  // أي بوت عيلة مختار بيروح لصفحته هو، ومفيش بيانات أساسي تتسرب تحت اسمه.
  const botId = normBot(searchParams.bot || (await cookies()).get(BOT_COOKIE)?.value);
  if (botId !== 'main' && !g.staff) redirect(`${botHome(`/dashboard/${params.id}`, botId)}?bot=${botId}`);
  if (g.staff) redirect(`/dashboard/${params.id}/${g.sections?.[0] === 'music' ? 'music' : g.sections?.[0] || 'stats'}`);
  await ensure();
  const { rows: [bg] } = await q('SELECT * FROM bot_guilds WHERE guild_id=$1', [g.id]);
  // ربط إحالة الاشتراكات: لو الزائر جاي من رابط /r/<code> (كوكي megz_ref) والسيرفر جديد
  // وعمّره ما اشترك، بنسجل الإحالة هنا بهدوء (أي فشل مش بيأثر على فتح اللوحة).
  if (bg) {
    try {
      const ref = (await cookies()).get('megz_ref')?.value;
      if (ref) await bindReferral(g.id, ref);
    } catch { /* الإحالة إضافية */ }
  }
  const tab = TABS.some(([k]) => k === searchParams.tab) ? searchParams.tab : 'services';
  const icon = iconUrl(g.id, g.icon, 128);
  const [plat, sub] = tab === 'services' ? await Promise.all([getPlatform(), getSub(g.id)]) : [null, null];

  return (
    <>
      <div>
        <div className="guild-head">
          {icon ? <img src={icon} alt="" /> : <div className="ph">{g.name[0]}</div>}
          <div><h1>{g.name}</h1><span className="muted">{bg ? `${fmt(bg.member_count)} عضو` : 'البوت مش موجود في السيرفر'}</span></div>
          <Link href="/dashboard" className="btn ghost sm">→ كل السيرفرات</Link>
        </div>
        {!bg ? (
          <AxCard className="card empty">
            <p style={{ marginBottom: 14 }}>M̷e̷G̷z̷ مش موجود في السيرفر ده لسه.</p>
            <a className="btn primary" href={`/invite?guild_id=${g.id}`}>إضافة العيلة</a>
          </AxCard>
        ) : (
          <>
            {tab === 'services' && <><p className="muted" style={{ margin: '0 0 14px' }}>الخدمات المجانية هنا، وخدمات الاشتراك 👑 تحكمها من زرار «خدمات الاشتراك» في السايد بار.</p><ServicesHub guildId={g.id} categories={CATEGORIES} services={Object.entries(SVC).filter(([key, v]) => serviceInScope('main', key) && !(!!plat && isPremium(plat, key)) && (!v.only || v.only.includes(g.id))).map(([key, v]) => ({ key, cat: v.cat, icon: v.icon, title: v.title, desc: v.desc, soon: !!v.soon, premium: false, locked: false }))} /></>}
            {tab === 'overview' && <Overview id={g.id} bg={bg} />}
            {tab === 'settings' && <Settings id={g.id} />}
            {tab === 'channels' && <Channels id={g.id} />}
            {tab === 'coverage' && <Coverage id={g.id} />}
            {tab === 'leaderboard' && <Leaderboard id={g.id} />}
            {tab === 'warnings' && <Warnings id={g.id} />}
          </>
        )}
      </div>
    </>
  );
}
