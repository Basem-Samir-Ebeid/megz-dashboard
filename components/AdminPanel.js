'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

const TABS = [['plans', '💳 الخطط'], ['services', '🔒 الخدمات'], ['subs', '👥 الاشتراكات'], ['codes', '🎟️ الأكواد'], ['settings', '⚙️ الإعدادات']];

export default function AdminPanel({ plans, services, platform, subs, codes, guilds }) {
  const router = useRouter();
  const [tab, setTab] = useState('plans');
  const [msg, setMsg] = useState(null);
  const [newCodes, setNewCodes] = useState([]);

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
      <nav className="tabs">{TABS.map(([k, l]) => <button key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button>)}</nav>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginBottom: 12 }}>{msg.t}</div>}
      {tab === 'plans' && <Plans plans={plans} services={services} call={call} />}
      {tab === 'services' && <Services services={services} platform={platform} call={call} />}
      {tab === 'subs' && <Subs subs={subs} plans={plans} guilds={guilds} call={call} />}
      {tab === 'codes' && <Codes codes={codes} plans={plans} call={call} newCodes={newCodes} setNewCodes={setNewCodes} />}
      {tab === 'settings' && <Settings platform={platform} call={call} />}
    </>
  );
}

function Plans({ plans, services, call }) {
  const blank = { name: '', description: '', price: '', duration_days: 30, features: ['*'], sort: 0, active: true };
  return (
    <div className="grid g2">
      {[...plans, blank].map((p) => <PlanCard key={p.id || 'new'} plan={p} services={services} call={call} />)}
    </div>
  );
}

function PlanCard({ plan, services, call }) {
  const [f, setF] = useState({ ...plan, features: plan.features || [] });
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const all = f.features.includes('*');
  const toggle = (k) => set('features')(f.features.includes(k) ? f.features.filter((x) => x !== k) : [...f.features.filter((x) => x !== '*'), k]);
  return (
    <div className="card">
      <h2>{plan.id ? `خطة #${plan.id}` : '➕ خطة جديدة'}</h2>
      <div className="field"><label className="lbl">اسم الخطة</label><input type="text" value={f.name} onChange={(e) => set('name')(e.target.value)} /></div>
      <div className="field"><label className="lbl">الوصف</label><input type="text" value={f.description} onChange={(e) => set('description')(e.target.value)} /></div>
      <div className="item-grid">
        <div className="field"><label className="lbl">السعر (نص حر)</label><input type="text" placeholder="مثال: 5$ / شهر" value={f.price} onChange={(e) => set('price')(e.target.value)} /></div>
        <div className="field"><label className="lbl">المدة الافتراضية (أيام)</label><input type="number" min="1" value={f.duration_days} onChange={(e) => set('duration_days')(e.target.value)} /></div>
      </div>
      <div className="row"><b>تشمل كل الخدمات المدفوعة</b><label className="switch"><input type="checkbox" checked={all} onChange={(e) => set('features')(e.target.checked ? ['*'] : [])} /><span /></label></div>
      {!all && (
        <div className="field"><label className="lbl">الخدمات المشمولة</label>
          <div className="chips">{services.map((s) => (
            <label key={s.key} className={`chip ${f.features.includes(s.key) ? 'on' : ''}`}><input type="checkbox" checked={f.features.includes(s.key)} onChange={() => toggle(s.key)} />{s.icon} {s.title}</label>
          ))}</div></div>
      )}
      <div className="row"><b>الخطة ظاهرة للمستخدمين</b><label className="switch"><input type="checkbox" checked={f.active !== false} onChange={(e) => set('active')(e.target.checked)} /><span /></label></div>
      <div className="item-actions" style={{ justifyContent: 'flex-start' }}>
        <button className="btn primary sm" onClick={() => call('save_plan', f)}>{plan.id ? 'حفظ' : 'إضافة'}</button>
        {plan.id && <button className="btn sm ghost" onClick={() => confirm('تحذف الخطة وكل الاشتراكات عليها؟') && call('delete_plan', { id: plan.id })}>🗑️ حذف</button>}
      </div>
    </div>
  );
}

function Services({ services, platform, call }) {
  const [prem, setPrem] = useState(platform.premium_services || []);
  const [allPrem, setAllPrem] = useState(!!platform.all_premium);
  const toggle = (k) => setPrem((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  return (
    <div className="card">
      <h2>إيه اللي بإشتراك وإيه المجاني؟</h2>
      <div className="row">
        <div><b>كل الخدمات بإشتراك</b><div className="hint muted" style={{ fontSize: '.8rem' }}>لو شغّلتها، كل الخدمات بتتقفل لغير المشتركين بغض النظر عن الاختيارات تحت.</div></div>
        <label className="switch"><input type="checkbox" checked={allPrem} onChange={(e) => setAllPrem(e.target.checked)} /><span /></label>
      </div>
      <div className="table-wrap"><table>
        <thead><tr><th>الخدمة</th><th style={{ textAlign: 'center' }}>بإشتراك 👑</th></tr></thead>
        <tbody>{services.map((s) => (
          <tr key={s.key}><td>{s.icon} {s.title}</td>
            <td style={{ textAlign: 'center' }}><label className="switch" style={{ display: 'inline-block' }}>
              <input type="checkbox" checked={allPrem || prem.includes(s.key)} disabled={allPrem} onChange={() => toggle(s.key)} /><span />
            </label></td></tr>
        ))}</tbody>
      </table></div>
      <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 12 }}>
        <button className="btn primary" onClick={() => call('save_services', { premium_services: prem, all_premium: allPrem })}>حفظ</button>
        <span className="muted" style={{ fontSize: '.85rem' }}>التغيير بيتطبق على البوت خلال 30 ثانية.</span>
      </div>
    </div>
  );
}

