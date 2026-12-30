'use client';
import { useState } from 'react';
import TemplatePicker from './TemplatePicker';
import { ask } from './Dialog';
import TemplateCanvas from './TemplateCanvas';
import WT from '../lib/welcomeTemplates.js';
import { INFO_SAMPLE } from '../lib/infoSample';

const KINDS = [['welcome', '👋 الترحيب', 'الترحيب'], ['leave', '🚪 المغادرة', 'المغادرة'], ['boost', '💎 البوست', 'البوست'], ['rank', '📈 الترقية', 'الترقية'], ['info', '🪪 معلومات العضو', 'معلومات العضو']];
const SUB = { welcome: 'أنت العضو رقم 1234', leave: 'نتمنى نشوفك قريب', boost: 'ساعدتنا نكبر', rank: 'وصلت للفل 5', info: '' };
const TITLE = { welcome: 'أهلاً بك', leave: 'وداعًا', boost: 'شكرًا على البوست!', rank: 'مستوى جديد!', info: '' };

export default function TemplateStudio({ guildId, guildName, current, unlocked: unl0 = [], balance: bal0 = 0 }) {
  const [unl, setUnl] = useState(unl0);
  const [bal, setBal] = useState(bal0);
  const [kind, setKind] = useState('welcome');
  const [sel, setSel] = useState(() => (current.welcome.t >= 0 && (current.welcome.t < WT.IN0 || (current.welcome.t >= WT.MG0 && current.welcome.t < WT.MG0 + WT.MG.length) || current.welcome.t === WT.NB0) ? current.welcome.t : 0));
  const [cur, setCur] = useState(current);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const label = KINDS.find((k) => k[0] === kind)[2];
  const changeKind = (k) => { setKind(k); setMsg(null); const t = cur[k].t; if (t >= 0) setSel(t); else setSel(k === 'info' ? WT.IN0 : (sel >= WT.IN0 && sel < WT.MG0 ? 0 : sel)); };

  async function apply(template) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/template-apply`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, template, enable: true }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setCur({ ...cur, [kind]: { t: template, on: template >= 0 ? true : cur[kind].on } }); setMsg({ ok: true, t: template >= 0 ? `اتطبّق على كارت ${label} وتم تشغيله ✅ (بيتطبق على البوت خلال 30 ثانية).` : 'رجع للشكل الكلاسيك ✅' }); }
      else setMsg({ ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  const free = WT.tierOf(sel) === 'free' || unl.includes(sel);
  const price = WT.PRICE[WT.tierOf(sel)];
  async function purchase() {
    if (!(await ask(`هتفتح قالب #${sel + 1} للسيرفر ده بـ ${price} عملة. رصيدك ${bal}.`))) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/coins/buy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ guildId, template: sel }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { setUnl([...unl, sel]); setBal(j.balance); setMsg({ ok: true, t: `اتفتح القالب ✅ رصيدك دلوقتي ${j.balance} عملة.` }); }
      else setMsg({ ok: false, t: j.error || 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }
  const opts = { template: sel, kind, title: TITLE[kind], subtitle: SUB[kind], username: 'Basem', serverName: guildName || 'M̷e̷G̷z̷', memberCount: 1234, info: kind === 'info' ? INFO_SAMPLE : undefined };
  return (
    <div>
      <div className="tp-tabs">{KINDS.map(([k, l]) => <button type="button" key={k} className={`tp-tab ${kind === k ? 'on' : ''}`} onClick={() => changeKind(k)}>{l}{cur[k].t >= 0 ? ' ✓' : ''}</button>)}</div>
      <div className="ts-prev">
        <TemplateCanvas opts={opts} scale={0.625} className="wp-cv" />
        <div className="ts-side">
          <b>قالب #{sel + 1}{sel >= WT.MG0 ? ` · ${WT.info(sel).palette}` : ''} · {WT.tierOf(sel) === 'free' ? 'مجاني' : `${WT.PRICE[WT.tierOf(sel)]} عملة`}</b>
          <div className="muted" style={{ fontSize: '.85rem' }}>{cur[kind].t >= 0 ? `الحالي لكارت ${label}: #${cur[kind].t + 1}${cur[kind].on ? '' : ' (الكارت مقفول)'}` : `كارت ${label}: من غير قالب`}</div>
          <div className="btns">
            <button type="button" className="btn primary" disabled={busy || !free} onClick={() => apply(sel)}>طبّقه على كارت {label}</button>
            {cur[kind].t >= 0 && <button type="button" className="btn ghost" disabled={busy} onClick={() => apply(-1)}>{kind === 'info' ? 'رجوع للأمبد العادي' : 'رجوع للكلاسيك'}</button>}
          </div>
          {!free && <div className="btns"><button type="button" className="btn" disabled={busy || bal < price} onClick={purchase}>🔒 افتحه بـ {price} 🪙</button></div>}
          {!free && <div className="hint">رصيدك {bal} 🪙{bal < price ? ` (ناقص ${price - bal}). ` : '. '}<a href="/dashboard/wallet">محفظتي</a></div>}
          <div className="hint">التطبيق بيشغّل الكارت لو كان مقفول. تقدر تعدّل النصوص والخلفية من صفحة الخدمة نفسها.</div>
          {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 6 }}>{msg.t}</div>}
        </div>
      </div>
      <TemplatePicker f={{ label: 'اختار قالب', kind }} value={sel} onChange={(i) => setSel(i)} unlocked={unl} openByDefault hideCurrent previewLocked />
    </div>
  );
}
