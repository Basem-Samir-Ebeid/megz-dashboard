'use client';
import { AxCheckbox, AxNumberInput, AxSelect, AxTable, AxTextArea, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ask } from './Dialog';
import { bizStats } from '@/lib/bizstats';
import CoinsAdmin from './CoinsAdmin';
import OwnerEntrance from './OwnerEntrance';
import AdminChat from './AdminChat';
import { CATEGORIES } from '@/lib/schema';

const TABS = [['overview', 'نظرة عامة'], ['chat', '💬 رسائل الإدارة'], ['botops', '🖥️ تشغيل البوت'], ['entrance', '🎙️ دخلة المالك'], ['coins', 'العملات'], ['pays', 'طلبات الدفع'], ['revenue', 'الإيرادات'], ['cmdstats', '📊 إحصائيات الأوامر'], ['growth', '🎯 النمو والمتابعة'], ['plans', 'الخطط'], ['services', 'الخدمات'], ['subs', 'الاشتراكات'], ['users', 'المستخدمين'], ['codes', 'الأكواد'], ['coupons', 'الخصومات'], ['guilds', 'السيرفرات'], ['announce', 'الإعلانات'], ['backups', 'النسخ الاحتياطي'], ['settings', 'الإعدادات'], ['audit', 'سجل العمليات']];

