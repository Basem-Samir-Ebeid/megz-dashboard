'use client';
import { AxCheckbox, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useCallback, useEffect, useState } from 'react';

// إضافة قوالب سيرفرات بكود قالب Discord من لوحة الأدمن.
// المعاينة بتتجاب من ديسكورد سيرفر-سايد، والحفظ بيعيد الجلب — الواجهة مش مصدر بيانات.
export default function AdminTemplates({ initial }) {
  const [rows, setRows] = useState(initial || []);
  const [code, setCode] = useState('');
  const [premium, setPremium] = useState(false);
  const [icon, setIcon] = useState('🧩');
  const [cat, setCat] = useState('مضافة');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/templates').then((x) => x.json()).catch(() => ({}));
    if (r.templates) setRows(r.templates);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function call(body) {
    const r = await fetch('/api/admin/templates', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then((x) => x.json()).catch(() => ({}));
    return r;
  }

  async function doPreview() {
    if (!code.trim()) { setMsg('الصق كود القالب أو رابط discord.new/... الأول.'); return; }
    setBusy('preview'); setMsg(''); setPreview(null);
    const r = await call({ op: 'preview', code });
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشلت المعاينة'); return; }
    setPreview(r);
  }

  async function doAdd() {
    setBusy('add'); setMsg('');
    const r = await call({ op: 'add', code, premium, icon, cat });
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشلت الإضافة'); return; }
    setMsg(`✅ اتضاف قالب «${r.title}» وبقى ظاهر في قائمة القوالب.`);
    setPreview(null); setCode('');
    load();
  }

  async function doToggle(row) {
    setBusy(`t${row.id}`);
    const r = await call({ op: 'toggle', id: row.id });
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشل التبديل'); return; }
    load();
  }

  async function doDelete(row) {
    if (!window.confirm(`حذف قالب «${row.title}» نهائيًا من القائمة؟`)) return;
    setBusy(`d${row.id}`);
    const r = await call({ op: 'delete', id: row.id });
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشل الحذف'); return; }
    setMsg(`🗑️ اتحذف قالب «${row.title}».`);
    load();
  }

  const truncText = (t) => {
    if (!t) return '';
    const parts = [];
    if (t.roles) parts.push(`${t.roles} رتبة زيادة عن حد 25`);
    if (t.categories) parts.push(`${t.categories} تصنيف زيادة عن حد 20`);
    if (t.channels) parts.push(`${t.channels} روم زيادة عن الحدود`);
    if (t.skippedChannels) parts.push(`${t.skippedChannels} قناة بنوع غير مدعوم اتخطت`);
    return parts.length ? `⚠️ هيتقص: ${parts.join('، ')}.` : '';
  };

  return (
    <div>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>➕ إضافة قالب بكود Discord</h2>
        <p className="muted">
          الصق كود قالب السيرفر أو رابطه (discord.new/...)، عاينه، وبعدين ضيفه لقائمة القوالب.
          التطبيق على سيرفرات المستخدمين بالدمج زي باقي القوالب، والصلاحيات الخطرة بتتشال من الرتب تلقائيًا.
        </p>
        <div style={{ display: 'grid', gap: 10, maxWidth: 640 }}>
          <label>كود القالب أو الرابط
            <AxTextInput value={code} onChange={(e) => setCode(e.target.value)} style={{ width: '100%' }}
              placeholder="discord.new/xxxx أو الكود بس" dir="ltr" />
          </label>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
            <label>الأيقونة
              <AxTextInput value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={8} style={{ width: 70 }} />
            </label>
            <label>التصنيف
              <AxTextInput value={cat} onChange={(e) => setCat(e.target.value)} maxLength={40} style={{ width: 140 }} />
            </label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <AxCheckbox type="checkbox" checked={premium} onChange={(e) => setPremium(e.target.checked)} />
              مدفوع (للمشتركين بس)
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn sm" onClick={doPreview} disabled={busy === 'preview'}>
              {busy === 'preview' ? 'جارٍ الجلب من ديسكورد…' : '👁️ معاينة'}
            </button>
            {preview && (
              <button type="button" className="btn" onClick={doAdd} disabled={busy === 'add'}>
                {busy === 'add' ? 'جارٍ الحفظ…' : preview.existing ? '🔄 تحديث القالب الموجود' : '✅ إضافة للقائمة'}
              </button>
            )}
          </div>
          {msg && <p style={{ margin: 0 }}>{msg}</p>}
        </div>

        {preview && (
          <div style={{ marginTop: 16, borderTop: '1px solid var(--border, #333)', paddingTop: 12 }}>
            <h3 style={{ marginTop: 0 }}>{icon} {preview.title}{premium ? ' 👑 مدفوع' : ' — مجاني'}</h3>
            {preview.description && <p className="muted">{preview.description}</p>}
            <p className="muted">
              📁 {preview.counts.categories} تصنيف · 💬 {preview.counts.text} روم نصي · 🔊 {preview.counts.voice} صوتي ·
              🎭 {preview.counts.roles} رتبة · استُخدم في ديسكورد {preview.usageCount} مرة
            </p>
            {truncText(preview.truncated) && <p>{truncText(preview.truncated)}</p>}
            {preview.existing && <p>ℹ️ الكود ده مضاف قبل كده («{preview.existing.title}») — الإضافة هتحدّثه وتفعّله.</p>}
            <p><b>الرتب:</b> {preview.roles.join('، ') || 'مفيش'}</p>
            {preview.categories.map((c) => (
              <div key={c.name} style={{ marginBottom: 8 }}>
                <b>{c.name}</b>
                <div className="muted">{c.channels.join('، ') || 'فاضي'}</div>
              </div>
            ))}
          </div>
        )}
      </AxCard>

      <AxCard className="card">
        <h2 style={{ marginTop: 0 }}>🧩 القوالب المضافة بالكود ({rows.length})</h2>
        {!rows.length && <p className="muted">لسه مفيش قوالب مضافة — القائمة فيها القوالب الأساسية بس.</p>}
        <div style={{ display: 'grid', gap: 12 }}>
          {rows.map((t) => (
            <div key={t.id} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <b>{t.icon} {t.title}</b>{t.premium ? ' 👑 مدفوع' : ' — مجاني'}
                {t.enabled ? '' : ' · ⏸️ معطّل'}
                <div className="muted" style={{ fontSize: 14 }}>
                  {t.cat} · 📁 {t.counts.categories} تصنيف · 💬 {t.counts.text + t.counts.voice} روم · 🎭 {t.counts.roles} رتبة ·
                  الكود: <span dir="ltr">{t.code}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn sm" onClick={() => doToggle(t)} disabled={busy === `t${t.id}`}>
                  {t.enabled ? '⏸️ تعطيل' : '▶️ تفعيل'}
                </button>
                <button type="button" className="btn sm" onClick={() => doDelete(t)} disabled={busy === `d${t.id}`}>
                  🗑️ حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      </AxCard>
    </div>
  );
}
