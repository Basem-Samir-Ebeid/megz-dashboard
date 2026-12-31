'use client';
import { AxSelect, AxTextArea, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { Switch as AxSwitch } from '@astryxdesign/core/Switch';
import { useState } from 'react';

function Select({ label, hint, value, onChange, items }) {
  return (
    <div className="field">
      <label className="lbl">{label}</label>
      <AxSelect value={value || ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">— مش مفعّل —</option>
        {items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </AxSelect>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

function Toggle({ label, hint, checked, onChange }) {
  return (
    <div className="row">
      <div><b>{label}</b>{hint && <div className="hint muted" style={{ fontSize: '.8rem' }}>{hint}</div>}</div>
      <AxSwitch label={label} isLabelHidden value={!!checked} onChange={(v) => onChange(v)} />
    </div>
  );
}

export default function SettingsForm({ guildId, initial, textChannels, categories, roles }) {
  const [f, setF] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));

  async function save() {
    setSaving(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/settings`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f),
      });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: 'تم الحفظ ✅ — بيتطبق على البوت فورًا تقريبًا.' } : { ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setSaving(false);
  }

  return (
    <>
      <div className="grid g2">
        <AxCard className="card">
          <h2>👋 الترحيب</h2>
          <Select label="روم الترحيب" value={f.welcome_channel} onChange={set('welcome_channel')} items={textChannels} />
          <div className="field">
            <label className="lbl">رسالة الترحيب</label>
            <AxTextArea maxLength={500} value={f.welcome_message} onChange={(e) => set('welcome_message')(e.target.value)}
              placeholder="أهلاً {user} في **{server}**! أنت العضو رقم {count}" />
            <div className="hint">المتغيرات: {'{user}'} {'{server}'} {'{count}'} — سيبها فاضية للرسالة الافتراضية.</div>
          </div>
          <Select label="روم المغادرة" value={f.leave_channel} onChange={set('leave_channel')} items={textChannels} />
        </AxCard>

        <AxCard className="card">
          <h2>📜 السجلات والرتب</h2>
          <Select label="روم اللوجات" hint="بيتسجل فيه الحذف والتعديل والدخول والخروج والإجراءات." value={f.log_channel} onChange={set('log_channel')} items={textChannels} />
          <Select label="الرتبة التلقائية" hint="بتتدّي لكل عضو جديد. لازم تكون أقل من رتبة البوت." value={f.autorole} onChange={set('autorole')} items={roles} />
        </AxCard>

        <AxCard className="card">
          <h2>🤖 الحماية التلقائية</h2>
          <Toggle label="منع الروابط" hint="حذف أي رابط من الأعضاء العاديين" checked={f.automod_links} onChange={set('automod_links')} />
          <Toggle label="منع السبام" hint="6 رسايل في 5 ثواني = حذف وتايم أوت دقيقة" checked={f.automod_spam} onChange={set('automod_spam')} />
          <div className="field" style={{ marginTop: 8 }}>
            <label className="lbl">كلمات ممنوعة</label>
            <AxTextInput type="text" maxLength={1000} value={f.automod_words} onChange={(e) => set('automod_words')(e.target.value)} placeholder="كلمة1, كلمة2, كلمة3" />
            <div className="hint">افصل بينهم بفاصلة.</div>
          </div>
        </AxCard>

        <AxCard className="card">
          <h2>🎫 التذاكر</h2>
          <Select label="كاتيجوري التذاكر" value={f.ticket_category} onChange={set('ticket_category')} items={categories} />
          <Select label="رتبة الدعم" value={f.ticket_role} onChange={set('ticket_role')} items={roles} />
          <div className="hint">بعد الحفظ، ابعت لوحة التذاكر في أي روم بأمر <b>/ticketpanel</b>.</div>
        </AxCard>
      </div>

      <div className="savebar">
        <span className={`msg ${msg ? (msg.ok ? 'ok' : 'err') : ''}`}>{msg?.t || 'عدّل الإعدادات واضغط حفظ.'}</span>
        <AxButton label={saving ? 'بيحفظ…' : 'حفظ التغييرات'} variant="primary" isDisabled={saving} onClick={save} style={{ minHeight: 44 }} />
      </div>
    </>
  );
}
