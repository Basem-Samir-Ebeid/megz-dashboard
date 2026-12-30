'use client';
import { useState } from 'react';
import WT from '../lib/welcomeTemplates.js';
import TemplateCanvas from './TemplateCanvas';
import { INFO_SAMPLE } from '../lib/infoSample';

const TABS = [['all', 'الكل'], ['megz', '💜 موف MeGz'], ['glass', 'زجاجي'], ['pb', 'بانر منحني'], ['free', 'مجاني'], ['standard', 'Standard'], ['premium', 'Premium'], ['exclusive', 'Exclusive']];
const TIER_LABEL = { free: 'مجاني', standard: 'Standard', premium: 'Premium', exclusive: 'Exclusive' };
const PER = 24;
const INFO_TABS = TABS.filter(([k]) => ['all', 'megz', 'free', 'standard', 'premium', 'exclusive'].includes(k));

// معرض القوالب: بيختار رقم القالب (-1 = الشكل الكلاسيك). القوالب المدفوعة مقفولة لحد ما يتفتح الشراء بالعملات.
export default function TemplatePicker({ f, value, onChange, unlocked = [], openByDefault = false, hideCurrent = false, previewLocked = false }) {
  const cur = Number.isInteger(Number(value)) ? Number(value) : -1;
  const [open, setOpen] = useState(openByDefault);
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(0);
  const isInfo = f.kind === 'info';
  const inRange = (i) => isInfo ? (i >= WT.IN0 && i < WT.MG0) || (i >= WT.MG0 + WT.MG.length && i < WT.NB0) || i === WT.NB0 + 1 : i < WT.IN0 || (i >= WT.MG0 && i < WT.MG0 + WT.MG.length) || i === WT.NB0;
  const ids = []; for (let i = 0; i < WT.COUNT; i++) if (inRange(i) && (tab === 'all' || (tab === 'megz' ? i >= WT.MG0 : tab === 'glass' ? (i >= WT.CLASSIC && i < WT.PB0) : tab === 'pb' ? (i >= WT.PB0 && i < WT.IN0) : WT.tierOf(i) === tab))) ids.push(i);
  // «أسود ليلي» وعائلة موف MeGz في أول المعرض دايمًا، بدل ما يضيعوا في آخر صفحة من آلاف القوالب.
  ids.sort((a, b) => ((b >= WT.NB0) - (a >= WT.NB0)) || ((b >= WT.MG0) - (a >= WT.MG0)) || (a - b));
  const pages = Math.max(1, Math.ceil(ids.length / PER));
  const show = ids.slice(page * PER, page * PER + PER);
  const can = (i) => WT.tierOf(i) === 'free' || unlocked.includes(i);
  const base = isInfo ? { kind: 'info', title: '', subtitle: '', username: 'Basem', serverName: 'M̷e̷G̷z̷', memberCount: 1234, info: INFO_SAMPLE } : { kind: 'welcome', title: 'WELCOME', subtitle: '', username: 'Basem', serverName: 'M̷e̷G̷z̷', memberCount: 1234 };
  return (
    <div className="field">
      <label className="lbl">{f.label}</label>
      {!hideCurrent && <div className="tp-cur">
        {cur >= 0 ? <div className="tp-curcv"><TemplateCanvas opts={{ ...base, template: cur }} scale={0.3} /></div> : <div className="tp-none">{isInfo ? 'الأمبد العادي' : 'الشكل الكلاسيك'}</div>}
        <div className="tp-meta">
          <b>{cur >= 0 ? `قالب #${cur + 1} · ${cur >= WT.MG0 ? WT.info(cur).palette + ' · ' : ''}${TIER_LABEL[WT.tierOf(cur)]}` : 'من غير قالب'}</b>
          <div className="btns">
            <button type="button" className="btn" onClick={() => setOpen(!open)}>{open ? 'قفل المعرض' : 'فتح معرض القوالب'}</button>
            {cur >= 0 && <button type="button" className="btn ghost" onClick={() => onChange(-1)}>{isInfo ? 'رجوع للأمبد العادي' : 'رجوع للكلاسيك'}</button>}
          </div>
        </div>
      </div>}
      {open && (
        <div className="tp-gal">
          <div className="tp-tabs">{(isInfo ? INFO_TABS : TABS).map(([k, l]) => <button type="button" key={k} className={`tp-tab ${tab === k ? 'on' : ''}`} onClick={() => { setTab(k); setPage(0); }}>{l}</button>)}</div>
          <div className="tp-grid">
            {show.map((i) => {
              const t = WT.tierOf(i), ok = can(i);
              return (
                <button type="button" key={i} className={`tp-item ${cur === i ? 'sel' : ''} ${ok ? '' : 'lock'}`} onClick={() => (ok || previewLocked) && onChange(i)} title={ok ? 'اختيار' : `مقفول: ${WT.PRICE[t]} عملة`}>
                  <TemplateCanvas opts={{ ...base, template: i }} scale={0.3} />
                  <span className={`tp-badge t-${t}`}>{ok ? (cur === i ? '✓ مختار' : i >= WT.MG0 ? WT.info(i).palette : TIER_LABEL[t]) : `🔒 ${WT.PRICE[t]} 🪙`}</span>
                </button>
              );
            })}
          </div>
          <div className="tp-pager">
            <button type="button" className="btn ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>السابق</button>
            <span>{page + 1} / {pages}</span>
            <button type="button" className="btn ghost" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>التالي</button>
          </div>
          <div className="hint">القوالب المدفوعة بتتفتح بالعملات من صفحة معرض القوالب. المجانية متاحة دلوقتي.</div>
        </div>
      )}
      {f.hint && <div className="hint">{f.hint}</div>}
    </div>
  );
}
