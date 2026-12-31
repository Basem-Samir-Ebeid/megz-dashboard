'use client';
import { AxNumberInput, AxSelect, AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useState } from 'react';
import { ask } from './Dialog';

const EMPTY = { id: null, name: '', description: '', price: 500, kind: 'role', role_id: '', duration_days: 0, stock: '', max_per_user: 0, active: true };
const ST = { done: 'تم', pending: 'محتاج تسليم', active: 'شغال', expired: 'انتهى', failed: 'فشل' };

export default function ShopAdmin({ guildId, channels, roles }) {
  const [f, setF] = useState({ ...EMPTY, role_id: (roles.find((r) => !r.risky) || {}).id || '' });
  const [data, setData] = useState({ items: [], purchases: [], log_channel: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const api = `/api/guilds/${guildId}/shop`;
  const roleName = (id) => roles.find((r) => r.id === id)?.name || id;

  async function load() { try { const r = await fetch(api); const j = await r.json(); if (r.ok) setData(j); } catch {} }
  useEffect(() => { load(); }, []);

  async function post(body, okText) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: okText || 'تم ✅' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) { await load(); return true; }
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false); return false;
  }
  async function save() { if (await post({ action: 'save', ...f }, 'اتحفظ ✅')) setF({ ...EMPTY, role_id: (roles.find((r) => !r.risky) || {}).id || '' }); setBusy(false); }
  const edit = (i) => { setF({ id: i.id, name: i.name, description: i.description || '', price: i.price, kind: i.kind, role_id: i.role_id || (roles.find((r) => !r.risky) || {}).id || '', duration_days: i.duration_days, stock: i.stock < 0 ? '' : i.stock, max_per_user: i.max_per_user, active: i.active }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const link = typeof window !== 'undefined' ? `${window.location.origin}/shop/${guildId}` : '';

  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>{f.id ? `تعديل العرض #${f.id}` : 'إضافة عرض'}</h2>
        <div className="item-grid">
          <div className="field"><label className="lbl">الاسم</label><AxTextInput type="text" maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div className="field"><label className="lbl">السعر (نقاط)</label><AxNumberInput type="number" min="1" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></div>
          <div className="field"><label className="lbl">النوع</label>
            <AxSelect value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="role">رتبة (بتتدّي أوتوماتيك)</option><option value="perk">ميزة (تسليم يدوي)</option></AxSelect></div>
          {f.kind === 'role' && <div className="field"><label className="lbl">الرتبة</label>
            <AxSelect value={f.role_id} onChange={(e) => setF({ ...f, role_id: e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id} disabled={r.risky && r.id !== f.role_id}>{r.risky ? `⛔ ${r.name} (صلاحيات إدارية)` : r.name}</option>)}</AxSelect></div>}
          {f.kind === 'role' && <div className="field"><label className="lbl">المدة بالأيام (0 = دائمة)</label><AxNumberInput type="number" min="0" value={f.duration_days} onChange={(e) => setF({ ...f, duration_days: e.target.value })} /></div>}
          <div className="field"><label className="lbl">الكمية (فاضي = غير محدود)</label><AxNumberInput type="number" min="0" value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} /></div>
          <div className="field"><label className="lbl">أقصى شراء لكل عضو (0 = بلا حد)</label><AxNumberInput type="number" min="0" value={f.max_per_user} onChange={(e) => setF({ ...f, max_per_user: e.target.value })} /></div>
          <div className="field"><label className="lbl">الوصف</label><AxTextInput type="text" maxLength={200} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        </div>
        <div className="hint">لازم رتبة البوت تكون أعلى من الرتبة المباعة. الصرف مش بيقلل مستوى العضو، النقاط = إجمالي XP اللي كسبه ناقص اللي صرفه.</div>
        <div className="item-actions">
          <button className="btn primary" disabled={busy || !f.name || (f.kind === 'role' && !f.role_id)} onClick={save}>{f.id ? 'حفظ التعديل' : 'إضافة'}</button>
          {f.id && <button className="btn ghost" onClick={() => setF({ ...EMPTY, role_id: (roles.find((r) => !r.risky) || {}).id || '' })}>إلغاء التعديل</button>}
        </div>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
      </AxCard>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>العروض</h2>
        {!data.items.length ? <div className="empty">مفيش عروض لسه.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>#</th><th>الاسم</th><th>السعر</th><th>النوع</th><th>الكمية</th><th>الحالة</th><th /></tr></thead>
            <tbody>{data.items.map((i) => (
              <tr key={i.id}><td>{i.id}</td><td>{i.name}<div className="muted" style={{ fontSize: '.75rem' }}>{i.description}</div></td><td>{i.price.toLocaleString()}</td>
                <td>{i.kind === 'role' ? `رتبة: ${roleName(i.role_id)}${i.duration_days ? ` · ${i.duration_days}ي` : ''}` : 'ميزة'}</td>
                <td>{i.stock < 0 ? '∞' : i.stock}</td><td><span className={`badge ${i.active ? 'green' : ''}`}>{i.active ? 'شغال' : 'متوقف'}</span></td>
                <td><div className="item-actions" style={{ marginTop: 0 }}>
                  <button className="btn sm" onClick={() => edit(i)}>تعديل</button>
                  <button className="btn sm ghost" disabled={busy} onClick={() => post({ action: 'toggle', id: i.id }).then(() => setBusy(false))}>{i.active ? 'إيقاف' : 'تشغيل'}</button>
                  <button className="btn sm ghost" disabled={busy} onClick={async () => (await ask('حذف العرض؟')) && post({ action: 'delete', id: i.id }).then(() => setBusy(false))}>حذف</button>
                </div></td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>الإعدادات والرابط</h2>
        <div className="field"><label className="lbl">روم إشعارات المشتريات (اختياري)</label>
          <AxSelect value={data.log_channel} onChange={(e) => setData({ ...data, log_channel: e.target.value })}><option value="">بدون</option>{channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}</AxSelect></div>
        <button className="btn" disabled={busy} onClick={() => post({ action: 'settings', log_channel: data.log_channel }).then(() => setBusy(false))}>حفظ</button>
        <div className="hint" style={{ marginTop: 10 }}>صفحة الشراء للأعضاء (من الموقع): <b dir="ltr">{link}</b><br />ومن ديسكورد: <b>/shop list</b> و <b>/shop buy</b> و <b>/points</b></div>
      </AxCard>

      <AxCard className="card">
        <h2>آخر المشتريات</h2>
        {!data.purchases.length ? <div className="empty">لسه مفيش مشتريات.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>#</th><th>العضو</th><th>العرض</th><th>السعر</th><th>الحالة</th><th>المصدر</th><th /></tr></thead>
            <tbody>{data.purchases.map((p) => (
              <tr key={p.id}><td>{p.id}</td><td dir="ltr">{p.user_id}</td><td>{p.item_name}</td><td>{p.price}</td>
                <td>{ST[p.status] || p.status}{p.expires_at && p.status === 'active' ? <div className="muted" style={{ fontSize: '.75rem' }}>{new Date(p.expires_at).toLocaleDateString('ar-EG')}</div> : null}</td>
                <td>{p.source === 'web' ? 'الموقع' : 'ديسكورد'}</td>
                <td>{p.status === 'pending' && <button className="btn sm primary" disabled={busy} onClick={() => post({ action: 'deliver', id: p.id }).then(() => setBusy(false))}>تم التسليم</button>}</td></tr>
            ))}</tbody>
          </AxTable></div>
        )}
      </AxCard>
    </>
  );
}