function Subs({ subs, plans, guilds, call }) {
  const [g, setG] = useState({ guild_id: '', plan_id: plans[0]?.id || '', days: 30 });
  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <h2>منح اشتراك لسيرفر</h2>
        <div className="item-grid">
          <div className="field"><label className="lbl">السيرفر</label>
            <select value={g.guild_id} onChange={(e) => setG({ ...g, guild_id: e.target.value })}>
              <option value="">اختار سيرفر…</option>
              {guilds.map((x) => <option key={x.guild_id} value={x.guild_id}>{x.name}</option>)}
            </select></div>
          <div className="field"><label className="lbl">أو ID سيرفر</label><input type="text" value={g.guild_id} onChange={(e) => setG({ ...g, guild_id: e.target.value })} /></div>
          <div className="field"><label className="lbl">الخطة</label>
            <select value={g.plan_id} onChange={(e) => setG({ ...g, plan_id: e.target.value })}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div className="field"><label className="lbl">المدة (أيام)</label><input type="number" min="1" value={g.days} onChange={(e) => setG({ ...g, days: e.target.value })} /></div>
        </div>
        <button className="btn primary" onClick={() => call('grant', g)}>منح الاشتراك</button>
      </div>
      <div className="card">
        <h2>الاشتراكات الشغالة</h2>
        {!subs.length ? <div className="empty">مفيش اشتراكات.</div> : (
          <div className="table-wrap"><table>
            <thead><tr><th>السيرفر</th><th>الخطة</th><th>ينتهي</th><th /></tr></thead>
            <tbody>{subs.map((s) => (
              <tr key={s.guild_id}><td>{s.guild_name || s.guild_id}</td><td>{s.plan_name}</td>
                <td className="muted">{new Date(s.expires_at).toLocaleDateString('ar-EG')}</td>
                <td><button className="btn sm ghost" onClick={() => call('revoke', { guild_id: s.guild_id })}>إلغاء</button></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}

function Codes({ codes, plans, call, newCodes, setNewCodes }) {
  const [g, setG] = useState({ plan_id: plans[0]?.id || '', days: 30, count: 5 });
  async function gen() { const j = await call('gen_codes', g); if (j?.codes) setNewCodes(j.codes); }
  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <h2>إنشاء أكواد اشتراك</h2>
        <div className="item-grid">
          <div className="field"><label className="lbl">الخطة</label>
            <select value={g.plan_id} onChange={(e) => setG({ ...g, plan_id: e.target.value })}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div className="field"><label className="lbl">المدة (أيام)</label><input type="number" min="1" value={g.days} onChange={(e) => setG({ ...g, days: e.target.value })} /></div>
          <div className="field"><label className="lbl">عدد الأكواد (حتى 50)</label><input type="number" min="1" max="50" value={g.count} onChange={(e) => setG({ ...g, count: e.target.value })} /></div>
        </div>
        <button className="btn primary" onClick={gen}>إنشاء</button>
        {newCodes.length > 0 && <textarea readOnly style={{ marginTop: 12 }} value={newCodes.join('\n')} onFocus={(e) => e.target.select()} />}
      </div>
      <div className="card">
        <h2>آخر الأكواد</h2>
        {!codes.length ? <div className="empty">مفيش أكواد.</div> : (
          <div className="table-wrap"><table>
            <thead><tr><th>الكود</th><th>الخطة</th><th>الأيام</th><th>الحالة</th><th /></tr></thead>
            <tbody>{codes.map((c) => (
              <tr key={c.code}><td><code>{c.code}</code></td><td>{c.plan_name}</td><td>{c.days}</td>
                <td><span className={`badge ${c.used_by_guild ? '' : 'green'}`}>{c.used_by_guild ? 'مستخدم' : 'متاح'}</span></td>
                <td><button className="btn sm ghost" onClick={() => call('delete_code', { code: c.code })}>🗑️</button></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}

function Settings({ platform, call }) {
  const [f, setF] = useState({ contact_link: platform.contact_link || '', contact_text: platform.contact_text || '' });
  return (
    <div className="card">
      <h2>طريقة الاشتراك للمستخدمين</h2>
      <div className="field"><label className="lbl">رابط التواصل / الدفع</label>
        <input type="text" placeholder="https://discord.gg/... أو رابط واتساب" value={f.contact_link} onChange={(e) => setF({ ...f, contact_link: e.target.value })} />
        <div className="hint">بيظهر كزر «اشترك الآن» في صفحة الاشتراك.</div></div>
      <div className="field"><label className="lbl">نص تحت الزر</label>
        <input type="text" placeholder="تواصل معنا وهنفعّل اشتراكك فورًا" value={f.contact_text} onChange={(e) => setF({ ...f, contact_text: e.target.value })} /></div>
      <button className="btn primary" onClick={() => call('save_settings', f)}>حفظ</button>
    </div>
  );
}
