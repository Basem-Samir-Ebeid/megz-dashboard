'use client';
import { AxSelect, AxTextArea, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

// كتالوج قوالب السيرفرات + بطاقة بروفايل البوت لكل سيرفر.
// التطبيق دمج فقط: معاينة بعدّادات حقيقية، تأكيد خلال 60 ثانية، والبوت بينشئ الناقص
// من غير حذف أو تعديل أي حاجة موجودة (وبياخد نسخة احتياطية من البنية قبل ما يبدأ).
export default function TemplatesCatalog({ guilds, templates }) {
  const [gid, setGid] = useState(guilds[0]?.id || '');
  const [cat, setCat] = useState('الكل');
  const [uses, setUses] = useState({});
  const [subscribed, setSubscribed] = useState(null);
  const [open, setOpen] = useState(null); // قالب مفتوح للمعاينة الشجرية
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [left, setLeft] = useState(0);
  const timer = useRef(null);

  const cats = useMemo(() => ['الكل', ...new Set(templates.map((t) => t.cat))], [templates]);
  const shown = templates.filter((t) => cat === 'الكل' || t.cat === cat);

  const loadUses = useCallback(async () => {
    if (!gid) return;
    const r = await fetch(`/api/guilds/${gid}/templates`).then((x) => x.json()).catch(() => ({}));
    if (r.templates) setUses(Object.fromEntries(r.templates.map((t) => [t.key, t.uses])));
    if (typeof r.subscribed === 'boolean') setSubscribed(r.subscribed);
  }, [gid]);
  useEffect(() => { loadUses(); setPreview(null); setOpen(null); }, [loadUses]);

  useEffect(() => () => clearInterval(timer.current), []);

  async function poll(cmdId, label) {
    for (let i = 0; i < 40; i += 1) {
      await new Promise((r) => setTimeout(r, 2000));
      const r = await fetch(`/api/guilds/${gid}/templates?cmd=${cmdId}`).then((x) => x.json()).catch(() => ({}));
      const c = r.command;
      if (c && (c.status === 'done' || c.status === 'error')) {
        setMsg(c.status === 'done' ? `✅ ${label}: ${c.result}` : `❌ ${label}: ${c.result || 'فشل التنفيذ'}`);
        return;
      }
    }
    setMsg('⏳ الأمر اتسجل ولسه بيتنفّذ — حدّث الصفحة بعد شوية وتابع سجل النشاط.');
  }

  async function doPreview(t) {
    if (!gid) { setMsg('سجّل دخولك واختار سيرفر الأول.'); return; }
    setBusy(t.key); setMsg('');
    const r = await fetch(`/api/guilds/${gid}/templates`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'preview', template: t.key }),
    }).then((x) => x.json()).catch(() => ({}));
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشلت المعاينة'); return; }
    setPreview({ ...r, title: t.title });
    setLeft(r.confirm_window_seconds || 60);
    clearInterval(timer.current);
    timer.current = setInterval(() => setLeft((s) => {
      if (s <= 1) { clearInterval(timer.current); setPreview(null); setMsg('انتهت مهلة التأكيد — اعمل معاينة من جديد.'); return 0; }
      return s - 1;
    }), 1000);
  }

  async function doApply() {
    if (!preview) return;
    setBusy('apply');
    const r = await fetch(`/api/guilds/${gid}/templates`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'apply', template: preview.template, token: preview.token }),
    }).then((x) => x.json()).catch(() => ({}));
    setBusy('');
    clearInterval(timer.current);
    if (!r.ok) { setMsg(r.error || 'فشل التطبيق'); setPreview(null); return; }
    setPreview(null);
    setMsg('⏳ اتسجل طلب التطبيق — البوت بينشئ الناقص دلوقتي…');
    loadUses();
    poll(r.command_id, 'تطبيق القالب');
  }

  return (
    <div>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>🧩 قوالب سيرفرات جاهزة</h2>
        <p className="muted">
          اختار قالب وهيتبني فوق سيرفرك الحالي <b>بالدمج</b>: البوت بينشئ الرومات والرتب الناقصة بس،
          ومبيحذفش ولا يعدّل أي حاجة موجودة. قبل التنفيذ بياخد نسخة احتياطية من بنية السيرفر،
          والتطبيق محتاج صلاحية Administrator في السيرفر. القوالب المجانية متاحة للكل، والمدفوعة 👑 تطبيقها للمشتركين في أي خطة.
        </p>
        {guilds.length ? (
          <label>السيرفر:{' '}
            <AxSelect value={gid} onChange={(e) => setGid(e.target.value)}>
              {guilds.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </AxSelect>
          </label>
        ) : <p className="muted">سجّل دخولك بحساب ديسكورد عشان تطبّق قالب على سيرفرك.</p>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          {cats.map((c) => (
            <AxButton key={c} label={c} variant={cat === c ? 'primary' : 'secondary'} size="sm" onClick={() => setCat(c)} style={{ minHeight: 40 }} />
          ))}
        </div>
        {msg && <p style={{ marginTop: 12 }}>{msg}</p>}
      </AxCard>

      {preview && (
        <AxCard className="card" style={{ marginBottom: 16, border: '2px solid #f39c12' }}>
          <h3 style={{ marginTop: 0 }}>⚠️ تأكيد تطبيق «{preview.title}» — فاضل {left} ثانية</h3>
          <p>
            هيتنشئ: <b>{preview.missing.categories.length}</b> تصنيف،{' '}
            <b>{preview.missing.channels.length}</b> روم، <b>{preview.missing.roles.length}</b> رتبة.
            موجود أصلًا ومش هيتلمس: {preview.existing.channels} روم و{preview.existing.roles} رتبة.
            مفيش أي حذف أو تعديل للموجود، وفي نسخة احتياطية من البنية قبل البدء.
          </p>
          {!!preview.missing.channels.length && (
            <p className="muted">الرومات الجديدة: {preview.missing.channels.join('، ')}</p>
          )}
          {!!preview.missing.roles.length && (
            <p className="muted">الرتب الجديدة: {preview.missing.roles.join('، ')}</p>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <AxButton label={busy === 'apply' ? 'جارٍ التسجيل…' : '✅ أكّد وطبّق بالدمج'} variant="primary" onClick={doApply} isDisabled={busy === 'apply'} style={{ minHeight: 44 }} />
            <AxButton label="إلغاء" variant="secondary" size="sm" onClick={() => { clearInterval(timer.current); setPreview(null); }} style={{ minHeight: 40 }} />
          </div>
        </AxCard>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 16 }}>
        {shown.map((t) => (
          <AxCard key={t.key} className="card">
            <h3 style={{ marginTop: 0 }}>{t.icon} {t.title}{t.premium ? ' 👑 للمشتركين' : ''}</h3>
            <p className="muted">{t.desc}</p>
            <p className="muted">
              📁 {t.counts.categories} تصنيف · 💬 {t.counts.text} روم نصي · 🔊 {t.counts.voice} صوتي ·
              🎭 {t.counts.roles} رتبة · الحجم: {t.counts.size} · استُخدم {uses[t.key] ?? t.uses ?? 0} مرة
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <AxButton label={open === t.key ? 'إخفاء المعاينة' : '👁️ معاينة البنية'} variant="secondary" size="sm" onClick={() => setOpen(open === t.key ? null : t.key)} style={{ minHeight: 40 }} />
              {t.premium && subscribed === false ? (
                <AxButton href="/#pricing" label="🔒 للمشتركين — اشترك في أي خطة" variant="secondary" size="sm" style={{ minHeight: 40 }} />
              ) : (
                <AxButton label={busy === t.key ? 'جارٍ الفحص…' : '🧩 تطبيق بالدمج'} variant="secondary" size="sm" isDisabled={!gid || busy === t.key} onClick={() => doPreview(t)} style={{ minHeight: 40 }} />
              )}
            </div>
            {open === t.key && (
              <div style={{ marginTop: 12, fontSize: 14 }}>
                <p><b>الرتب:</b> {t.roles.map((r) => r.name).join('، ')}</p>
                {t.categories.map((c) => (
                  <div key={c.name} style={{ marginBottom: 8 }}>
                    <b>{c.name}</b>
                    <ul style={{ margin: '4px 0', paddingInlineStart: 18 }}>
                      {c.channels.map(([name, type, opts]) => (
                        <li key={name}>{name}{type === 'v' ? ' (صوتي)' : ''}
                          {opts?.mode === 'staff' ? ' 🔒 إدارة' : opts?.mode === 'readonly' ? ' 📖 قراءة فقط' : ''}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </AxCard>
        ))}
      </div>

      {gid && <BotProfileCard guildId={gid} poll={poll} />}
    </div>
  );
}

// بروفايل البوت داخل السيرفر ده بس: اسم وصورة وغلاف وبايو (Prime فأعلى).
// اسم المستخدم (username) وحالة البوت مبيتغيروش لكل سيرفر — دي حدود ديسكورد نفسها.
function BotProfileCard({ guildId, poll }) {
  const [form, setForm] = useState({ nick: '', avatar_url: '', banner_url: '', bio: '' });
  const [initial, setInitial] = useState(null);
  const [gate, setGate] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/api/guilds/${guildId}/bot-profile`).then((x) => x.json()).then((r) => {
      if (!live || !r.ok) return;
      setGate(r);
      const loaded = {
        nick: r.profile.nick || '', avatar_url: r.profile.avatar_url || '',
        banner_url: r.profile.banner_url || '', bio: r.profile.bio || '',
      };
      setForm(loaded);
      setInitial(loaded);
    }).catch(() => {});
    return () => { live = false; };
  }, [guildId]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit() {
    setBusy(true); setMsg('');
    // الحقول المتغيرة بس: إعادة إرسال رابط الصورة كل مرة بتستهلك حد تغيير الصورة عند ديسكورد
    const changed = Object.fromEntries(
      Object.entries(form).filter(([k, v]) => !initial || initial[k] !== v));
    if (!Object.keys(changed).length) { setMsg('مفيش تغييرات تتطبّق.'); setBusy(false); return; }
    const r = await fetch(`/api/guilds/${guildId}/bot-profile`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changed),
    }).then((x) => x.json()).catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg(r.error || 'فشل الحفظ'); return; }
    setInitial(form);
    setMsg('⏳ اتسجل الطلب — البوت بيطبّق البروفايل دلوقتي…');
    poll(r.command_id, 'بروفايل البوت');
  }

  return (
    <AxCard className="card" style={{ marginTop: 16 }}>
      <h3 style={{ marginTop: 0 }}>🎭 بروفايل البوت في سيرفرك 👑 Prime+</h3>
      <p className="muted">
        اسم وصورة وغلاف وبايو خاصة بالسيرفر ده بس — باقي السيرفرات بتفضل بالمظهر الافتراضي.
        سيب أي حقل فاضي عشان يرجع للافتراضي. اسم المستخدم والحالة مبيتخصصوش لكل سيرفر (حدود ديسكورد).
      </p>
      {gate && !gate.prime_plus && (
        <p>🔒 الميزة دي لخطة <b>Prime</b> فأعلى{gate.plan ? ` — خطتك الحالية: ${gate.plan}` : ' — السيرفر مش مشترك حاليًا'}.</p>
      )}
      <div style={{ display: 'grid', gap: 10, maxWidth: 560 }}>
        <label>اسم البوت في السيرفر (حتى 32 حرف)
          <AxTextInput value={form.nick} onChange={set('nick')} maxLength={32} style={{ width: '100%' }} placeholder="مثال: مساعد الكلان" />
        </label>
        <label>رابط صورة البوت (https — PNG/JPG/GIF)
          <AxTextInput value={form.avatar_url} onChange={set('avatar_url')} style={{ width: '100%' }} placeholder="https://…" dir="ltr" />
        </label>
        <label>رابط الغلاف (https — اختياري)
          <AxTextInput value={form.banner_url} onChange={set('banner_url')} style={{ width: '100%' }} placeholder="https://…" dir="ltr" />
        </label>
        <label>البايو (حتى 190 حرف)
          <AxTextArea value={form.bio} onChange={set('bio')} maxLength={190} rows={3} style={{ width: '100%' }}
            placeholder="سطرين يعرفوا الأعضاء بالبوت في سيرفرك…" />
        </label>
        <div>
          <AxButton label={busy ? 'جارٍ التسجيل…' : 'تطبيق البروفايل'} variant="primary" onClick={submit} isDisabled={busy || (gate && !gate.prime_plus)} style={{ minHeight: 44 }} />
        </div>
        {msg && <p>{msg}</p>}
      </div>
    </AxCard>
  );
}