// تنزيل CSV من بيانات موجودة أصلًا في الصفحة (من غير أي طلب للسيرفر) — BOM عشان الإكسل يقرأ العربي صح
function downloadCsv(name, headers, rows) {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = '\ufeff' + [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n'); // أول حرف هو BOM (U+FEFF)
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export default function AdminPanel({ role = 'owner', plans, services, platform, subs, codes, guilds, coupons = [], pays = [], grants = [], monthly = [], roleGrants = [], supportRoles = [], botGuilds = [], auditLog = [], announcements = [], radar = null, growth = [], churn = [], botStatus = null, backups = [], loginLog = [], recentErrors = [], dbHealth = null, adminRoles = [], chatUnread = 0, cmdStats = null, extra = null }) {
  const router = useRouter();
  const [tab, setTab] = useState('overview');
  const [msg, setMsg] = useState(null);
  const [newCodes, setNewCodes] = useState([]);
  const [chatBadge, setChatBadge] = useState(chatUnread);
  const [profileId, setProfileId] = useState(null);
  const [light, setLight] = useState(false);
  // وضع فاتح/داكن للوحة بس: بيتبدل كلاس على .adm-shell وبيتحفظ في المتصفح
  useEffect(() => {
    const saved = (() => { try { return localStorage.getItem('megz-admin-theme'); } catch { return null; } })();
    if (saved === 'light') setLight(true);
  }, []);
  useEffect(() => {
    document.querySelector('.adm-shell')?.classList.toggle('adm-light', light);
    try { localStorage.setItem('megz-admin-theme', light ? 'light' : 'dark'); } catch { /* تجاهل */ }
  }, [light]);
  const pendingCount = pays.filter((x) => x.status === 'pending').length;
  const activeSubs = subs.filter((x) => !x.suspended_at);
  // تبويبات حسب الدور: المشرف/المشاهد بيشوفوا اللي يخص شغلهم بس (الفحص الحقيقي على السيرفر)
  const visibleTabs = role === 'owner' ? TABS : TABS.filter(([k]) => ['overview', 'chat', 'botops', 'pays', 'cmdstats', 'subs', 'guilds', ...(role === 'moderator' ? ['growth'] : [])].includes(k));

  // رسالة «تم» بتختفي لوحدها بعد ثواني (الأخطاء بتقعد أطول شوية)
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.ok ? 4000 : 7000);
    return () => clearTimeout(t);
  }, [msg]);

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    router.refresh();
  }

  async function call(op, data = {}) {
    setMsg(null);
    const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...data }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? { ok: true, t: 'تم ✅' } : { ok: false, t: j.error || 'حصل خطأ' });
    if (r.ok) router.refresh();
    return r.ok ? j : null;
  }

  return (
    <>
      <header className="adm-head">
        <div>
          <h1 className="adm-title"><span className="adm-crown" aria-hidden="true">👑</span> لوحة تحكم المالك{role !== 'owner' && <span className="badge" style={{ marginInlineStart: 8 }}>{role === 'moderator' ? 'مشرف' : 'مشاهد'}</span>}</h1>
          <p className="adm-sub">الخطط والاشتراكات والمدفوعات وكل إعدادات المنصة — من مكان واحد.</p>
        </div>
        <div className="adm-head-actions">
          <AdminSearch go={setTab} onUser={role !== 'viewer' ? setProfileId : null} />
          <button type="button" className="btn sm ghost" onClick={() => setLight((v) => !v)} title="تبديل الوضع الفاتح/الداكن">{light ? '🌙 داكن' : '☀️ فاتح'}</button>
          <a className="btn sm ghost" href="/">🌐 الموقع</a>
          <button type="button" className="btn sm ghost" onClick={logout}>🚪 خروج</button>
        </div>
      </header>
      <div className="adm-layout">
        <aside className="adm-side">
          <nav className="adm-nav" aria-label="أقسام لوحة التحكم">
            {visibleTabs.map(([k, l]) => (
              <button key={k} type="button" className={`adm-nav-item ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>
                <span>{l}</span>
                {k === 'pays' && pendingCount > 0 && <span className="adm-badge">{pendingCount}</span>}
                {k === 'chat' && chatBadge > 0 && <span className="adm-badge">{chatBadge}</span>}
              </button>
            ))}
            {role === 'owner' && (
              <>
                <a href="/admin/business" className="adm-nav-item"><span>📊 الأعمال — الاشتراكات والإيرادات</span></a>
                <a href="/admin/testimonials" className="adm-nav-item"><span>⭐ مراجعة آراء المستخدمين</span></a>
                <a href="/admin/templates" className="adm-nav-item"><span>🧩 قوالب السيرفرات — إضافة بالكود</span></a>
                <a href="/admin/updates" className="adm-nav-item"><span>🚀 تحديثات البوت — إشعارات الخدمات</span></a>
              </>
            )}
          </nav>
        </aside>
        <div className="adm-main">
          {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginBottom: 12 }}>{msg.t}</div>}
          {tab === 'overview' && <Overview pays={pays} monthly={monthly} subs={activeSubs} botGuilds={botGuilds} go={setTab} radar={radar} growth={growth} botStatus={botStatus} call={call} recentErrors={recentErrors} suspendedCount={subs.length - activeSubs.length} chatUnread={chatBadge} extra={extra} />}
          {tab === 'chat' && <AdminChat role={role} onUnread={setChatBadge} />}
          {tab === 'botops' && <BotOps status={botStatus} call={call} dbHealth={dbHealth} recentErrors={recentErrors} role={role} />}
          {tab === 'entrance' && <OwnerEntrance />}
          {tab === 'coins' && <CoinsAdmin call={call} />}
          {tab === 'pays' && <Pays pays={pays} call={call} />}
          {tab === 'revenue' && <Revenue pays={pays} monthly={monthly} subs={subs} />}
          {tab === 'cmdstats' && <CmdStats stats={cmdStats} />}
          {tab === 'users' && <UserGrants grants={grants} services={services} call={call} onProfile={setProfileId} />}
          {tab === 'plans' && <Plans plans={plans} services={services} call={call} supportRoles={supportRoles} platform={platform} goServices={() => setTab('services')} />}
          {tab === 'services' && <Services services={services} platform={platform} call={call} />}
          {tab === 'subs' && <Subs subs={subs} plans={plans} guilds={guilds} call={call} role={role} />}
          {tab === 'growth' && <Growth extra={extra} monthly={monthly} call={call} role={role} />}
          {tab === 'codes' && <Codes codes={codes} plans={plans} call={call} newCodes={newCodes} setNewCodes={setNewCodes} />}
          {tab === 'coupons' && <Coupons coupons={coupons} plans={plans} call={call} />}
          {tab === 'guilds' && <BotGuilds list={botGuilds} call={call} churn={churn} />}
          {tab === 'announce' && <Announcements list={announcements} call={call} platform={platform} botGuilds={botGuilds} />}
          {tab === 'backups' && <Backups list={backups} call={call} />}
          {tab === 'settings' && <Settings platform={platform} call={call} roleGrants={roleGrants} loginLog={loginLog} adminRoles={adminRoles} />}
          {tab === 'audit' && <AuditLog entries={auditLog} />}
        </div>
      </div>
      {profileId && <UserProfileModal userId={profileId} onClose={() => setProfileId(null)} />}
    </>
  );
}

const ICO = {
  clock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>,
  calendar: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="5" width="17" height="16" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>,
  card: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M3 10h18" /></svg>,
  users: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.4" /><path d="M3.6 19.2c.6-3.1 2.7-4.7 5.4-4.7s4.8 1.6 5.4 4.7M15.5 5.1a3.4 3.4 0 0 1 0 6M17.6 14.8c1.6.7 2.6 2 2.9 4.4" /></svg>,
  alert: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4 2.8 20h18.4L12 4z" /><path d="M12 10v4.2M12 17.3v.2" /></svg>,
  globe: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="8.8" /><path d="M3.2 12h17.6M12 3.2c2.5 2.6 3.8 5.6 3.8 8.8s-1.3 6.2-3.8 8.8c-2.5-2.6-3.8-5.6-3.8-8.8s1.3-6.2 3.8-8.8z" /></svg>,
};


// تنبيهات موحدة: دفعات معلقة + اشتراكات قربت تنتهي + موقوفة مؤقتًا + آخر أخطاء (بوت/داشبورد)
function AlertsCard({ pending, soon, recentErrors = [], suspendedCount = 0, chatUnread = 0, go, extra = null }) {
  const dayAgo = Date.now() - 864e5;
  const fresh = recentErrors.filter((e) => new Date(e.created_at).getTime() > dayAgo);
  const items = [];
  if (chatUnread) items.push({ icon: '💬', text: `${chatUnread} رسالة إدارة غير مقروءة`, tab: 'chat', cls: '' });
  if (pending.length) items.push({ icon: '💳', text: `${pending.length} طلب دفع مستني مراجعة`, tab: 'pays', cls: '' });
  const suspicious = pending.filter((x) => x.flags?.length).length;
  if (suspicious) items.push({ icon: '🚩', text: `${suspicious} طلب دفع مشبوه/مكرر محتاج تدقيق`, tab: 'pays', cls: 'red' });
  const overdueTasks = (extra?.tasks || []).filter((t) => !t.done && t.due_at && new Date(t.due_at).getTime() < Date.now()).length;
  if (overdueTasks) items.push({ icon: '📌', text: `${overdueTasks} مهمة داخلية عدّى معادها`, tab: 'growth', cls: 'red' });
  const urgent = soon.filter((s) => s.days <= 3);
  if (urgent.length) items.push({ icon: '⏰', text: `${urgent.length} اشتراك هينتهي خلال 3 أيام`, tab: 'subs', cls: 'red' });
  else if (soon.length) items.push({ icon: '⏰', text: `${soon.length} اشتراك هينتهي خلال 14 يوم`, tab: 'subs', cls: '' });
  if (suspendedCount) items.push({ icon: '⏸️', text: `${suspendedCount} اشتراك موقوف مؤقتًا`, tab: 'subs', cls: '' });
  if (fresh.length) items.push({ icon: '🚨', text: `${fresh.length} خطأ في آخر 24 ساعة (آخرها: ${fresh[0].source === 'bot' ? 'البوت' : 'الداشبورد'} — ${fresh[0].where_at || ''})`, tab: 'botops', cls: 'red' });
  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h2>🔔 التنبيهات</h2>
      {!items.length ? <div className="empty">مفيش تنبيهات — كل حاجة تمام ✅</div> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          {items.map((a, i) => (
            <button key={i} type="button" className="adm-search-item" style={{ border: '1px solid var(--border, rgba(127,127,127,.25))', borderRadius: 10 }} onClick={() => go(a.tab)}>
              <span>{a.icon} {a.text}</span><span className={`badge ${a.cls}`}>افتح</span>
            </button>
          ))}
        </div>
      )}
    </AxCard>
  );
}

// نظرة عامة: أرقام سريعة من نفس البيانات اللي الصفحة بتجيبها للوحة (من غير أي استعلامات جديدة).
function Overview({ pays, monthly, subs, botGuilds, go, radar = null, growth = [], botStatus = null, call, recentErrors = [], suspendedCount = 0, chatUnread = 0, extra = null }) {
  const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');
  const pending = pays.filter((x) => x.status === 'pending');
  const approved = pays.filter((x) => x.status === 'approved');
  const total = monthly.reduce((a, m) => a + m.total, 0);
  const cur = monthly[0];
  const soon = bizStats(pays, subs).soon;
  const members = botGuilds.reduce((a, g) => a + (g.members || 0), 0);
  const recent = pays.slice(0, 6);
  const label = { pending: ['بانتظار المراجعة', ''], approved: ['اتفعّل', 'green'], rejected: ['مرفوض', 'red'] };
  return (
    <>
      <AlertsCard pending={pending} soon={soon} recentErrors={recentErrors} suspendedCount={suspendedCount} chatUnread={chatUnread} go={go} extra={extra} />
      <div className="adm-stats">
        <button type="button" className="card stat adm-stat adm-stat-link" onClick={() => go('pays')}>
          <span className="adm-ico">{ICO.clock}</span>
          <span><span className="label" style={{ display: 'block' }}>طلبات دفع معلّقة</span><span className="value" style={{ display: 'block' }}>{fmt(pending.length)}</span><span className="sub" style={{ display: 'block' }}>{pending.length ? 'دوس للمراجعة والموافقة' : 'مفيش طلبات مستنية'}</span></span>
        </button>
        <AxCard className="card stat adm-stat">
          <span className="adm-ico">{ICO.calendar}</span>
          <span><span className="label" style={{ display: 'block' }}>إيراد الشهر الحالي</span><span className="value" style={{ display: 'block' }}>{fmt(cur?.total)} ج</span><span className="sub" style={{ display: 'block' }}>{cur ? `${cur.month} · ${cur.n} عملية` : 'مفيش عمليات لسه'}</span></span>
        </AxCard>
        <AxCard className="card stat adm-stat">
          <span className="adm-ico">{ICO.card}</span>
          <span><span className="label" style={{ display: 'block' }}>إجمالي الإيرادات (12 شهر)</span><span className="value" style={{ display: 'block' }}>{fmt(total)} ج</span><span className="sub" style={{ display: 'block' }}>{approved.length} عملية مقبولة</span></span>
        </AxCard>
        <AxCard className="card stat adm-stat">
          <span className="adm-ico">{ICO.users}</span>
          <span><span className="label" style={{ display: 'block' }}>اشتراكات شغالة</span><span className="value" style={{ display: 'block' }}>{fmt(subs.length)}</span><span className="sub" style={{ display: 'block' }}>سيرفر مشترك دلوقتي</span></span>
        </AxCard>
        <AxCard className="card stat adm-stat">
          <span className="adm-ico">{ICO.alert}</span>
          <span><span className="label" style={{ display: 'block' }}>بتنتهي خلال 14 يوم</span><span className="value" style={{ display: 'block' }}>{fmt(soon.length)}</span><span className="sub" style={{ display: 'block' }}>{soon.length ? 'اشتراكات محتاجة متابعة' : 'مفيش اشتراكات قربت تخلص'}</span></span>
        </AxCard>
        <AxCard className="card stat adm-stat">
          <span className="adm-ico">{ICO.globe}</span>
          <span><span className="label" style={{ display: 'block' }}>السيرفرات</span><span className="value" style={{ display: 'block' }}>{fmt(botGuilds.length)}</span><span className="sub" style={{ display: 'block' }}>إجمالي الأعضاء {members.toLocaleString('ar-EG')}</span></span>
        </AxCard>
      </div>
      <div className="adm-ov-grid">
        <AxCard className="card">
          <h2>أحدث طلبات الدفع</h2>
          {!recent.length ? <div className="empty">مفيش طلبات لسه.</div> : (
            <div className="table-wrap"><AxTable>
              <thead><tr><th>السيرفر</th><th>الخطة</th><th>المبلغ</th><th>الحالة</th></tr></thead>
              <tbody>{recent.map((r) => (
                <tr key={r.id}><td>{r.guild_name || r.guild_id}</td><td>{r.plan_name}</td><td>{r.amount_text}</td>
                  <td><span className={`badge ${label[r.status]?.[1] || ''}`}>{label[r.status]?.[0] || r.status}</span></td></tr>
              ))}</tbody>
            </AxTable></div>
          )}
          <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 12 }}>
            <button type="button" className="btn sm" onClick={() => go('pays')}>كل طلبات الدفع</button>
            <button type="button" className="btn sm ghost" onClick={() => go('revenue')}>تقارير الإيرادات</button>
          </div>
        </AxCard>
        <AxCard className="card">
          <h2>بتنتهي خلال 14 يوم</h2>
          {!soon.length ? <div className="empty">مفيش اشتراكات قربت تخلص.</div> : (
            <div className="table-wrap"><AxTable>
              <thead><tr><th>السيرفر</th><th>الخطة</th><th>باقي</th></tr></thead>
              <tbody>{soon.map((s) => <tr key={s.guild_id}><td>{s.name || s.guild_id}</td><td>{s.plan}</td><td><span className={`badge ${s.days <= 3 ? 'red' : ''}`}>{s.days} يوم</span></td></tr>)}</tbody>
            </AxTable></div>
          )}
          <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 12 }}>
            <button type="button" className="btn sm" onClick={() => go('subs')}>إدارة الاشتراكات</button>
          </div>
        </AxCard>
      </div>
      {radar && (
        <AxCard className="card" style={{ marginTop: 16 }}>
          <h2>📡 رادار الاقتصاد</h2>
          <div className="adm-stats">
            <AxCard className="card stat adm-stat"><span><span className="label" style={{ display: 'block' }}>عملات المنصة المتداولة</span><span className="value" style={{ display: 'block' }}>{fmt(radar.platformTotal)}</span><span className="sub" style={{ display: 'block' }}>{fmt(radar.platformWallets)} محفظة</span></span></AxCard>
            <AxCard className="card stat adm-stat"><span><span className="label" style={{ display: 'block' }}>عملات اقتصاد السيرفرات</span><span className="value" style={{ display: 'block' }}>{fmt(radar.guildTotal)}</span><span className="sub" style={{ display: 'block' }}>مجموع أرصدة كل السيرفرات</span></span></AxCard>
            <AxCard className="card stat adm-stat"><span><span className="label" style={{ display: 'block' }}>مؤشر التضخم</span>{radar.coinDelta ? <><span className="value" style={{ display: 'block' }}>{radar.coinDelta.pct > 0 ? '+' : ''}{radar.coinDelta.pct}%</span><span className="sub" style={{ display: 'block' }}>خلال {radar.coinDelta.days} يوم</span></> : <span className="sub" style={{ display: 'block' }}>بيانات التضخم بتتجمع — ارجع بعد أيام</span>}</span></AxCard>
          </div>
          <h3 style={{ marginTop: 14 }}>أغنى 10 عبر السيرفرات</h3>
          {!(radar.topRich || []).length ? <div className="empty">مفيش أرصدة لسه.</div> : (
            <div className="table-wrap"><AxTable>
              <thead><tr><th>#</th><th>المستخدم</th><th>السيرفر</th><th>الرصيد</th></tr></thead>
              <tbody>{(radar.topRich || []).slice(0, 10).map((r, i) => (
                <tr key={`${r.guild_id}-${r.user_id}`}><td>{i + 1}</td><td>{r.user_name || '—'}<div className="muted" dir="ltr" style={{ fontSize: '.72rem' }}>{r.user_id}</div></td><td>{r.guild_name || r.guild_id}</td><td>{fmt(r.balance)}</td></tr>
              ))}</tbody>
            </AxTable></div>
          )}
        </AxCard>
      )}
      <AxCard className="card" style={{ marginTop: 16 }}>
        <h2>📈 النمو</h2>
        {(!growth || growth.length < 2) ? <div className="empty">لسه بنجمع بيانات</div> : (() => {
          const maxG = Math.max(1, ...growth.map((x) => x.guilds));
          const maxM = Math.max(1, ...growth.map((x) => x.members));
          const barRow = (label, val, max, color) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span className="muted" style={{ width: 90, fontSize: '.78rem' }}>{label}</span>
              <div style={{ flex: 1, height: 10, borderRadius: 5, background: 'var(--card2, rgba(127,127,127,.15))' }}><div style={{ height: '100%', borderRadius: 5, background: color, width: `${Math.max(2, (val / max) * 100)}%` }} /></div>
              <b style={{ minWidth: 50, textAlign: 'left' }}>{fmt(val)}</b>
            </div>
          );
          const last = growth[growth.length - 1];
          const first = growth[0];
          return (
            <>
              <p className="muted" style={{ marginBottom: 10 }}>من {first.day} لحد {last.day} ({growth.length} يوم)</p>
              {barRow('السيرفرات (أول)', first.guilds, maxG, 'var(--accent)')}
              {barRow('السيرفرات (دلوقتي)', last.guilds, maxG, 'var(--accent)')}
              {barRow('الأعضاء (أول)', first.members, maxM, '#4caf7d')}
              {barRow('الأعضاء (دلوقتي)', last.members, maxM, '#4caf7d')}
              <div style={{ marginTop: 12 }}>
                <LineChart labels={growth.map((x) => x.day.slice(5))} series={[
                  { label: 'السيرفرات', color: '#d8b45a', values: growth.map((x) => x.guilds) },
                  { label: 'الأعضاء', color: '#4caf7d', values: growth.map((x) => x.members) },
                ]} />
              </div>
              <div className="hint" style={{ marginTop: 6 }}>كل خط متقيّس على أقصى قيمة ليه (مرّر على النقط للتفاصيل).</div>
            </>
          );
        })()}
      </AxCard>
    </>
  );
}

function Plans({ plans, services, call, supportRoles = [], platform = {}, goServices }) {
  const blank = { name: '', description: '', price: '', price_num: '', period: 'month', duration_days: 30, features: ['*'], sort: 0, active: true, highlighted: false };
  return (
    <div>
      <AxCard className="card plans-note">
        <b>إزاي الخطط بتشتغل؟</b>
        <p className="muted">كل خطة بتفتح الخدمات اللي تختارها بس. الاختيار بيشتغل على الخدمات اللي معلّمة «بإشتراك» في تبويب <button className="linkbtn" onClick={goServices}>الخدمات</button>؛ الخدمات المجانية متاحة لكل السيرفرات من غير خطة.</p>
      </AxCard>
      <div className="grid g2">
        {[...plans, blank].map((p) => <PlanCard key={p.id || 'new'} plan={p} services={services} call={call} supportRoles={supportRoles} platform={platform} />)}
      </div>
    </div>
  );
}

function PlanCard({ plan, services, call, supportRoles = [], platform = {} }) {
  const [f, setF] = useState({ ...plan, features: plan.features || [] });
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const all = f.features.includes('*');
  const toggle = (k) => set('features')(f.features.includes(k) ? f.features.filter((x) => x !== k) : [...f.features.filter((x) => x !== '*'), k]);
  return (
    <AxCard className="card">
      <h2>{plan.id ? `خطة #${plan.id}` : 'خطة جديدة'}</h2>
      <div className="field"><label className="lbl">اسم الخطة</label><AxTextInput type="text" value={f.name} onChange={(e) => set('name')(e.target.value)} /></div>
      <div className="field"><label className="lbl">الوصف</label><AxTextInput type="text" value={f.description} onChange={(e) => set('description')(e.target.value)} /></div>
      <div className="item-grid">
        <div className="field"><label className="lbl">السعر (نص حر)</label><AxTextInput type="text" placeholder="مثال: 5$ / شهر" value={f.price} onChange={(e) => set('price')(e.target.value)} /></div>
        <div className="field"><label className="lbl">المدة الافتراضية (أيام)</label><AxNumberInput type="number" min="1" value={f.duration_days} onChange={(e) => set('duration_days')(e.target.value)} /></div>
      </div>
      <div className="item-grid">
        <div className="field"><label className="lbl">نوع الخطة</label>
          <AxSelect value={f.period || 'month'} onChange={(e) => set('period')(e.target.value)}><option value="month">شهري</option><option value="year">سنوي</option></AxSelect></div>
        <div className="field"><label className="lbl">السعر الرقمي (جنيه)</label><AxNumberInput type="number" min="0" placeholder="مثال: 100" value={f.price_num ?? ''} onChange={(e) => set('price_num')(e.target.value)} /></div>
      </div>
      <div className="field"><label className="lbl">رتبة الخطة في سيرفر الدعم (اختياري، فاضي = رتبة المشترك العامة)</label>
        {supportRoles.length ? (
          <AxSelect value={f.role_id || ''} onChange={(e) => set('role_id')(e.target.value)}><option value="">— الرتبة العامة —</option>{supportRoles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</AxSelect>
        ) : (
          <AxTextInput type="text" dir="ltr" placeholder="ID الرتبة (حدد سيرفر الدعم في الإعدادات الأول)" value={f.role_id || ''} onChange={(e) => set('role_id')(e.target.value)} />
        )}</div>
      <div className="row"><b>تشمل كل الخدمات المدفوعة</b><label className="switch"><input type="checkbox" checked={all} onChange={(e) => set('features')(e.target.checked ? ['*'] : [])} /><span /></label></div>
      {!all && (() => {
        const isPrem = (k) => !!platform.all_premium || (platform.premium_services || []).includes(k);
        const prem = services.filter((s) => isPrem(s.key));
        const free = services.filter((s) => !isPrem(s.key));
        const chip = (s) => (
          <label key={s.key} className={`chip ${f.features.includes(s.key) ? 'on' : ''}`}><input type="checkbox" checked={f.features.includes(s.key)} onChange={() => toggle(s.key)} />{s.icon} {s.title}</label>
        );
        const chosen = prem.filter((s) => f.features.includes(s.key)).length;
        return (
          <div className="field"><label className="lbl">{`الخدمات المشمولة (${chosen} من ${prem.length} خدمة بإشتراك)`}</label>
            <div className="item-actions" style={{ justifyContent: 'flex-start', marginBottom: 8 }}>
              <button type="button" className="btn sm" onClick={() => set('features')([...f.features.filter((x) => !prem.some((s) => s.key === x)), ...prem.map((s) => s.key)])}>تحديد الكل</button>
              <button type="button" className="btn sm" onClick={() => set('features')(f.features.filter((x) => !prem.some((s) => s.key === x)))}>مسح الكل</button>
            </div>
            {prem.length ? <div className="chips">{prem.map(chip)}</div> : <p className="muted">مفيش خدمات معلّمة «بإشتراك» لسه. علّمها من تبويب الخدمات الأول.</p>}
            {free.length > 0 && <details className="plan-free"><summary>خدمات مجانية حاليًا ({free.length}) - متاحة للكل، اختيارها هنا مالوش تأثير غير لو علّمتها بإشتراك</summary><div className="chips" style={{ marginTop: 8 }}>{free.map(chip)}</div></details>}
          </div>
        );
      })()}
      <div className="row"><b>خطة مميزة (بادج الأفضل قيمة)</b><label className="switch"><input type="checkbox" checked={!!f.highlighted} onChange={(e) => set('highlighted')(e.target.checked)} /><span /></label></div>
      <div className="row"><b>الخطة ظاهرة للمستخدمين</b><label className="switch"><input type="checkbox" checked={f.active !== false} onChange={(e) => set('active')(e.target.checked)} /><span /></label></div>
      <div className="item-actions" style={{ justifyContent: 'flex-start' }}>
        <button className="btn primary sm" onClick={() => call('save_plan', f)}>{plan.id ? 'حفظ' : 'إضافة'}</button>
        {plan.id && <button className="btn sm ghost" onClick={async () => (await ask('تحذف الخطة وكل الاشتراكات عليها؟')) && call('delete_plan', { id: plan.id })}>🗑️ حذف</button>}
      </div>
    </AxCard>
  );
}

function Services({ services, platform, call }) {
  const [prem, setPrem] = useState(platform.premium_services || []);
  const [allPrem, setAllPrem] = useState(!!platform.all_premium);
  const [disabled, setDisabled] = useState(platform.disabled_services || []);
  const toggle = (k) => setPrem((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const toggleDisabled = (k) => setDisabled((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  return (
    <AxCard className="card">
      <h2>إيه اللي بإشتراك وإيه المجاني؟</h2>
      <div className="row">
        <div><b>كل الخدمات بإشتراك</b><div className="hint muted" style={{ fontSize: '.8rem' }}>لو شغّلتها، كل الخدمات بتتقفل لغير المشتركين بغض النظر عن الاختيارات تحت.</div></div>
        <label className="switch"><input type="checkbox" checked={allPrem} onChange={(e) => setAllPrem(e.target.checked)} /><span /></label>
      </div>
      <div className="item-actions" style={{ justifyContent: 'flex-start' }}>
        <button className="btn sm" onClick={() => { setAllPrem(false); setPrem([]); }}>كل الخدمات مجانية</button>
        <button className="btn sm" onClick={() => { setAllPrem(false); setPrem(services.map((x) => x.key)); }}>اختيار كل الخدمات بإشتراك</button>
        <span className="muted" style={{ fontSize: '.85rem' }}>{allPrem ? `الكل من ${services.length} بإشتراك` : `${prem.length} من ${services.length} بإشتراك`}</span>
      </div>
      <div className="hint muted" style={{ fontSize: '.8rem', marginBottom: 8 }}>⛔ التعطيل العام بيقفل الخدمة على كل السيرفرات فورًا — مختلف عن «بإشتراك».</div>
      <div className="table-wrap"><AxTable>
        <thead><tr><th>الخدمة</th><th style={{ textAlign: 'center' }}>بإشتراك</th><th style={{ textAlign: 'center' }}>تعطيل عام</th></tr></thead>
        <tbody>{[...CATEGORIES.map(([ck, cl]) => [ck, cl, services.filter((s) => s.cat === ck)]), ['other', 'أخرى', services.filter((s) => !CATEGORIES.some(([ck]) => ck === s.cat))]].filter(([, , list]) => list.length).map(([ck, cl, list]) => [
          <tr key={`h-${ck}`}><td colSpan={3} style={{ fontWeight: 700, background: 'var(--card2, rgba(127,127,127,.08))' }}>{cl}</td></tr>,
          ...list.map((s) => (
            <tr key={s.key}><td>{s.icon} {s.title}{disabled.includes(s.key) ? <span className="badge red" style={{ marginInlineStart: 6 }}>⛔ معطّلة عامًا</span> : null}</td>
              <td style={{ textAlign: 'center' }}><label className="switch" style={{ display: 'inline-block' }}>
                <input type="checkbox" checked={allPrem || prem.includes(s.key)} disabled={allPrem} onChange={() => toggle(s.key)} /><span />
              </label></td>
              <td style={{ textAlign: 'center' }}><label className="switch danger" style={{ display: 'inline-block' }} title="تعطيل عام">
                <input type="checkbox" checked={disabled.includes(s.key)} onChange={() => toggleDisabled(s.key)} /><span style={disabled.includes(s.key) ? { background: '#c0392b' } : undefined} />
              </label></td></tr>
          )),
        ])}</tbody>
      </AxTable></div>
      <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 12 }}>
        <button className="btn primary" onClick={() => call('save_services', { premium_services: prem, all_premium: allPrem, disabled_services: disabled })}>حفظ</button>
        <span className="muted" style={{ fontSize: '.85rem' }}>التغيير بيتطبق على البوت خلال 30 ثانية.</span>
      </div>
    </AxCard>
  );
}

function Subs({ subs, plans, guilds, call, role = 'owner' }) {
  const [g, setG] = useState({ guild_id: '', plan_id: plans[0]?.id || '', days: 30 });
  const active = subs.filter((x) => !x.suspended_at);
  const suspended = subs.filter((x) => x.suspended_at);
  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>منح اشتراك لسيرفر</h2>
        <div className="item-grid">
          <div className="field"><label className="lbl">السيرفر</label>
            <AxSelect value={g.guild_id} onChange={(e) => setG({ ...g, guild_id: e.target.value })}>
              <option value="">اختار سيرفر…</option>
              {guilds.map((x) => <option key={x.guild_id} value={x.guild_id}>{x.name}</option>)}
            </AxSelect></div>
          <div className="field"><label className="lbl">أو ID سيرفر</label><AxTextInput type="text" value={g.guild_id} onChange={(e) => setG({ ...g, guild_id: e.target.value })} /></div>
          <div className="field"><label className="lbl">الخطة</label>
            <AxSelect value={g.plan_id} onChange={(e) => setG({ ...g, plan_id: e.target.value })}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</AxSelect></div>
          <div className="field"><label className="lbl">المدة (أيام)</label><AxNumberInput type="number" min="1" value={g.days} onChange={(e) => setG({ ...g, days: e.target.value })} /></div>
        </div>
        <button className="btn primary" onClick={() => call('grant', g)}>منح الاشتراك</button>
      </AxCard>
      <AxCard className="card">
        <h2>الاشتراكات الشغالة</h2>
        {!active.length ? <div className="empty">مفيش اشتراكات شغالة.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>السيرفر</th><th>الخطة</th><th>ينتهي</th><th>إجراءات سريعة</th></tr></thead>
            <tbody>{active.map((s) => (
              <tr key={s.guild_id}><td>{s.guild_name || <>سيرفر لسه البوت مش فيه <small className="muted" style={{ opacity: .6 }}>{s.guild_id}</small></>}</td><td>{s.plan_name}</td>
                <td className="muted">{new Date(s.expires_at).toLocaleDateString('ar-EG')}</td>
                <td><div className="item-actions" style={{ marginTop: 0, flexWrap: 'wrap' }}>
                  <button className="btn sm ghost" onClick={() => call('extend_sub', { guild_id: s.guild_id, days: 30 })}>➕ 30 يوم</button>
                  <button className="btn sm ghost" onClick={async () => { const d = window.prompt('تمديد كام يوم؟', '30'); if (d && Number(d) > 0) await call('extend_sub', { guild_id: s.guild_id, days: Number(d) }); }}>تمديد…</button>
                  <button className="btn sm ghost" onClick={async () => (await ask('إيقاف مؤقت للاشتراك؟\nالمميزات المدفوعة هتقف فورًا، والمدة المتبقية هتتحفظ وترجع عند الاستئناف.')) && call('suspend_sub', { guild_id: s.guild_id })}>⏸️ إيقاف مؤقت</button>
                  <button className="btn sm ghost" onClick={async () => (await ask('إلغاء الاشتراك نهائيًا؟')) && call('revoke', { guild_id: s.guild_id })}>إلغاء</button>
                  {role === 'owner' && <button className="btn sm ghost" onClick={async () => {
                    const quote = await call('refund_quote', { guild_id: s.guild_id });
                    if (!quote) return;
                    const reason = window.prompt(`استرداد اشتراك «${s.guild_name || s.guild_id}»\nالأيام المتبقية: ${quote.remaining_days} يوم\nقيمة الاسترداد: ${quote.amount} ج\n\nاكتب سبب الاسترداد (هيتسجل ويتلغي الاشتراك):`);
                    if (reason && reason.trim()) await call('refund_sub', { guild_id: s.guild_id, reason: reason.trim(), expected_expires_at: quote.expires_at, expected_plan_id: quote.plan_id, expected_amount: quote.amount, expected_remaining_days: quote.remaining_days });
                  }}>↩️ استرداد</button>}
                </div></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
        {suspended.length > 0 && (
          <>
            <h2 style={{ marginTop: 18 }}>⏸️ اشتراكات موقوفة مؤقتًا</h2>
            <div className="table-wrap"><AxTable>
              <thead><tr><th>السيرفر</th><th>الخطة</th><th>المدة المحفوظة</th><th /></tr></thead>
              <tbody>{suspended.map((s) => (
                <tr key={s.guild_id}><td>{s.guild_name || s.guild_id}</td><td>{s.plan_name}</td>
                  <td className="muted">{Math.ceil((Number(s.suspended_remaining_s) || 0) / 86400)} يوم</td>
                  <td><div className="item-actions" style={{ marginTop: 0, flexWrap: 'wrap' }}>
                    <button className="btn sm" onClick={() => call('resume_sub', { guild_id: s.guild_id })}>▶️ استئناف</button>
                    <button className="btn sm ghost" onClick={() => call('extend_sub', { guild_id: s.guild_id, days: 30 })}>➕ 30 يوم</button>
                  </div></td></tr>
              ))}</tbody>
            </AxTable></div>
          </>
        )}
      </AxCard>
    </>
  );
}

// حالة الكود: مستخدم لو اتفعّل، «منتهي» لو عدى تاريخ صلاحيته وهو لسه متاح، غير كده «متاح»
function codeStatus(c) {
  if (c.used_by_guild) return ['مستخدم', ''];
  if (c.expires_at && new Date(c.expires_at).getTime() < Date.now()) return ['منتهي', 'red'];
  return ['متاح', 'green'];
}

function Codes({ codes, plans, call, newCodes, setNewCodes }) {
  const [g, setG] = useState({ plan_id: plans[0]?.id || '', days: 30, count: 5, kind: 'paid', note: '', expires_days: '' });
  async function gen() { const j = await call('gen_codes', g); if (j?.codes) setNewCodes(j.codes); }
  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>إنشاء أكواد اشتراك</h2>
        <div className="item-grid">
          <div className="field"><label className="lbl">الخطة</label>
            <AxSelect value={g.plan_id} onChange={(e) => setG({ ...g, plan_id: e.target.value })}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</AxSelect></div>
          <div className="field"><label className="lbl">المدة (أيام)</label><AxNumberInput type="number" min="1" value={g.days} onChange={(e) => setG({ ...g, days: e.target.value })} /></div>
          <div className="field"><label className="lbl">النوع</label>
            <AxSelect value={g.kind} onChange={(e) => setG({ ...g, kind: e.target.value, days: e.target.value === 'trial' && g.days === 30 ? 7 : g.days })}><option value="paid">كود اشتراك / كوبون</option><option value="trial">كود تجريبي (مرة لكل سيرفر)</option></AxSelect></div>
          <div className="field"><label className="lbl">ملاحظة (اختياري)</label><AxTextInput type="text" maxLength={80} value={g.note} onChange={(e) => setG({ ...g, note: e.target.value })} /></div>
          <div className="field"><label className="lbl">صلاحية الكود (أيام، فاضي = بلا انتهاء)</label><AxNumberInput type="number" min="1" value={g.expires_days} onChange={(e) => setG({ ...g, expires_days: e.target.value })} /></div>
          <div className="field"><label className="lbl">عدد الأكواد (حتى 50)</label><AxNumberInput type="number" min="1" max="50" value={g.count} onChange={(e) => setG({ ...g, count: e.target.value })} /></div>
        </div>
        <button className="btn primary" onClick={gen}>إنشاء</button>
        {newCodes.length > 0 && <AxTextArea readOnly style={{ marginTop: 12 }} value={newCodes.join('\n')} onFocus={(e) => e.target.select()} />}
      </AxCard>
      <AxCard className="card">
        <h2>آخر الأكواد</h2>
        {codes.length > 0 && (
          <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 0, marginBottom: 10 }}>
            <button type="button" className="btn sm ghost" onClick={() => downloadCsv('megz-codes.csv',
              ['الكود', 'النوع', 'الخطة', 'الأيام', 'ينتهي', 'الحالة', 'ملاحظة'],
              codes.map((c) => [c.code, c.kind === 'trial' ? 'تجريبي' : 'اشتراك', c.plan_name || '', c.days, c.expires_at ? new Date(c.expires_at).toISOString().slice(0, 10) : '', codeStatus(c)[0], c.note || '']))}>⬇️ تصدير CSV</button>
            <button type="button" className="btn sm ghost" onClick={() => downloadXlsx('megz-codes.xlsx',
              ['الكود', 'النوع', 'الخطة', 'الأيام', 'ينتهي', 'الحالة', 'ملاحظة'],
              codes.map((c) => [c.code, c.kind === 'trial' ? 'تجريبي' : 'اشتراك', c.plan_name || '', c.days, c.expires_at ? new Date(c.expires_at).toISOString().slice(0, 10) : '', codeStatus(c)[0], c.note || '']))}>⬇️ تصدير Excel</button>
          </div>
        )}
        {!codes.length ? <div className="empty">مفيش أكواد.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>الكود</th><th>النوع</th><th>الخطة</th><th>الأيام</th><th>ينتهي</th><th>الحالة</th><th /></tr></thead>
            <tbody>{codes.map((c) => { const [stTxt, stCls] = codeStatus(c); return (
              <tr key={c.code}><td><code>{c.code}</code>{c.note ? <div className="muted" style={{ fontSize: '.75rem' }}>{c.note}</div> : null}</td><td>{c.kind === 'trial' ? 'تجريبي' : 'اشتراك'}</td><td>{c.plan_name}</td><td>{c.days}</td><td>{c.expires_at ? new Date(c.expires_at).toLocaleDateString('ar-EG') : '—'}</td>
                <td><span className={`badge ${stCls}`}>{stTxt}</span></td>
                <td><button className="btn sm ghost" onClick={() => call('delete_code', { code: c.code })}>🗑️</button></td></tr>
            ); })}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}

function Coupons({ coupons, plans, call }) {
  const [g, setG] = useState({ code: '', percent: 20, plan_id: '', max_uses: '', expires_days: '', note: '' });
  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>إنشاء كود خصم</h2>
        <p className="muted" style={{ marginBottom: 10 }}>العميل بيكتب الكود في صفحة الاشتراك والسعر بيتخصم قبل التحويل. الاستخدام بيتحسب لما تعمل موافقة على الطلب.</p>
        <div className="item-grid">
          <div className="field"><label className="lbl">الكود (حروف إنجليزي وأرقام)</label><AxTextInput type="text" dir="ltr" maxLength={30} value={g.code} onChange={(e) => setG({ ...g, code: e.target.value })} /></div>
          <div className="field"><label className="lbl">نسبة الخصم %</label><AxNumberInput type="number" min="1" max="100" value={g.percent} onChange={(e) => setG({ ...g, percent: e.target.value })} /></div>
          <div className="field"><label className="lbl">الخطة</label>
            <AxSelect value={g.plan_id} onChange={(e) => setG({ ...g, plan_id: e.target.value })}><option value="">كل الخطط</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</AxSelect></div>
          <div className="field"><label className="lbl">أقصى عدد استخدامات (فاضي = بلا حد)</label><AxNumberInput type="number" min="1" value={g.max_uses} onChange={(e) => setG({ ...g, max_uses: e.target.value })} /></div>
          <div className="field"><label className="lbl">صلاحية (أيام، فاضي = بلا انتهاء)</label><AxNumberInput type="number" min="1" value={g.expires_days} onChange={(e) => setG({ ...g, expires_days: e.target.value })} /></div>
          <div className="field"><label className="lbl">ملاحظة (اختياري)</label><AxTextInput type="text" maxLength={80} value={g.note} onChange={(e) => setG({ ...g, note: e.target.value })} /></div>
        </div>
        <button className="btn primary" onClick={async () => { const j = await call('save_coupon', g); if (j) setG({ ...g, code: '' }); }}>إنشاء</button>
      </AxCard>
      <AxCard className="card">
        <h2>أكواد الخصم</h2>
        {!coupons.length ? <div className="empty">مفيش أكواد خصم.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>الكود</th><th>الخصم</th><th>الخطة</th><th>الاستخدام</th><th>ينتهي</th><th>الحالة</th><th /></tr></thead>
            <tbody>{coupons.map((c) => (
              <tr key={c.code}><td><code>{c.code}</code>{c.note ? <div className="muted" style={{ fontSize: '.75rem' }}>{c.note}</div> : null}</td><td>{c.percent}%</td><td>{c.plan_name || 'الكل'}</td><td>{c.used_count}{c.max_uses != null ? ` / ${c.max_uses}` : ''}</td><td>{c.expires_at ? new Date(c.expires_at).toLocaleDateString('ar-EG') : '—'}</td>
                <td><span className={`badge ${c.active ? 'green' : ''}`}>{c.active ? 'شغّال' : 'موقوف'}</span></td>
                <td><button className="btn sm ghost" onClick={() => call('toggle_coupon', { code: c.code })}>{c.active ? 'إيقاف' : 'تشغيل'}</button> <button className="btn sm ghost" onClick={() => call('delete_coupon', { code: c.code })}>🗑️</button></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}

function Settings({ platform, call, roleGrants = [], loginLog = [], adminRoles = [] }) {
  const [f, setF] = useState({ contact_link: platform.contact_link || '', contact_text: platform.contact_text || '', instapay_number: platform.instapay_number || '', instapay_name: platform.instapay_name || '', instapay_note: platform.instapay_note || '', notify_user_id: platform.notify_user_id || '', notify_channel_id: platform.notify_channel_id || '', reminder_channel_id: platform.reminder_channel_id || '', support_guild_id: platform.support_guild_id || '', subscriber_role_id: platform.subscriber_role_id || '', daily_checkin_amount: platform.daily_checkin_amount || '5', maintenance_on: !!platform.maintenance_on, maintenance_msg: platform.maintenance_msg || '' });
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState(null);
  async function downloadBackup() {
    setBackupBusy(true); setBackupMsg(null);
    try {
      const r = await fetch('/api/admin', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'db_backup' }) });
      if (!r.ok) throw new Error('bad');
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `megz-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      setBackupMsg({ ok: true, t: 'تم تنزيل النسخة الاحتياطية ✅' });
    } catch { setBackupMsg({ ok: false, t: 'فشل إنشاء النسخة — حاول تاني' }); }
    setBackupBusy(false);
  }
  return (
    <>
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h2>النسخة الاحتياطية للبيانات</h2>
      <p className="muted" style={{ marginBottom: 10 }}>تنزيل نسخة بيانات كاملة (JSON) من كل جداول المنصة. الاستعادة يدوية عند الحاجة — مفيش استعادة تلقائية.</p>
      {backupMsg && <div className={`msg ${backupMsg.ok ? 'ok' : 'err'}`} style={{ marginBottom: 10 }}>{backupMsg.t}</div>}
      <button className="btn primary" disabled={backupBusy} onClick={downloadBackup}>{backupBusy ? 'بنجهّز النسخة…' : '⬇️ تنزيل نسخة احتياطية'}</button>
    </AxCard>
    <AxCard className="card">
      <h2 style={{ marginTop: 16 }}>الهدايا اليومية</h2>
      <div className="field"><label className="lbl">عدد الكوينز في اليوم</label><AxNumberInput type="number" min="1" max="100000" value={f.daily_checkin_amount} onChange={(e) => setF({ ...f, daily_checkin_amount: e.target.value })} />
        <div className="hint">العضو بيستلم هديته مرة في اليوم من قائمة البروفايل (🎁 الهدايا اليومية) أو من محفظته.</div></div>
      <h2 style={{ marginTop: 16 }}>الدفع عن طريق InstaPay</h2>
      <div className="item-grid">
        <div className="field"><label className="lbl">رقم InstaPay (الموبايل أو العنوان)</label><AxTextInput type="text" value={f.instapay_number} onChange={(e) => setF({ ...f, instapay_number: e.target.value })} /></div>
        <div className="field"><label className="lbl">اسم المستلم (اختياري)</label><AxTextInput type="text" value={f.instapay_name} onChange={(e) => setF({ ...f, instapay_name: e.target.value })} /></div>
      </div>
      <div className="field"><label className="lbl">تعليمات تحت رقم الدفع (اختياري)</label><AxTextInput type="text" placeholder="مثال: ابعت لقطة التحويل في خاص ..." value={f.instapay_note} onChange={(e) => setF({ ...f, instapay_note: e.target.value })} /></div>
      <h2 style={{ marginTop: 16 }}>إشعارات طلبات الدفع (من البوت)</h2>
      <div className="item-grid">
        <div className="field"><label className="lbl">Discord ID بتاعك (رسالة خاصة)</label><AxTextInput type="text" inputMode="numeric" value={f.notify_user_id} onChange={(e) => setF({ ...f, notify_user_id: e.target.value.replace(/\D/g, '') })} /></div>
        <div className="field"><label className="lbl">ID روم للإشعار (اختياري)</label><AxTextInput type="text" inputMode="numeric" value={f.notify_channel_id} onChange={(e) => setF({ ...f, notify_channel_id: e.target.value.replace(/\D/g, '') })} /></div>
      </div>
      <div className="hint">لما يجي طلب دفع جديد البوت بيبعتلك خاص و/أو في الروم (خلال دقيقة تقريبًا). لازم تفتح الخاص مع البوت.</div>
      <h2 style={{ marginTop: 16 }}>رتبة «مشترك» أوتوماتيك</h2>
      <div className="item-grid">
        <div className="field"><label className="lbl">ID سيرفر الدعم (اللي فيه الرتبة)</label><AxTextInput type="text" inputMode="numeric" value={f.support_guild_id} onChange={(e) => setF({ ...f, support_guild_id: e.target.value.replace(/\D/g, '') })} /></div>
        <div className="field"><label className="lbl">ID رتبة «مشترك»</label><AxTextInput type="text" inputMode="numeric" value={f.subscriber_role_id} onChange={(e) => setF({ ...f, subscriber_role_id: e.target.value.replace(/\D/g, '') })} /></div>
      </div>
      <div className="hint">لما تقبل طلب دفع أو حد يفعّل كود، البوت بيدّي صاحب الطلب الرتبة دي في سيرفر الدعم (لازم يكون عضو فيه)، ويشيلها لما اشتراك السيرفر يخلص أو يتلغي. لازم رتبة البوت تكون أعلى منها. فاضي = متوقف.</div>
      {roleGrants.length > 0 && (
        <>
        <h2 style={{ marginTop: 16 }}>سجل رتبة المشترك</h2>
        <div className="table-wrap" style={{ marginTop: 8 }}><AxTable>
          <thead><tr><th>المستخدم</th><th>السيرفر المشترك</th><th>الحالة</th><th /></tr></thead>
          <tbody>{roleGrants.map((r, i) => (
            <tr key={i}><td><code>{r.user_id}</code></td><td><code>{r.sub_guild_id}</code></td>
              <td><span className={`badge ${r.status === 'active' ? 'green' : r.status === 'failed' ? 'red' : ''}`}>{{ pending: 'بانتظار البوت', active: 'معطاة', removed: 'اتشالت', failed: 'فشلت' }[r.status] || r.status}</span></td>
              <td className="muted" style={{ fontSize: '.75rem' }}>{r.note}</td></tr>
          ))}</tbody>
        </AxTable></div>
        </>
      )}
      <h2 style={{ marginTop: 16 }}>تذكير انتهاء الاشتراك</h2>
      <div className="field"><label className="lbl">ID روم للتذكيرات (اختياري)</label><AxTextInput type="text" inputMode="numeric" value={f.reminder_channel_id} onChange={(e) => setF({ ...f, reminder_channel_id: e.target.value.replace(/\D/g, '') })} /></div>
      <div className="hint">قبل انتهاء أي اشتراك بـ 3 أيام البوت بيبعتلك خاص (على الـ ID فوق) وفي الروم ده لو محدده. وأول كل شهر بيبعتلك تقرير الإيرادات.</div>
      <h2 style={{ marginTop: 16 }}>طريقة تواصل إضافية</h2>
      <div className="field"><label className="lbl">رابط التواصل / الدفع</label>
        <AxTextInput type="text" placeholder="https://discord.gg/... أو رابط واتساب" value={f.contact_link} onChange={(e) => setF({ ...f, contact_link: e.target.value })} />
        <div className="hint">بيظهر كزر «اشترك الآن» في صفحة الاشتراك.</div></div>
      <div className="field"><label className="lbl">نص تحت الزر</label>
        <AxTextInput type="text" placeholder="تواصل معنا وهنفعّل اشتراكك فورًا" value={f.contact_text} onChange={(e) => setF({ ...f, contact_text: e.target.value })} /></div>
      <h2 style={{ marginTop: 16 }}>وضع الصيانة</h2>
      <div className="row">
        <div><b>تفعيل وضع الصيانة</b><div className="hint muted" style={{ fontSize: '.8rem' }}>بيظهر شريط صيانة في الصفحة الرئيسية ولوحات السيرفرات، والبوت بيرد على أوامر الأعضاء برسالة الصيانة (أوامرك إنت كمالك بتشتغل عادي).</div></div>
        <label className="switch"><input type="checkbox" checked={!!f.maintenance_on} onChange={(e) => setF({ ...f, maintenance_on: e.target.checked })} /><span /></label>
      </div>
      <div className="field"><label className="lbl">رسالة الصيانة</label>
        <AxTextInput type="text" maxLength={300} placeholder="مثال: البوت في صيانة دلوقتي، هنرجع خلال ساعات 🙏" value={f.maintenance_msg} onChange={(e) => setF({ ...f, maintenance_msg: e.target.value })} />
        <div className="hint">لو سبتها فاضية هتظهر رسالة افتراضية: «البوت في صيانة حاليًا، هنرجع قريب.»</div></div>
      <button className="btn primary" onClick={() => call('save_settings', f)}>حفظ</button>
    </AxCard>
    <AxCard className="card" style={{ marginTop: 16 }}>
      <h2>👥 أدوار الأدمن (مشرف / مشاهد)</h2>
      <p className="muted" style={{ marginBottom: 10 }}>المشرف يقدر يعرض اللوحة ويوافق/يرفض طلبات الدفع ويمدّد أو يوقف الاشتراكات مؤقتًا — من غير إعدادات ولا أسعار ولا حذف. المشاهد عرض بس. الدخول بحساب Discord بتاعهم (من غير كلمة سر اللوحة بتاعتك)، وكل عملية بتتسجل باسمهم في سجل العمليات.</p>
      <AdminRolesManager list={adminRoles} call={call} />
    </AxCard>
    <AxCard className="card" style={{ marginTop: 16 }}>
      <h2>🔐 محاولات الدخول للوحة</h2>
      <p className="muted" style={{ marginBottom: 10 }}>آخر 50 محاولة دخول بكلمة سر اللوحة — الناجحة والفاشلة. كلمة السر نفسها مش بتتسجل أبدًا.</p>
      {!loginLog.length ? <div className="empty">مفيش محاولات مسجلة لسه.</div> : (
        <div className="table-wrap"><AxTable>
          <thead><tr><th>الوقت</th><th>IP</th><th>اسم المستخدم</th><th>النتيجة</th></tr></thead>
          <tbody>{loginLog.map((a) => (
            <tr key={a.id}><td className="muted" style={{ whiteSpace: 'nowrap' }}>{new Date(a.at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' })}</td>
              <td><code dir="ltr">{a.ip || 'unknown'}</code></td><td>{a.username || '—'}</td>
              <td><span className={`badge ${a.ok ? 'green' : 'red'}`}>{a.ok ? 'ناجحة ✅' : 'فاشلة ❌'}</span></td></tr>
          ))}</tbody>
        </AxTable></div>
      )}
    </AxCard>
    </>
  );
}


function AdminRolesManager({ list = [], call }) {
  const [f, setF] = useState({ user_id: '', role: 'moderator', note: '' });
  const roleAr = { moderator: 'مشرف', viewer: 'مشاهد' };
  return (
    <>
      <div className="item-grid">
        <div className="field"><label className="lbl">Discord ID بتاع الشخص</label><AxTextInput type="text" inputMode="numeric" dir="ltr" value={f.user_id} onChange={(e) => setF({ ...f, user_id: e.target.value.replace(/\D/g, '') })} /></div>
        <div className="field"><label className="lbl">الدور</label>
          <AxSelect value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            <option value="moderator">مشرف — دفعات واشتراكات</option>
            <option value="viewer">مشاهد — عرض بس</option>
          </AxSelect></div>
        <div className="field"><label className="lbl">ملاحظة (اختياري)</label><AxTextInput type="text" maxLength={120} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
      </div>
      <button className="btn primary" onClick={async () => { const j = await call('set_admin_role', f); if (j) setF({ user_id: '', role: 'moderator', note: '' }); }}>إضافة / تحديث الدور</button>
      {!list.length ? <div className="empty" style={{ marginTop: 12 }}>مفيش أدمنز تانيين — إنت بس اللي بتدخل اللوحة.</div> : (
        <div className="table-wrap" style={{ marginTop: 14 }}><AxTable>
          <thead><tr><th>الشخص</th><th>الدور</th><th>ملاحظة</th><th /></tr></thead>
          <tbody>{list.map((r) => (
            <tr key={r.user_id}><td>{r.name || '—'}<div className="muted" dir="ltr" style={{ fontSize: '.72rem' }}>{r.user_id}</div></td>
              <td><span className="badge green">{roleAr[r.role] || r.role}</span></td><td className="muted">{r.note || '—'}</td>
              <td><button className="btn sm ghost" onClick={async () => (await ask('حذف دور الأدمن ده؟ هيفقد دخول اللوحة فورًا.')) && call('remove_admin_role', { user_id: r.user_id })}>🗑️ حذف</button></td></tr>
          ))}</tbody>
        </AxTable></div>
      )}
    </>
  );
}

function Announcements({ list, call, platform = {}, botGuilds = [] }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sendAt, setSendAt] = useState('');
  const st = { pending: ['جارٍ الإرسال', ''], sent: ['اتبعت', 'green'], failed: ['فشل الإرسال', 'red'], scheduled: ['مجدول', ''] };
  async function send() {
    const j = await call('create_announcement', { title, body, send_at: sendAt ? new Date(sendAt).toISOString() : '' });
    if (j) { setTitle(''); setBody(''); setSendAt(''); }
  }
  // روم إعلانات الأدمن: اختيار محفوظ في إعدادات المنصة (سيرفر + روم) وبيخص السيرفر المختار بس
  const [gid, setGid] = useState(platform.announce_guild_id || '');
  const [cid, setCid] = useState(platform.announce_channel_id || '');
  // إنشاء روم إعلانات تلقائياً: مفعّل افتراضياً — بيقف بس لو متخزّن صراحةً false
  const [autoCreate, setAutoCreate] = useState(platform.announce_autocreate !== false);
  const [channels, setChannels] = useState(null);
  const [chErr, setChErr] = useState(false);
  useEffect(() => {
    if (!gid) { setChannels(null); setChErr(false); return; }
    let live = true;
    setChannels(null); setChErr(false);
    (async () => {
      try {
        const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'guild_channels', guild_id: gid }) });
        const j = await r.json().catch(() => ({}));
        if (!live) return;
        if (r.ok && Array.isArray(j.channels)) setChannels(j.channels);
        else { setChannels([]); setChErr(true); }
      } catch { if (live) { setChannels([]); setChErr(true); } }
    })();
    return () => { live = false; };
  }, [gid]);
  function pickGuild(g) {
    setGid(g);
    setCid(g && g === (platform.announce_guild_id || '') ? (platform.announce_channel_id || '') : '');
  }
  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>روم إعلانات الأدمن</h2>
        <p className="muted" style={{ marginBottom: 10 }}>اختار سيرفر وروم، وإعلانات الأدمن هتتبعت في الروم دي قبل أي روم تانية — الاختيار بيخص السيرفر المختار بس (عادةً سيرفرك الرئيسي/الدعم). في باقي السيرفرات البوت بيختار روم الإعلانات لوحده زي ما هو مشروح تحت.</p>
        <div className="item-grid">
          <div className="field"><label className="lbl">السيرفر</label>
            <AxSelect value={gid} onChange={(e) => pickGuild(e.target.value)}>
              <option value="">— اختار سيرفر —</option>
              {botGuilds.map((g) => <option key={g.id} value={g.id}>{g.name || g.id}</option>)}
            </AxSelect></div>
          <div className="field"><label className="lbl">الروم</label>
            <AxSelect value={cid} onChange={(e) => setCid(e.target.value)} disabled={!gid || channels === null}>
              {!gid && <option value="">اختار السيرفر الأول</option>}
              {gid && channels === null && <option value="">بنحمّل الرومات…</option>}
              {channels && <option value="">— من غير روم مخصصة —</option>}
              {channels && cid && !channels.some((c) => c.id === cid) && <option value={cid}>روم محفوظة ({cid})</option>}
              {(channels || []).map((c) => <option key={c.id} value={c.id}># {c.name}</option>)}
            </AxSelect></div>
        </div>
        {chErr && <div className="hint">⚠️ مقدرتش أجيب رومات السيرفر ده — اتأكد إن البوت لسه موجود فيه وحاول تاني.</div>}
        <div className="row" style={{ marginTop: 12 }}>
          <div><b>إنشاء روم إعلانات تلقائياً</b><div className="hint muted" style={{ fontSize: '.8rem' }}>لو سيرفر مفيهوش روم إعلانات، البوت ينشئ روم «📣・إعلانات» لوحده ويستخدمها للإعلانات (محتاج صلاحية إدارة الرومات في السيرفر). مفعّل افتراضياً.</div></div>
          <label className="switch"><input type="checkbox" checked={autoCreate} onChange={(e) => setAutoCreate(e.target.checked)} /><span /></label>
        </div>
        <button className="btn primary" onClick={() => call('save_settings', { announce_guild_id: gid, announce_channel_id: cid, announce_autocreate: autoCreate })}>حفظ</button>
        <p className="muted" style={{ marginTop: 10 }}>إزاي البوت بيختار الروم تلقائياً؟ في كل سيرفر بيدوّر على روم اسمها باين إنه للإعلانات (زي «إعلانات» أو announcements أو أخبار/news) وبيبعت فيها. لو ملقاش روم كده ومفتاح الإنشاء التلقائي مفعّل، بينشئ روم «📣・إعلانات» جديدة؛ ولو الإنشاء مش مفعّل أو فشل، بيستخدم روم النظام بتاعة السيرفر، وبعدها رسالة خاصة لمالك السيرفر. والروم اللي اخترتها فوق بتتقدّم على كل ده في السيرفر المختار بس.</p>
      </AxCard>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>إعلان جديد لكل السيرفرات</h2>
        <p className="muted" style={{ marginBottom: 10 }}>البوت هيبعت الإعلان في كل سيرفر موجود فيه، في روم إعلانات واحدة مخصصة لكل سيرفر (بيكتشفها من اسمها أو بينشئ «📣・إعلانات» لو الإنشاء التلقائي مفعّل، وخاص لمالك السيرفر لو مفيش روم مناسبة). الإرسال بيتم خلال ثواني من الحفظ.</p>
        <div className="field"><label className="lbl">العنوان</label><AxTextInput type="text" maxLength={120} placeholder="مثال: تحديث جديد في M̷e̷G̷z̷ 🎉" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="field"><label className="lbl">النص</label><AxTextArea rows={4} maxLength={2000} placeholder="اكتب نص الإعلان…" value={body} onChange={(e) => setBody(e.target.value)} /></div>
        <div className="field"><label className="lbl">الإرسال في وقت معين (اختياري — فاضي = فورًا)</label><input type="datetime-local" value={sendAt} onChange={(e) => setSendAt(e.target.value)} /></div>
        <button className="btn primary" disabled={!title.trim()} onClick={send}>📣 إرسال الإعلان</button>
      </AxCard>
      <AxCard className="card">
        <h2>الإعلانات السابقة</h2>
        {!list.length ? <div className="empty">مفيش إعلانات لسه.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>العنوان</th><th>الحالة</th><th>وصل لكام سيرفر</th><th>التاريخ</th><th /></tr></thead>
            <tbody>{list.map((a) => (
              <tr key={a.id}><td><b>{a.title}</b>{a.body ? <div className="muted" style={{ fontSize: '.78rem', whiteSpace: 'pre-wrap' }}>{a.body}</div> : null}</td>
                <td><span className={`badge ${st[a.status]?.[1] || ''}`}>{a.status === 'scheduled' && a.send_at ? `مجدول · ${new Date(a.send_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}` : (st[a.status]?.[0] || a.status)}</span></td>
                <td>{a.status === 'sent' ? a.sent_count : '—'}</td>
                <td className="muted">{new Date(a.created_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                <td><button className="btn sm ghost" onClick={async () => (await ask('تحذف الإعلان ده من السجل؟ (الإعلانات اللي اتبعتت خلاص مش هتتمسح من ديسكورد)')) && call('delete_announcement', { id: a.id })}>🗑️</button></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}

function AuditLog({ entries }) {
  const OP_AR = { save_plan: 'حفظ خطة', delete_plan: 'حذف خطة', save_services: 'الخدمات المدفوعة', save_settings: 'إعدادات المنصة', approve_payment: 'موافقة دفع', reject_payment: 'رفض دفع', clear_payments: 'مسح الدفعات', reset_revenue: 'تصفير إيرادات', grant: 'منح اشتراك', revoke: 'إلغاء اشتراك', grant_user: 'صلاحية مستخدم', revoke_user: 'حذف صلاحية', gen_codes: 'توليد أكواد', delete_code: 'حذف كود', save_coupon: 'إنشاء كوبون', toggle_coupon: 'تبديل كوبون', delete_coupon: 'حذف كوبون', leave_guild: 'إخراج البوت', coins_adjust: 'تعديل عملات', coins_freeze: 'تجميد محفظة', coins_reverse: 'عكس عملية', create_announcement: 'إعلان جديد', delete_announcement: 'حذف إعلان', dm_owner: 'مراسلة مالك سيرفر', db_backup: 'نسخة احتياطية', create_backup: 'إنشاء نسخة مخزنة', restart_bot: 'إعادة تشغيل البوت', extend_sub: 'تمديد اشتراك', suspend_sub: 'إيقاف مؤقت لاشتراك', resume_sub: 'استئناف اشتراك', set_admin_role: 'تعيين دور أدمن', remove_admin_role: 'حذف دور أدمن', admin_chat_reply: 'رد رسائل الإدارة', canned_reply_add: 'إضافة رد جاهز', canned_reply_delete: 'حذف رد جاهز' };
  return (
    <AxCard className="card">
      <h2>سجل العمليات</h2>
      <p className="muted" style={{ marginBottom: 10 }}>آخر 100 عملية تعديل اتعملت من لوحة الأدمن (العمليات القديمة قبل التحديث ده مش مسجلة).</p>
      {!entries.length ? <div className="empty">مفيش عمليات مسجلة لسه.</div> : (
        <div className="table-wrap"><AxTable>
          <thead><tr><th>الوقت</th><th>العملية</th><th>المنفّذ</th><th>التفاصيل</th></tr></thead>
          <tbody>{entries.map((e) => (
            <tr key={e.id}><td className="muted" style={{ whiteSpace: 'nowrap' }}>{new Date(e.created_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</td>
              <td><span className="badge">{OP_AR[e.op] || e.op}</span></td>
              <td>{e.actor_name || '—'}<div className="muted" dir="ltr" style={{ fontSize: '.72rem' }}>{e.actor_id}</div></td>
              <td>{e.summary}</td></tr>
          ))}</tbody>
        </AxTable></div>
      )}
    </AxCard>
  );
}

function Pays({ pays, call }) {
  const [filter, setFilter] = useState('');
  const shown = pays.filter((r) => !filter || `${r.guild_name || ''} ${r.user_name || ''} ${r.reference || ''} ${r.id}`.toLowerCase().includes(filter.toLowerCase()));
  const [notes, setNotes] = useState({});
  const [days, setDays] = useState({});
  const [amts, setAmts] = useState({});
  const label = { pending: ['بانتظار المراجعة', ''], approved: ['اتفعّل', 'green'], rejected: ['مرفوض', 'red'] };
  return (
    <AxCard className="card">
      <h2>طلبات الدفع (InstaPay)</h2>
      <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 0, marginBottom: 10 }}>
        <button className="btn sm ghost" onClick={async () => (await ask('⚠️ مسح كل طلبات الدفع (المعلّقة والمقبولة والمرفوضة) نهائيًا؟\nمش هيتلغي أي اشتراك شغّال. التراجع مش ممكن.')) && call('clear_payments')}>🗑️ مسح طلبات الدفع</button>
        <button className="btn sm ghost" onClick={async () => (await ask('⚠️ تصفير كل أرقام الإيرادات؟\nالطلبات والاشتراكات هتفضل، بس المبالغ هتتصفّر. التراجع مش ممكن.')) && call('reset_revenue')}>♻️ ريسيت للإيرادات</button>
      </div>
      <p className="muted" style={{ marginBottom: 10 }}>اتأكد إن التحويل وصلك على InstaPay قبل الموافقة. الموافقة بتفعّل الاشتراك للسيرفر فورًا. الطلبات المشبوهة/المكررة عليها تحذير 🚩 تلقائي.</p>
      <div style={{ marginBottom: 10 }}><AxTextInput type="text" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="🔎 بحث في طلبات الدفع (سيرفر، مستخدم، مرجع، رقم)…" style={{ width: '100%' }} /></div>
      {!shown.length ? <div className="empty">{pays.length ? 'مفيش طلبات مطابقة للبحث.' : 'مفيش طلبات.'}</div> : (
        <div className="table-wrap"><AxTable>
          <thead><tr><th>#</th><th>السيرفر</th><th>مقدّم الطلب</th><th>الخطة</th><th>المبلغ</th><th>المرجع</th><th>الحالة</th><th /></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td><td>{r.guild_name || r.guild_id}</td><td>{r.user_name || r.user_id}</td><td>{r.plan_name}</td><td>{r.amount_text}{r.coupon_code && <div><span className="badge green">🏷️ {r.coupon_code} (-{r.discount_pct}%)</span></div>}</td><td>{r.reference}{r.has_receipt && <> <a href={`/api/admin/receipt/${r.id}`} target="_blank" rel="noreferrer" className="badge">🧾 الإيصال</a></>}</td>
              <td><span className={`badge ${label[r.status]?.[1] || ''}`}>{label[r.status]?.[0] || r.status}</span>{r.note ? <div className="muted" style={{ fontSize: '.75rem' }}>{r.note}</div> : null}
                {(r.flags || []).map((f, i) => <div key={i} style={{ color: 'var(--red, #e05252)', fontSize: '.78rem', marginTop: 4 }}>{f}</div>)}</td>
              <td>{r.status === 'pending' && (
                <div className="item-actions" style={{ marginTop: 0, flexWrap: 'wrap' }}>
                  <AxNumberInput type="number" min="1" style={{ width: 80 }} placeholder={String(r.days || 30)} value={days[r.id] || ''} onChange={(e) => setDays({ ...days, [r.id]: e.target.value })} title="عدد الأيام" />
                  <AxNumberInput type="number" min="0" style={{ width: 90 }} placeholder="المبلغ (ج)" value={amts[r.id] ?? ''} onChange={(e) => setAmts({ ...amts, [r.id]: e.target.value })} title="المبلغ المستلم بالجنيه (لو فاضي بيتاخد من الخطة)" />
                  <AxTextInput type="text" style={{ width: 140 }} placeholder="ملاحظة" value={notes[r.id] || ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                  <button className="btn sm primary" onClick={async () => (await ask('أكدت وصول التحويل؟')) && call('approve_payment', { id: r.id, days: days[r.id] || r.days, amount: amts[r.id], note: notes[r.id] })}>✅ موافقة</button>
                  <button className="btn sm ghost" onClick={() => call('reject_payment', { id: r.id, note: notes[r.id] })}>رفض</button>
                </div>)}</td>
            </tr>
          ))}</tbody>
        </AxTable></div>
      )}
    </AxCard>
  );
}

function UserGrants({ grants, services, call, onProfile }) {
  const [g, setG] = useState({ user_id: '', mode: 'allow', all: true, services: [], days: '', note: '' });
  const toggle = (k) => setG((p) => ({ ...p, services: p.services.includes(k) ? p.services.filter((x) => x !== k) : [...p.services, k] }));
  const title = (k) => (k === '*' ? 'كل الخدمات' : services.find((s) => s.key === k)?.title || k);
  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>صلاحية خاصة لمستخدم</h2>
        <p className="muted" style={{ marginBottom: 10 }}>«سماح» بيخلي المستخدم يستخدم الخدمات المدفوعة (الأوامر والأزرار) في أي سيرفر حتى من غير اشتراك. «منع» بيمنعه منها حتى لو السيرفر مشترك. مش بتأثر على الخدمات التلقائية (الترحيب والسجلات وغيرها).</p>
        <div className="item-grid">
          <div className="field"><label className="lbl">ID المستخدم على ديسكورد</label><AxTextInput type="text" value={g.user_id} onChange={(e) => setG({ ...g, user_id: e.target.value })} /></div>
          <div className="field"><label className="lbl">النوع</label>
            <AxSelect value={g.mode} onChange={(e) => setG({ ...g, mode: e.target.value })}><option value="allow">سماح</option><option value="deny">منع</option></AxSelect></div>
          <div className="field"><label className="lbl">المدة (أيام، فاضي = دايم)</label><AxNumberInput type="number" min="1" value={g.days} onChange={(e) => setG({ ...g, days: e.target.value })} /></div>
          <div className="field"><label className="lbl">ملاحظة</label><AxTextInput type="text" maxLength={120} value={g.note} onChange={(e) => setG({ ...g, note: e.target.value })} /></div>
        </div>
        <div className="row"><b>كل الخدمات المدفوعة</b><label className="switch"><input type="checkbox" checked={g.all} onChange={(e) => setG({ ...g, all: e.target.checked })} /><span /></label></div>
        {!g.all && <div className="chips" style={{ margin: '8px 0' }}>{services.map((s) => (
          <label key={s.key} className={`chip ${g.services.includes(s.key) ? 'on' : ''}`}><input type="checkbox" checked={g.services.includes(s.key)} onChange={() => toggle(s.key)} />{s.icon} {s.title}</label>
        ))}</div>}
        <button className="btn primary" disabled={!g.user_id.trim()} onClick={() => call('grant_user', { ...g, services: g.all ? ['*'] : g.services })}>حفظ</button>
      </AxCard>
      <AxCard className="card">
        <h2>المستخدمين اللي ليهم صلاحية خاصة</h2>
        {!grants.length ? <div className="empty">مفيش.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>المستخدم</th><th>النوع</th><th>الخدمات</th><th>ينتهي</th><th>ملاحظة</th><th /></tr></thead>
            <tbody>{grants.map((u) => (
              <tr key={u.user_id}><td><code>{u.user_id}</code></td>
                <td><span className={`badge ${u.mode === 'allow' ? 'green' : 'red'}`}>{u.mode === 'allow' ? 'سماح' : 'منع'}</span></td>
                <td>{(u.services || []).map(title).join('، ')}</td>
                <td className="muted">{u.expires_at ? new Date(u.expires_at).toLocaleDateString('ar-EG') : 'دايم'}</td>
                <td className="muted">{u.note}</td>
                <td><div className="item-actions" style={{ marginTop: 0, flexWrap: 'wrap' }}>
                  {onProfile && <button className="btn sm ghost" onClick={() => onProfile(u.user_id)}>👤 الملف</button>}
                  <button className="btn sm ghost" onClick={() => call('revoke_user', { user_id: u.user_id })}>حذف</button></div></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}

function Insights({ pays, subs }) {
  const b = bizStats(pays, subs);
  const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');
  if (!b.fresh && !b.renew && !b.soon.length) return null;
  const mx = Math.max(1, ...b.plans.map((x) => x.n));
  return (
    <>
      <div className="grid g2" style={{ marginBottom: 16 }}>
        <AxCard className="card stat"><div className="label">نسبة التجديد</div><div className="value">{b.renewRate}%</div><div className="sub">{b.renew} تجديد · {b.fresh} عميل جديد</div></AxCard>
        <AxCard className="card stat"><div className="label">متوسط الدفعة</div><div className="value">{fmt(b.avg)} ج</div><div className="sub">{b.disc ? `${b.disc} عملية بكود خصم` : 'مفيش خصومات مستخدمة'}</div></AxCard>
      </div>
      <div className="grid g2" style={{ marginBottom: 16 }}>
        <AxCard className="card">
          <h2>أكتر خطة مبيعًا</h2>
          {!b.plans.length ? <div className="empty">مفيش بيانات.</div> : b.plans.map((x) => (
            <div key={x.name} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{x.name}</span><span className="muted">{x.n} عملية · {fmt(x.total)} ج</span></div>
              <div style={{ height: 8, borderRadius: 4, background: 'var(--accent)', width: `${Math.max(4, (x.n / mx) * 100)}%` }} />
            </div>
          ))}
        </AxCard>
        <AxCard className="card">
          <h2>بتنتهي خلال 14 يوم</h2>
          {!b.soon.length ? <div className="empty">مفيش اشتراكات قربت تخلص.</div> : (
            <div className="table-wrap"><AxTable>
              <thead><tr><th>السيرفر</th><th>الخطة</th><th>باقي</th></tr></thead>
              <tbody>{b.soon.map((s) => <tr key={s.guild_id}><td>{s.name || s.guild_id}</td><td>{s.plan}</td><td><span className={`badge ${s.days <= 3 ? 'red' : ''}`}>{s.days} يوم</span></td></tr>)}</tbody>
            </AxTable></div>
          )}
        </AxCard>
      </div>
      {b.months.length > 0 && (
        <AxCard className="card" style={{ marginBottom: 16 }}>
          <h2>عملاء جدد مقابل تجديدات (شهريًا)</h2>
          <div className="table-wrap"><AxTable>
            <thead><tr><th>الشهر</th><th>جدد</th><th>تجديدات</th></tr></thead>
            <tbody>{b.months.map((m) => <tr key={m.month}><td>{m.month}</td><td>{m.fresh}</td><td>{m.renew}</td></tr>)}</tbody>
          </AxTable></div>
        </AxCard>
      )}
    </>
  );
}

function Revenue({ pays, monthly, subs = [] }) {
  const [month, setMonth] = useState('');
  const [status, setStatus] = useState('all');
  const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');
  const approved = pays.filter((x) => x.status === 'approved');
  const total = monthly.reduce((a, m) => a + m.total, 0);
  const cur = monthly[0];
  const monthOf = (d) => (d ? new Date(d).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }).slice(0, 7) : '');
  const rows = pays.filter((x) => x.status !== 'pending' && (status === 'all' || x.status === status) && (!month || monthOf(x.decided_at) === month));
  const sum = rows.filter((x) => x.status === 'approved').reduce((a, x) => a + Number(x.amount_num || 0), 0);
  const max = Math.max(1, ...monthly.map((m) => m.total));
  const label = { approved: ['اتفعّل', 'green'], rejected: ['مرفوض', 'red'] };
  return (
    <>
      <div className="grid g2" style={{ marginBottom: 16 }}>
        <AxCard className="card stat"><div className="label">إجمالي الإيرادات (آخر 12 شهر)</div><div className="value">{fmt(total)} ج</div><div className="sub">{approved.length} عملية مقبولة</div></AxCard>
        <AxCard className="card stat"><div className="label">الشهر الحالي</div><div className="value">{fmt(cur?.total)} ج</div><div className="sub">{cur ? `${cur.month} · ${cur.n} عملية` : 'مفيش عمليات'}</div></AxCard>
      </div>
      <Insights pays={pays} subs={subs} />
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>تقرير الإيرادات الشهري</h2>
        {monthly.length >= 2 && (
          <div style={{ marginBottom: 14 }}>
            <LineChart labels={[...monthly].reverse().map((m) => m.month)}
              series={[{ label: 'الإيراد الشهري (ج)', color: '#d8b45a', values: [...monthly].reverse().map((m) => m.total) }]} />
          </div>
        )}
        {!monthly.length ? <div className="empty">مفيش مدفوعات مقبولة لسه.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>الشهر</th><th>عدد العمليات</th><th>الإيراد (ج)</th><th /></tr></thead>
            <tbody>{monthly.map((m) => (
              <tr key={m.month}><td>{m.month}</td><td>{m.n}</td><td><b>{fmt(m.total)}</b></td>
                <td style={{ width: '40%' }}><div style={{ height: 8, borderRadius: 4, background: 'var(--accent)', width: `${Math.max(3, (m.total / max) * 100)}%` }} /></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
      <AxCard className="card">
        <h2>سجل المدفوعات</h2>
        <div className="item-grid">
          <div className="field"><label className="lbl">الشهر</label>
            <AxSelect value={month} onChange={(e) => setMonth(e.target.value)}><option value="">الكل</option>{monthly.map((m) => <option key={m.month} value={m.month}>{m.month}</option>)}</AxSelect></div>
          <div className="field"><label className="lbl">الحالة</label>
            <AxSelect value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">الكل</option><option value="approved">مقبول</option><option value="rejected">مرفوض</option></AxSelect></div>
        </div>
        <p className="muted" style={{ marginBottom: 10 }}>المجموع المعروض (المقبول): <b>{fmt(sum)} ج</b></p>
        {rows.length > 0 && (
          <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 0, marginBottom: 10 }}>
            <button type="button" className="btn sm ghost" onClick={() => downloadCsv('megz-payments.csv',
              ['#', 'التاريخ', 'السيرفر', 'مقدم الطلب', 'الخطة', 'المبلغ (ج)', 'المرجع', 'الحالة'],
              rows.map((r) => [r.id, r.decided_at ? new Date(r.decided_at).toISOString().slice(0, 10) : '', r.guild_name || r.guild_id, r.user_name || r.user_id, r.plan_name || '', r.amount_num != null ? Number(r.amount_num) : (r.amount_text || ''), r.reference || '', label[r.status]?.[0] || r.status]))}>⬇️ تصدير CSV</button>
            <button type="button" className="btn sm ghost" onClick={() => downloadXlsx('megz-payments.xlsx',
              ['#', 'التاريخ', 'السيرفر', 'مقدم الطلب', 'الخطة', 'المبلغ (ج)', 'المرجع', 'الحالة'],
              rows.map((r) => [r.id, r.decided_at ? new Date(r.decided_at).toISOString().slice(0, 10) : '', r.guild_name || r.guild_id, r.user_name || r.user_id, r.plan_name || '', r.amount_num != null ? Number(r.amount_num) : (r.amount_text || ''), r.reference || '', label[r.status]?.[0] || r.status]))}>⬇️ تصدير Excel</button>
          </div>
        )}
        {!rows.length ? <div className="empty">مفيش سجلات.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>#</th><th>التاريخ</th><th>السيرفر</th><th>مقدّم الطلب</th><th>الخطة</th><th>المبلغ</th><th>المرجع</th><th>الحالة</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td>{r.id}</td><td>{r.decided_at ? new Date(r.decided_at).toLocaleDateString('ar-EG') : ''}</td><td>{r.guild_name || r.guild_id}</td><td>{r.user_name || r.user_id}</td><td>{r.plan_name}</td>
                <td>{r.amount_num != null ? `${fmt(r.amount_num)} ج` : r.amount_text}</td><td>{r.reference}</td>
                <td><span className={`badge ${label[r.status]?.[1] || ''}`}>{label[r.status]?.[0] || r.status}</span></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}

function BotGuilds({ list, call, churn = [] }) {
  const [dmFor, setDmFor] = useState(null);
  const [dmText, setDmText] = useState('');
  const day = 864e5;
  const total = list.reduce((a, g) => a + (g.members || 0), 0);
  const fresh = list.filter((g) => g.first_seen && Date.now() - new Date(g.first_seen).getTime() < 7 * day).length;
  const subscribed = list.filter((g) => g.plan).length;
  const d = (x) => (x ? new Date(x).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
  return (
    <AxCard className="card">
      <h2>السيرفرات اللي البوت فيها ({list.length})</h2>
      <div className="chips" style={{ marginBottom: 12 }}>
        <span className="chip on">إجمالي الأعضاء: {total.toLocaleString()}</span>
        <span className="chip on">جداد آخر 7 أيام: {fresh}</span>
        <span className="chip on">مشتركين: {subscribed}</span>
      </div>
      {list.length > 0 && (
        <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 0, marginBottom: 10 }}>
          <button type="button" className="btn sm ghost" onClick={() => downloadCsv('megz-guilds.csv',
            ['السيرفر', 'ID السيرفر', 'الأعضاء', 'المالك', 'ID المالك', 'الاشتراك', 'ينتهي', 'أول ظهور'],
            list.map((g) => [g.name || '', g.id, g.members ?? '', g.owner_name || '', g.owner_id || '', g.plan || 'مجاني', g.expires_at ? new Date(g.expires_at).toISOString().slice(0, 10) : '', g.first_seen ? new Date(g.first_seen).toISOString().slice(0, 10) : '']))}>⬇️ تصدير CSV</button>
          <button type="button" className="btn sm ghost" onClick={() => downloadXlsx('megz-guilds.xlsx',
            ['السيرفر', 'ID السيرفر', 'الأعضاء', 'المالك', 'ID المالك', 'الاشتراك', 'ينتهي', 'أول ظهور'],
            list.map((g) => [g.name || '', g.id, g.members ?? '', g.owner_name || '', g.owner_id || '', g.plan || 'مجاني', g.expires_at ? new Date(g.expires_at).toISOString().slice(0, 10) : '', g.first_seen ? new Date(g.first_seen).toISOString().slice(0, 10) : '']))}>⬇️ تصدير Excel</button>
        </div>
      )}
      {!list.length ? <div className="empty">البوت مش في أي سيرفر دلوقتي (أو لسه ما بعتش البيانات).</div> : (
        <div className="table-wrap"><AxTable>
          <thead><tr><th>السيرفر</th><th>الأعضاء</th><th>المالك</th><th>الاشتراك</th><th>أول ظهور</th><th></th></tr></thead>
          <tbody>{list.map((g) => (
            <tr key={g.id}>
              <td><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{g.icon ? <img src={g.icon} alt="" width="28" height="28" style={{ borderRadius: 8 }} /> : <span>🏠</span>}<div><b>{g.name}</b><div className="muted" dir="ltr" style={{ fontSize: '.72rem' }}>{g.id}</div></div></div></td>
              <td>{g.members != null ? g.members.toLocaleString() : '—'}</td>
              <td>{g.owner_id ? <>{g.owner_name || '—'}<div className="muted" dir="ltr" style={{ fontSize: '.72rem' }}>{g.owner_id}</div></> : '—'}</td>
              <td>{g.plan ? <span className="badge green">{g.plan}</span> : <span className="muted">مجاني</span>}{g.plan && g.expires_at ? <div className="muted" style={{ fontSize: '.72rem' }}>لحد {new Date(g.expires_at).toLocaleDateString('ar-EG')}</div> : null}</td>
              <td>{d(g.first_seen)}</td>
              <td><div className="item-actions" style={{ marginTop: 0, flexWrap: 'wrap' }}><button className="btn sm ghost" onClick={() => { setDmFor(dmFor === g.id ? null : g.id); setDmText(''); }}>💬 مراسلة المالك</button><button className="btn sm ghost" onClick={async () => (await ask(`⚠️ إخراج البوت من سيرفر «${g.name}»؟\nالبوت هيخرج منه خلال ثواني، وإعدادات السيرفر هتفضل محفوظة لو رجعته. تأكيد؟`)) && call('leave_guild', { guild_id: g.id })}>🚪 إخراج البوت</button></div>
                {dmFor === g.id && (
                  <div style={{ marginTop: 8, minWidth: 220 }}>
                    <AxTextArea rows={3} maxLength={2000} placeholder="اكتب رسالة لمالك السيرفر…" value={dmText} onChange={(e) => setDmText(e.target.value)} style={{ width: '100%' }} />
                    <div className="item-actions" style={{ marginTop: 6, justifyContent: 'flex-start' }}>
                      <button className="btn sm primary" disabled={!dmText.trim()} onClick={async () => { const j = await call('dm_owner', { guild_id: g.id, body: dmText }); if (j) { setDmFor(null); setDmText(''); } }}>إرسال</button>
                      <button className="btn sm ghost" onClick={() => setDmFor(null)}>إلغاء</button>
                    </div>
                  </div>
                )}</td>
            </tr>
          ))}</tbody>
        </AxTable></div>
      )}
      <div className="hint" style={{ marginTop: 10 }}>البيانات من نبض البوت (بتتحدث كل شوية). "أول ظهور" للسيرفرات اللي كانت موجودة قبل التحديث ده = وقت تفعيل الصفحة، وللجداد بعده = وقت دخول البوت فعلًا. المالك بيتجاب من ديسكورد مباشرة (أول 100 سيرفر).</div>
      <h3 style={{ marginTop: 18 }}>سيرفرات سابت البوت</h3>
      {!churn.length ? <div className="empty">مفيش سيرفرات سابت البوت لسه.</div> : (
        <div className="table-wrap"><AxTable>
          <thead><tr><th>السيرفر</th><th>الأعضاء</th><th>ساب إمتى</th></tr></thead>
          <tbody>{churn.map((c) => (
            <tr key={c.id}><td><b>{c.name || '—'}</b><div className="muted" dir="ltr" style={{ fontSize: '.72rem' }}>{c.guild_id}</div></td><td>{c.member_count != null ? Number(c.member_count).toLocaleString() : '—'}</td><td className="muted">{d(c.left_at)}</td></tr>
          ))}</tbody>
        </AxTable></div>
      )}
    </AxCard>
  );
}

// ===== تشغيل البوت: حالة النبض من bot_status (نفس مصدر صفحة /status) + زرار ريستارت =====
function BotOps({ status, call, dbHealth = null, recentErrors = [], role = 'owner' }) {
  const [busy, setBusy] = useState(false);
  const fmtDT = (v) => (v ? new Date(v).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }) : '—');
  const fmtDur = (sec) => {
    if (sec == null || !Number.isFinite(Number(sec))) return '—';
    const s = Math.max(0, Math.floor(Number(sec)));
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    const parts = [];
    if (d) parts.push(`${d.toLocaleString('ar-EG')} يوم`);
    if (h) parts.push(`${h.toLocaleString('ar-EG')} ساعة`);
    if (m || !parts.length) parts.push(`${m.toLocaleString('ar-EG')} دقيقة`);
    return parts.join(' و');
  };
  const sysCards = (
    <>
      <div className="adm-stats" style={{ marginTop: 12, marginBottom: 4 }}>
        <AxCard className="card stat adm-stat"><span><span className="label" style={{ display: 'block' }}>قاعدة البيانات</span><span style={{ display: 'block', marginTop: 4 }}><span className={`badge ${dbHealth?.ok ? 'green' : 'red'}`}>{dbHealth?.ok ? '🟢 شغالة' : '🔴 مش بترد'}</span></span><span className="sub" style={{ display: 'block' }}>{dbHealth?.ms != null ? `زمن الاستعلام ${dbHealth.ms}ms` : '—'}</span></span></AxCard>
        <AxCard className="card stat adm-stat"><span><span className="label" style={{ display: 'block' }}>أخطاء حديثة</span><span className="value" style={{ display: 'block', fontSize: '1.35rem' }}>{recentErrors.length}</span><span className="sub" style={{ display: 'block' }}>آخر {recentErrors.length} خطأ مسجل (بوت + داشبورد)</span></span></AxCard>
      </div>
      <h3 style={{ marginTop: 14 }}>آخر الأخطاء</h3>
      {!recentErrors.length ? <div className="empty">مفيش أخطاء مسجلة 🎉</div> : (
        <div className="table-wrap"><AxTable>
          <thead><tr><th>الوقت</th><th>المصدر</th><th>المكان</th><th>الخطأ</th></tr></thead>
          <tbody>{recentErrors.map((e) => (
            <tr key={e.id}><td className="muted" style={{ whiteSpace: 'nowrap' }}>{fmtDT(e.created_at)}</td>
              <td><span className={`badge ${e.source === 'bot' ? 'red' : ''}`}>{e.source === 'bot' ? '🤖 البوت' : '🌐 الداشبورد'}</span></td>
              <td><code dir="ltr" style={{ fontSize: '.72rem' }}>{e.where_at || '—'}</code></td>
              <td className="muted" style={{ fontSize: '.78rem', maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={e.message || ''}>{String(e.message || '').split('\n')[0]}</td></tr>
          ))}</tbody>
        </AxTable></div>
      )}
    </>
  );
  if (!status) {
    return (
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>🖥️ تشغيل البوت</h2>
        <div className="empty">مفيش بيانات نبض من البوت لسه.</div>
        {sysCards}
      </AxCard>
    );
  }
  const online = status.last_heartbeat && (Date.now() - new Date(status.last_heartbeat).getTime() < 150000);
  const uptimeSec = status.uptime_s != null ? Number(status.uptime_s)
    : (status.started_at ? Math.floor((Date.now() - new Date(status.started_at).getTime()) / 1000) : null);
  async function restart() {
    if (!(await ask('🔄 إعادة تشغيل البوت؟\nالبوت هيقفل نفسه والواتش دوج (megz-service) هيرجّعه تلقائيًا خلال ~15 ثانية. أي عملية شغالة في اللحظة دي هتتقطع.'))) return;
    setBusy(true);
    await call('restart_bot');
    setBusy(false);
  }
  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h2>🖥️ تشغيل البوت</h2>
      <div className="adm-stats" style={{ marginTop: 12, marginBottom: 4 }}>
        <AxCard className="card stat adm-stat"><span><span className="label" style={{ display: 'block' }}>الحالة</span><span style={{ display: 'block', marginTop: 4 }}><span className={`badge ${online ? 'green' : 'red'}`}>{online ? '🟢 متصل' : '🔴 غير متصل'}</span></span><span className="sub" style={{ display: 'block' }}>{status.tag || '—'}</span></span></AxCard>
        <AxCard className="card stat adm-stat"><span><span className="label" style={{ display: 'block' }}>مدة التشغيل</span><span className="value" style={{ display: 'block', fontSize: '1.35rem' }}>{fmtDur(uptimeSec)}</span><span className="sub" style={{ display: 'block' }}>من آخر إقلاع</span></span></AxCard>
        <AxCard className="card stat adm-stat"><span><span className="label" style={{ display: 'block' }}>الذاكرة (RSS)</span><span className="value" style={{ display: 'block', fontSize: '1.35rem' }}>{status.mem_mb != null ? `${Number(status.mem_mb).toLocaleString('ar-EG')} MB` : '—'}</span><span className="sub" style={{ display: 'block' }}>استهلاك عملية البوت</span></span></AxCard>
        <AxCard className="card stat adm-stat"><span><span className="label" style={{ display: 'block' }}>السيرفرات</span><span className="value" style={{ display: 'block', fontSize: '1.35rem' }}>{Number(status.guild_count || 0).toLocaleString('ar-EG')}</span><span className="sub" style={{ display: 'block' }}>Ping: {status.ping != null ? `${Number(status.ping).toLocaleString('ar-EG')}ms` : '—'}</span></span></AxCard>
        <AxCard className="card stat adm-stat"><span><span className="label" style={{ display: 'block' }}>آخر نبض</span><span className="value" style={{ display: 'block', fontSize: '1.05rem' }}>{fmtDT(status.last_heartbeat)}</span><span className="sub" style={{ display: 'block' }}>النبض بيتحدث كل 30 ثانية</span></span></AxCard>
      </div>
      <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 10 }}>
        {role === 'owner' && <button type="button" className="btn sm" disabled={busy} onClick={restart}>{busy ? 'جارٍ الإرسال…' : '🔄 إعادة تشغيل البوت'}</button>}
        <span className="hint">الريستارت بيتنفّذ بأمر من البوت نفسه (خروج نضيف)، والواتش دوج على الجهاز بيرجّعه تلقائيًا.</span>
      </div>
      {sysCards}
    </AxCard>
  );
}

// ===== النسخ الاحتياطي: النسخ المخزنة في backup_exports (الكرون الأسبوعي + إنشاء يدوي) =====
function Backups({ list, call }) {
  const [busy, setBusy] = useState(false);
  const fmtSize = (n) => { const v = Number(n) || 0; return v >= 1048576 ? `${(v / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(v / 1024))} KB`; };
  const latest = list[0];
  const stale = !latest || (Date.now() - new Date(latest.created_at).getTime() > 7 * 864e5);
  async function create() {
    setBusy(true);
    await call('create_backup');
    setBusy(false);
  }
  return (
    <>
      {stale && <div className="msg err" style={{ marginBottom: 12 }}>⚠️ {latest ? 'أحدث نسخة احتياطية مخزنة أقدم من 7 أيام — اعمل نسخة جديدة.' : 'مفيش أي نسخة احتياطية مخزنة لسه — اعمل أول نسخة دلوقتي.'}</div>}
      <AxCard className="card">
        <h2>💾 النسخ الاحتياطي</h2>
        <p className="muted" style={{ marginBottom: 10 }}>نسخ كاملة من قاعدة البيانات (JSON) متخزنة في جدول <code>backup_exports</code> — الكرون الأسبوعي بيعمل واحدة تلقائيًا، وبيتفضل آخر 4 نسخ بس. زرار التنزيل في الإعدادات بيعمل نسخة فورية للتنزيل بس؛ اللي هنا دي النسخ المخزنة نفسها.</p>
        <button type="button" className="btn primary" disabled={busy} onClick={create}>{busy ? 'بنجهّز النسخة…' : '💾 إنشاء نسخة الآن'}</button>
        {!list.length ? <div className="empty" style={{ marginTop: 12 }}>مفيش نسخ مخزنة لسه.</div> : (
          <div className="table-wrap" style={{ marginTop: 14 }}><AxTable>
            <thead><tr><th>التاريخ</th><th>الحجم</th><th /></tr></thead>
            <tbody>{list.map((b) => (
              <tr key={b.id}><td className="muted" style={{ whiteSpace: 'nowrap' }}>{new Date(b.created_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' })}</td>
                <td>{fmtSize(b.size_bytes)}</td>
                <td><a className="btn sm ghost" href={`/api/admin/backups/download?id=${b.id}`}>⬇️ تنزيل</a></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}

// ===== بحث شامل في هيدر اللوحة: مستخدمين / سيرفرات / أكواد / اشتراكات =====

// ===== رسم بياني خطي/مساحي SVG خفيف (من غير مكتبات) =====
// series: [{label, color, values:[numbers]}] — كل سلسلة بتتقيّس على أقصى قيمة فيها
// لو اختلفت المقاييس جدًا (سيرفرات مقابل أعضاء)، والقيم الحقيقية في الـtitle.
function LineChart({ labels = [], series = [], height = 160 }) {
  const W = 720, H = height, P = 28;
  const n = Math.max(...series.map((s) => s.values.length), 0);
  if (n < 2) return <div className="empty">لسه بنجمع بيانات</div>;
  const x = (i) => P + (i / (n - 1)) * (W - P * 2);
  const paths = series.map((s) => {
    const max = Math.max(1, ...s.values);
    const y = (v) => H - P - (v / max) * (H - P * 2);
    const pts = s.values.map((v, i) => [x(i), y(v)]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    return { ...s, pts, line, area: `${line} L${x(n - 1).toFixed(1)},${H - P} L${x(0).toFixed(1)},${H - P} Z` };
  });
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={P} x2={W - P} y1={H - P - f * (H - P * 2)} y2={H - P - f * (H - P * 2)} stroke="rgba(127,127,127,.18)" strokeWidth="1" />
        ))}
        {paths.map((s) => (
          <g key={s.label}>
            <path d={s.area} fill={s.color} opacity="0.14" />
            <path d={s.line} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
            {s.pts.map((p, i) => (
              <circle key={i} cx={p[0]} cy={p[1]} r="3" fill={s.color}>
                <title>{`${labels[i] || ''} · ${s.label}: ${Number(s.values[i] || 0).toLocaleString('ar-EG')}`}</title>
              </circle>
            ))}
          </g>
        ))}
        <text x={P} y={H - 8} fontSize="11" fill="var(--muted)">{labels[0] || ''}</text>
        <text x={W - P} y={H - 8} fontSize="11" fill="var(--muted)" textAnchor="end">{labels[n - 1] || ''}</text>
      </svg>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 4 }}>
        {series.map((s) => (
          <span key={s.label} className="muted" style={{ fontSize: '.82rem' }}>
            <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: s.color, marginInlineEnd: 6 }} />
            {s.label} (آخر قيمة: {Number(s.values[s.values.length - 1] || 0).toLocaleString('ar-EG')})
          </span>
        ))}
      </div>
    </div>
  );
}

// ===== تصدير Excel حقيقي (.xlsx) من غير مكتبات: OOXML + ZIP بطريقة store =====
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  return t;
})();
function crc32(bytes) {
  let c = -1;
  for (let i = 0; i < bytes.length; i++) c = (c >>> 8) ^ CRC_TABLE[(c ^ bytes[i]) & 0xff];
  return (c ^ -1) >>> 0;
}
function zipStore(files) {
  const enc = new TextEncoder();
  const chunks = []; const central = []; let offset = 0;
  for (const [name, text] of files) {
    const data = enc.encode(text); const nameB = enc.encode(name); const crc = crc32(data);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(8, 0, true);
    head.setUint32(14, crc, true); head.setUint32(18, data.length, true); head.setUint32(22, data.length, true);
    head.setUint16(26, nameB.length, true);
    chunks.push(new Uint8Array(head.buffer), nameB, data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
    cen.setUint16(28, nameB.length, true); cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), nameB);
    offset += 30 + nameB.length + data.length;
  }
  const cenSize = central.reduce((a, c) => a + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function downloadXlsx(name, headers, rows) {
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const col = (i) => { let s = ''; i += 1; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const cell = (v, r, c) => {
    const ref = `${col(c)}${r}`;
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  };
  const sheetRows = [headers, ...rows].map((row, r) =>
    `<row r="${r + 1}">${row.map((v, c) => cell(v, r + 1, c)).join('')}</row>`).join('');
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"/></sheetViews><sheetData>${sheetRows}</sheetData></worksheet>`;
  const blob = zipStore([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="البيانات" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml', sheet],
  ]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

// ===== إحصائيات الأوامر (command_usage: آخر 30 يوم + منحنى آخر 14 يوم) =====
function CmdStats({ stats }) {
  const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');
  const top = stats?.top || []; const guilds = stats?.guilds || []; const daily = stats?.daily || [];
  const total = daily.reduce((a, d) => a + d.uses, 0);
  const bar = (label, val, max) => (
    <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
      <span style={{ width: 170, fontSize: '.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      <div style={{ flex: 1, height: 10, borderRadius: 5, background: 'var(--card2, rgba(127,127,127,.15))' }}>
        <div style={{ height: '100%', borderRadius: 5, background: 'var(--accent)', width: `${Math.max(2, (val / max) * 100)}%` }} />
      </div>
      <b style={{ minWidth: 56, textAlign: 'left' }}>{fmt(val)}</b>
    </div>
  );
  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>📊 استخدام الأوامر آخر 14 يوم</h2>
        <p className="muted" style={{ marginBottom: 10 }}>إجمالي الاستخدامات في الفترة: <b>{fmt(total)}</b></p>
        <LineChart labels={daily.map((d) => d.day.slice(5))} series={[{ label: 'استخدامات الأوامر', color: '#d8b45a', values: daily.map((d) => d.uses) }]} />
      </AxCard>
      <div className="adm-ov-grid">
        <AxCard className="card">
          <h2>أكتر أوامر مستخدمة (30 يوم)</h2>
          {!top.length ? <div className="empty">مفيش بيانات استخدام لسه.</div> :
            top.map((c) => bar(c.command, c.uses, Math.max(1, ...top.map((x) => x.uses))))}
        </AxCard>
        <AxCard className="card">
          <h2>أنشط السيرفرات (30 يوم)</h2>
          {!guilds.length ? <div className="empty">مفيش بيانات استخدام لسه.</div> :
            guilds.map((g) => bar(g.guild_name || g.guild_id, g.uses, Math.max(1, ...guilds.map((x) => x.uses))))}
        </AxCard>
      </div>
    </>
  );
}

// ===== ملف مستخدم موحد (مودال): صلاحية + دفعات + اشتراكات + رسائل إدارة =====
// تبويب «النمو والمتابعة»: قمع تجريبي، استرجاع عملاء، تقويم تجديدات + هدف إيراد،
// إجراءات جماعية بشرائح، بحث نصي، ملاحظات CRM، مهام داخلية، سجل استردادات.
function Growth({ extra, monthly = [], call, role = 'owner' }) {
  const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');
  const [seg, setSeg] = useState('expiring3');
  const [segBody, setSegBody] = useState('');
  const [segDays, setSegDays] = useState(7);
  const [goal, setGoal] = useState(extra?.revenueGoal || '');
  const [note, setNote] = useState({ target_type: 'user', target_id: '', body: '' });
  const [task, setTask] = useState({ title: '', due_at: '' });
  const [term, setTerm] = useState('');
  const [results, setResults] = useState(null);
  if (!extra) return <AxCard className="card empty">البيانات دي مش متاحة لصلاحيتك.</AxCard>;
  const { funnel, winback, notes = [], tasks = [], refunds = [], renewals = [] } = extra;
  const curRevenue = monthly[0]?.total || 0;
  const goalNum = Number(extra.revenueGoal) || 0;
  const goalPct = goalNum > 0 ? Math.min(100, Math.round((curRevenue / goalNum) * 100)) : 0;
  // تقويم التجديدات: تجميع حسب اليوم (توقيت القاهرة) لآخر 31 يوم جايين
  const byDay = {};
  for (const r of renewals) {
    const day = new Date(r.expires_at).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
    (byDay[day] ||= []).push(r);
  }
  const days = Object.keys(byDay).sort();
  async function doSearch() {
    if (term.trim().length < 2) return;
    const j = await call('search_text', { q: term.trim() });
    if (j) setResults(j);
  }
  return (
    <>
      {funnel && (
        <AxCard className="card" style={{ marginBottom: 16 }}>
          <h2>🎯 قمع التجريبي ← المدفوع</h2>
          <div className="grid g3">
            <AxCard className="card stat"><div className="label">أكواد تجريبية</div><div className="value">{fmt(funnel.trialCodes)}</div><div className="sub">اتفعّل منها {fmt(funnel.trialUsed)}</div></AxCard>
            <AxCard className="card stat"><div className="label">سيرفرات جرّبت</div><div className="value">{fmt(funnel.trialGuilds)}</div><div className="sub">سيرفرات فريدة</div></AxCard>
            <AxCard className="card stat"><div className="label">اتحوّلوا لمدفوع</div><div className="value">{fmt(funnel.converted)}</div><div className="sub">نسبة التحويل {funnel.rate}%</div></AxCard>
          </div>
          <div style={{ height: 10, borderRadius: 5, background: 'var(--card2, rgba(127,127,127,.15))', marginTop: 12 }}>
            <div style={{ height: '100%', borderRadius: 5, background: 'var(--accent)', width: `${Math.min(100, funnel.rate)}%` }} />
          </div>
        </AxCard>
      )}

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>🔎 بحث في الرسائل وطلبات الدفع</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <AxTextInput type="text" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="كلمة من رسالة شات أو مرجع تحويل أو ملاحظة…" style={{ flex: '1 1 260px' }}
            onKeyDown={(e) => { if (e.key === 'Enter') doSearch(); }} />
          <button type="button" className="btn primary" onClick={doSearch}>بحث</button>
        </div>
        {results && (
          <div style={{ marginTop: 12 }}>
            <h3>💬 رسائل شات ({results.messages.length})</h3>
            {!results.messages.length ? <div className="empty">مفيش نتائج.</div> : results.messages.map((m) => (
              <div key={m.id} style={{ padding: '6px 0', borderBottom: '1px solid rgba(127,127,127,.2)' }}>
                <b>{m.sender === 'admin' ? '👑 الإدارة' : (m.user_name || m.user_id)}</b>
                <span className="muted" style={{ fontSize: '.78rem' }}> · {new Date(m.created_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' })}</span>
                <div style={{ whiteSpace: 'pre-wrap' }}>{m.body}</div>
              </div>
            ))}
            <h3 style={{ marginTop: 14 }}>💳 طلبات دفع ({results.payments.length})</h3>
            {!results.payments.length ? <div className="empty">مفيش نتائج.</div> : (
              <div className="table-wrap"><AxTable>
                <thead><tr><th>#</th><th>السيرفر</th><th>المستخدم</th><th>المرجع</th><th>المبلغ</th><th>الحالة</th></tr></thead>
                <tbody>{results.payments.map((r) => (
                  <tr key={r.id}><td>{r.id}</td><td>{r.guild_name || r.guild_id}</td><td>{r.user_name || '—'}</td><td>{r.reference}</td><td>{r.amount_text}</td><td>{r.status}</td></tr>
                ))}</tbody>
              </AxTable></div>
            )}
          </div>
        )}
      </AxCard>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>📅 تقويم التجديدات (31 يوم جايين){role === 'owner' && ' + هدف الإيراد'}</h2>
        {role === 'owner' && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span>🎯 هدف إيراد الشهر: <b>{goalNum ? `${fmt(goalNum)} ج` : 'مش متحدد'}</b> · الحالي {fmt(curRevenue)} ج{goalNum > 0 && ` (${goalPct}%)`}</span>
              <AxNumberInput type="number" min="0" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="الهدف بالجنيه" style={{ width: 140 }} />
              <button type="button" className="btn sm" onClick={() => call('save_settings', { revenue_goal: String(goal || 0) })}>حفظ الهدف</button>
            </div>
            {goalNum > 0 && (
              <div style={{ height: 12, borderRadius: 6, background: 'var(--card2, rgba(127,127,127,.15))', marginTop: 10 }}>
                <div style={{ height: '100%', borderRadius: 6, background: goalPct >= 100 ? '#4caf7d' : 'var(--accent)', width: `${goalPct}%` }} />
              </div>
            )}
          </div>
        )}
        {!days.length ? <div className="empty">مفيش تجديدات في الـ31 يوم الجايين.</div> : days.map((day) => (
          <div key={day} style={{ marginBottom: 10 }}>
            <b>{new Date(`${day}T12:00:00`).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}</b>
            <span className="badge" style={{ marginInlineStart: 8 }}>{byDay[day].length} تجديد</span>
            <div className="muted" style={{ fontSize: '.85rem', marginTop: 4 }}>
              {byDay[day].map((r) => `${r.guild_name || r.guild_id} (${r.plan_name || '—'})`).join(' · ')}
            </div>
          </div>
        ))}
      </AxCard>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>🧲 استرجاع العملاء (Win-back)</h2>
        <h3>اشتراكات انتهت آخر 90 يوم</h3>
        {!winback?.expired?.length ? <div className="empty">مفيش.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>السيرفر</th><th>الخطة</th><th>انتهى</th><th /></tr></thead>
            <tbody>{winback.expired.map((r) => (
              <tr key={r.guild_id}><td>{r.guild_name || r.guild_id}</td><td>{r.plan_name || '—'}</td>
                <td className="muted">{new Date(r.expires_at).toLocaleDateString('ar-EG')}</td>
                <td>{role === 'owner' && <button type="button" className="btn sm" onClick={async () => {
                  const j = await call('winback_coupon', { guild_id: r.guild_id, percent: 20 });
                  if (j?.code) window.alert(`اتعمل كوبون ${j.code} (خصم 20%، 14 يوم) واتبعت لمالك السيرفر على الخاص.`);
                }}>🎟️ كوبون استرجاع 20%</button>}</td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
        <h3 style={{ marginTop: 14 }}>سيرفرات سابت البوت</h3>
        {!winback?.churned?.length ? <div className="empty">مفيش.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>السيرفر</th><th>الأعضاء</th><th>ساب إمتى</th></tr></thead>
            <tbody>{winback.churned.map((r, i) => (
              <tr key={`${r.guild_id}-${i}`}><td>{r.guild_name || r.guild_id}</td><td>{fmt(r.member_count)}</td>
                <td className="muted">{new Date(r.left_at).toLocaleDateString('ar-EG')}</td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
        <p className="muted" style={{ fontSize: '.82rem' }}>كوبون الاسترجاع بيتبعت لمالك السيرفر على الخاص من البوت (لو البوت لسه في السيرفر).</p>
      </AxCard>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>📣 إجراءات جماعية بشرائح</h2>
        <div className="item-grid">
          <div className="field"><label className="lbl">الشريحة</label>
            <AxSelect value={seg} onChange={(e) => setSeg(e.target.value)}>
              <option value="expiring3">هينتهوا خلال 3 أيام</option>
              <option value="expiring14">هينتهوا خلال 14 يوم</option>
              <option value="expired30">انتهوا آخر 30 يوم</option>
              <option value="free_active">سيرفرات مجانية نشطة</option>
              <option value="paid_active">مشتركين شغالين</option>
            </AxSelect></div>
          <div className="field"><label className="lbl">تمديد (أيام)</label>
            <AxNumberInput type="number" min="1" max="365" value={segDays} onChange={(e) => setSegDays(e.target.value)} /></div>
        </div>
        <div className="field"><label className="lbl">نص رسالة المراسلة (بتروح لمالك كل سيرفر في الشريحة على الخاص)</label>
          <AxTextArea rows={3} maxLength={2000} value={segBody} onChange={(e) => setSegBody(e.target.value)} placeholder="اكتب الرسالة…" style={{ width: '100%' }} /></div>
        {role === 'owner' ? (
        <div className="item-actions" style={{ justifyContent: 'flex-start' }}>
          <button type="button" className="btn primary" disabled={!segBody.trim()} onClick={async () => {
            if (await ask('مراسلة مالكين الشريحة دي كلهم على الخاص؟')) await call('segment_action', { segment: seg, action: 'message', body: segBody.trim() });
          }}>📩 مراسلة الشريحة</button>
          <button type="button" className="btn" disabled={seg === 'free_active'} title={seg === 'free_active' ? 'الشريحة المجانية للمراسلة بس — مفيش اشتراك يتمدد' : ''} onClick={async () => {
            if (await ask(`تمديد اشتراكات الشريحة دي ${segDays} يوم؟`)) await call('segment_action', { segment: seg, action: 'extend', days: Number(segDays) });
          }}>➕ تمديد الشريحة</button>
        </div>) : <p className="muted" style={{ fontSize: '.82rem' }}>الإجراءات الجماعية (مراسلة/تمديد) للمالك بس.</p>}
        <p className="muted" style={{ fontSize: '.82rem' }}>سقف 100 سيرفر في العملية الواحدة، وكل عملية بتتسجل في سجل العمليات. الشريحة المجانية للمراسلة بس.</p>
      </AxCard>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <AxCard className="card">
          <h2>📌 مهام داخلية</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <AxTextInput type="text" value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} placeholder="مهمة جديدة…" maxLength={300} style={{ flex: '1 1 180px' }} />
            <input type="datetime-local" value={task.due_at} onChange={(e) => setTask({ ...task, due_at: e.target.value })} title="معاد التذكير" />
            <button type="button" className="btn sm primary" disabled={!task.title.trim()} onClick={async () => {
              const j = await call('add_task', { title: task.title.trim(), due_at: task.due_at || null });
              if (j) setTask({ title: '', due_at: '' });
            }}>إضافة</button>
          </div>
          {!tasks.length ? <div className="empty">مفيش مهام.</div> : tasks.map((t) => {
            const overdue = !t.done && t.due_at && new Date(t.due_at).getTime() < Date.now();
            return (
              <div key={t.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 0', borderBottom: '1px solid rgba(127,127,127,.2)' }}>
                <AxCheckbox type="checkbox" checked={!!t.done} onChange={() => call('toggle_task', { id: t.id })} />
                <span style={{ flex: 1, textDecoration: t.done ? 'line-through' : 'none', opacity: t.done ? .6 : 1 }}>
                  {t.title}
                  {t.due_at && <span className="muted" style={{ fontSize: '.78rem' }}> · ⏰ {new Date(t.due_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' })}{overdue ? ' (عدّى معادها!)' : ''}</span>}
                </span>
                <button type="button" className="btn sm ghost" onClick={() => call('delete_task', { id: t.id })}>حذف</button>
              </div>
            );
          })}
        </AxCard>
        <AxCard className="card">
          <h2>🗒️ ملاحظات CRM</h2>
          <div className="item-grid">
            <div className="field"><label className="lbl">النوع</label>
              <AxSelect value={note.target_type} onChange={(e) => setNote({ ...note, target_type: e.target.value })}>
                <option value="user">مستخدم</option><option value="guild">سيرفر</option>
              </AxSelect></div>
            <div className="field"><label className="lbl">Discord ID</label>
              <AxTextInput type="text" value={note.target_id} onChange={(e) => setNote({ ...note, target_id: e.target.value })} /></div>
          </div>
          <div className="field"><label className="lbl">الملاحظة</label>
            <AxTextArea rows={2} maxLength={1000} value={note.body} onChange={(e) => setNote({ ...note, body: e.target.value })} placeholder="وعدته بخصم، عنده مشكلة متكررة…" style={{ width: '100%' }} /></div>
          <button type="button" className="btn sm primary" disabled={!note.target_id.trim() || !note.body.trim()} onClick={async () => {
            const j = await call('add_note', note);
            if (j) setNote({ ...note, body: '' });
          }}>حفظ الملاحظة</button>
          <div style={{ marginTop: 12 }}>
            {!notes.length ? <div className="empty">مفيش ملاحظات.</div> : notes.map((n) => (
              <div key={n.id} style={{ padding: '6px 0', borderBottom: '1px solid rgba(127,127,127,.2)' }}>
                <span className="badge">{n.target_type === 'guild' ? 'سيرفر' : 'مستخدم'} {n.target_id}</span>
                <span className="muted" style={{ fontSize: '.78rem' }}> · {n.author_name || ''} · {new Date(n.created_at).toLocaleDateString('ar-EG')}</span>
                <div style={{ whiteSpace: 'pre-wrap' }}>{n.body}</div>
                <button type="button" className="btn sm ghost" onClick={() => call('delete_note', { id: n.id })}>حذف</button>
              </div>
            ))}
          </div>
        </AxCard>
      </div>

      {role === 'owner' && (
        <AxCard className="card">
          <h2>↩️ سجل الاستردادات</h2>
          {!refunds.length ? <div className="empty">مفيش استردادات مسجلة. الاسترداد بيتم من تبويب «الاشتراكات» بزر «استرداد».</div> : (
            <div className="table-wrap"><AxTable>
              <thead><tr><th>التاريخ</th><th>السيرفر</th><th>الخطة</th><th>أيام متبقية</th><th>المبلغ</th><th>السبب</th><th>بواسطة</th></tr></thead>
              <tbody>{refunds.map((r) => (
                <tr key={r.id}><td className="muted">{new Date(r.created_at).toLocaleDateString('ar-EG')}</td>
                  <td>{r.guild_name || r.guild_id}</td><td>{r.plan_name || '—'}</td><td>{r.remaining_days}</td>
                  <td>{fmt(r.amount)} ج</td><td>{r.reason}</td><td>{r.actor_name || '—'}</td></tr>
              ))}</tbody>
            </AxTable></div>
          )}
        </AxCard>
      )}
    </>
  );
}

function UserProfileModal({ userId, onClose }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/admin/user-profile?user_id=${userId}`, { cache: 'no-store' })
      .then(async (r) => { const j = await r.json().catch(() => ({})); if (!live) return; if (r.ok) setData(j); else setErr(j.error || 'حصل خطأ'); })
      .catch(() => { if (live) setErr('حصل خطأ في الاتصال'); });
    return () => { live = false; };
  }, [userId]);
  const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');
  const d = (x) => (x ? new Date(x).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo' }) : '—');
  const label = { pending: ['بانتظار المراجعة', ''], approved: ['اتفعّل', 'green'], rejected: ['مرفوض', 'red'] };
  return (
    <div role="dialog" aria-modal="true" onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', zIndex: 60, display: 'grid', placeItems: 'center', padding: 16 }}>
      <AxCard className="card" onClick={(e) => e.stopPropagation()}
        style={{ width: 'min(760px, 100%)', maxHeight: '88vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <h2 style={{ margin: 0 }}>👤 ملف المستخدم</h2>
          <button type="button" className="btn sm ghost" onClick={onClose}>✕ إغلاق</button>
        </div>
        {err && <div className="msg err" style={{ marginTop: 12 }}>{err}</div>}
        {!data && !err && <div className="empty" style={{ marginTop: 12 }}>بيحمّل…</div>}
        {data && (
          <>
            <p style={{ marginTop: 10 }}><b>{data.user.name || '—'}</b> <span className="muted" dir="ltr">({data.user.user_id})</span>
              {data.user.first_seen && <span className="muted"> · أول ظهور {d(data.user.first_seen)} · آخر ظهور {d(data.user.last_seen)}</span>}</p>
            <h3 style={{ marginTop: 16 }}>الصلاحية الخاصة</h3>
            {!data.grant ? <div className="empty">مفيش صلاحية خاصة.</div> : (
              <p><span className={`badge ${data.grant.mode === 'allow' ? 'green' : 'red'}`}>{data.grant.mode === 'allow' ? 'سماح' : 'منع'}</span>
                {' '}{(data.grant.services || []).join('، ')} · ينتهي: {data.grant.expires_at ? d(data.grant.expires_at) : 'دايم'}
                {data.grant.note ? ` · ${data.grant.note}` : ''}</p>
            )}
            <h3 style={{ marginTop: 16 }}>اشتراكات سيرفراته</h3>
            {!data.subscriptions.length ? <div className="empty">مفيش اشتراكات مرتبطة بدفعاته.</div> : (
              <div className="table-wrap"><AxTable>
                <thead><tr><th>السيرفر</th><th>الخطة</th><th>ينتهي</th><th>الحالة</th></tr></thead>
                <tbody>{data.subscriptions.map((s) => (
                  <tr key={s.guild_id}><td>{s.guild_name || s.guild_id}</td><td>{s.plan_name || '—'}</td><td>{d(s.expires_at)}</td>
                    <td>{s.suspended_at ? <span className="badge red">موقوف مؤقتًا</span> : <span className="badge green">شغال</span>}</td></tr>
                ))}</tbody>
              </AxTable></div>
            )}
            <h3 style={{ marginTop: 16 }}>طلبات الدفع</h3>
            {!data.payments.length ? <div className="empty">مفيش طلبات دفع.</div> : (
              <div className="table-wrap"><AxTable>
                <thead><tr><th>#</th><th>التاريخ</th><th>السيرفر</th><th>الخطة</th><th>المبلغ</th><th>الحالة</th></tr></thead>
                <tbody>{data.payments.map((r) => (
                  <tr key={r.id}><td>{r.id}</td><td>{d(r.created_at)}</td><td>{r.guild_name || r.guild_id}</td><td>{r.plan_name || '—'}</td>
                    <td>{r.amount_num != null ? `${fmt(r.amount_num)} ج` : (r.amount_text || '—')}</td>
                    <td><span className={`badge ${label[r.status]?.[1] || ''}`}>{label[r.status]?.[0] || r.status}</span></td></tr>
                ))}</tbody>
              </AxTable></div>
            )}
            <h3 style={{ marginTop: 16 }}>آخر رسائل الإدارة</h3>
            {!data.messages.length ? <div className="empty">مفيش رسائل.</div> : data.messages.map((m, i) => (
              <div key={i} style={{ border: '1px solid rgba(127,127,127,.25)', borderRadius: 10, padding: '8px 10px', marginBottom: 6 }}>
                <div className="muted" style={{ fontSize: '.75rem' }}>{m.sender === 'admin' ? '👑 الإدارة' : 'المستخدم'} · {d(m.created_at)}</div>
                <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.body}</div>
              </div>
            ))}
          </>
        )}
      </AxCard>
    </div>
  );
}

function AdminSearch({ go, onUser }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const timer = useRef(null);
  const box = useRef(null);
  const inputRef = useRef(null);
  useEffect(() => {
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', off);
    // Ctrl+K / Cmd+K: فتح البحث من أي مكان في اللوحة
    const hot = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        if (res) setOpen(true);
      }
    };
    document.addEventListener('keydown', hot);
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', hot); };
  }, [res]);
  function onChange(e) {
    const v = e.target.value;
    setQ(v);
    clearTimeout(timer.current);
    if (v.trim().length < 2) { setRes(null); setOpen(false); return; }
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/admin/search?q=${encodeURIComponent(v.trim())}`);
        const j = await r.json().catch(() => null);
        if (r.ok && j) { setRes(j); setOpen(true); setSel(0); }
      } catch { /* تجاهل: البحث بيتجدد مع الكتابة */ }
    }, 250);
  }
  function pick(it) { setOpen(false); setQ(''); setRes(null); if (it.userId) { if (onUser) onUser(it.userId); } else go(it.tab); }
  // قائمة مسطحة للتنقل بالكيبورد (أسهم + Enter)
  const flat = !res ? [] : [
    ...res.users.map((u) => ({ tab: 'users', userId: u.id, group: '👤 المستخدمين', main: u.name || '—', sub: u.id, mono: true })),
    ...res.guilds.map((g) => ({ tab: 'guilds', group: '🌐 السيرفرات', main: g.name || '—', sub: g.members != null ? `${Number(g.members).toLocaleString('ar-EG')} عضو` : '' })),
    ...res.codes.map((c) => ({ tab: 'codes', group: '🎟️ الأكواد', main: c.code, mono: true, sub: `${c.plan_name} · ${c.days} يوم${c.used_by_guild ? ' · مستخدم' : ''}` })),
    ...res.subs.map((s) => ({ tab: 'subs', group: '✨ الاشتراكات', main: s.guild_name || s.guild_id, sub: `${s.plan_name}${s.expires_at ? ` · لحد ${new Date(s.expires_at).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo' })}` : ''}` })),
  ];
  function onKey(e) {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (!open || !flat.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((v) => (v + 1) % flat.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((v) => (v - 1 + flat.length) % flat.length); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(flat[sel]); }
  }
  let lastGroup = null;
  return (
    <div className="adm-search" ref={box}>
      <AxTextInput ref={inputRef} type="search" value={q} onChange={onChange} placeholder="🔎 بحث سريع… (Ctrl+K)" aria-label="بحث شامل في اللوحة"
        onFocus={() => { if (res) setOpen(true); }}
        onKeyDown={onKey} />
      {open && res && (
        <div className="adm-search-pop">
          {flat.length === 0 && <div className="empty" style={{ padding: '10px 12px' }}>مفيش نتائج مطابقة.</div>}
          {flat.map((it, i) => {
            const head = it.group !== lastGroup ? it.group : null;
            lastGroup = it.group;
            return (
              <div key={`${it.tab}-${i}`}>
                {head && <div className="adm-search-group">{head}</div>}
                <button type="button" className="adm-search-item" style={i === sel ? { background: 'var(--tint, rgba(212,175,55,.14))' } : undefined}
                  onMouseEnter={() => setSel(i)} onClick={() => pick(it)}>
                  {it.mono ? <code dir="ltr">{it.main}</code> : <span>{it.main}</span>}
                  <span className="muted" style={{ fontSize: '.75rem' }}>{it.sub}</span>
                </button>
              </div>
            );
          })}
          {flat.length > 0 && <div className="hint" style={{ padding: '6px 10px' }}>↑↓ للتنقل · Enter للفتح · Esc للإغلاق</div>}
        </div>
      )}
    </div>
  );
}
