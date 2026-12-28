'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const SVG = (body) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:-0.125em;flex:none">${body}</svg>`;

const ICONS = {
  warning: SVG('<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'),
  crown: SVG('<path d="M2 18h20l-2-11-5 5-3-6-3 6-5-5-2 11z"/><path d="M2 21h20"/>'),
  chart: SVG('<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>'),
  music: SVG('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  gift: SVG('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>'),
  cart: SVG('<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>'),
  chat: SVG('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
  log: SVG('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>'),
  keyboard: SVG('<rect x="2" y="4" width="20" height="16" rx="2"/><line x1="6" y1="8" x2="6.01" y2="8"/><line x1="10" y1="8" x2="10.01" y2="8"/><line x1="14" y1="8" x2="14.01" y2="8"/><line x1="18" y1="8" x2="18.01" y2="8"/><line x1="8" y1="16" x2="16" y2="16"/>'),
  tag: SVG('<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>'),
  hash: SVG('<line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/>'),
  users: SVG('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  wave: SVG('<path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-8-8V9a2 2 0 0 1 4 0"/>'),
  ticket: SVG('<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7z"/><line x1="13" y1="5" x2="13" y2="19" stroke-dasharray="2 2"/>'),
  shield: SVG('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  money: SVG('<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'),
  save: SVG('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>'),
  palette: SVG('<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.68 1.5-1.5 0-.39-.15-.74-.39-1.02-.23-.27-.38-.62-.38-1 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9z"/>'),
  globe: SVG('<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
  gear: SVG('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  key: SVG('<circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6"/><path d="M15.5 7.5l3 3L22 7l-3-3"/>'),
  alert: SVG('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>'),
  sparkles: SVG('<path d="M12 3l1.9 5.8L20 10.7l-5.8 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9L12 3z"/><path d="M19 3v4"/><path d="M21 5h-4"/>'),
};

const MAP = [
  [/تحذير|warn/i, 'warning'], [/اشتراك|subscri|خطة|plan|premium/i, 'crown'], [/إحصاء|statistic|نشاط|activity|overview|نظرة/i, 'chart'],
  [/موسيق|music|أغني|song/i, 'music'], [/سحب|giveaway|جائز|prize/i, 'gift'], [/متجر|shop|نقاط|points|شراء|purchase/i, 'cart'],
  [/رسال|message|إرسال|send|مجدول|scheduled/i, 'chat'], [/سجل|log|أحداث|event/i, 'log'], [/أمر|command/i, 'keyboard'],
  [/رتب|role/i, 'tag'], [/روم|قنا|channel/i, 'hash'], [/عضو|member|طاقم|staff|متصدر|leader/i, 'users'],
  [/ترحيب|welcome/i, 'wave'], [/تذكر|ticket/i, 'ticket'], [/حماي|protect|إشراف|moderat|ban|حظر/i, 'shield'],
  [/إيراد|revenue|دفع|pay|مبلغ|amount|سعر|price/i, 'money'], [/نسخ|backup/i, 'save'], [/صورة|image|لون|color|مظهر|appearance/i, 'palette'],
  [/سيرفر|server/i, 'globe'], [/إعداد|setting/i, 'gear'], [/كود|code/i, 'key'], [/بلاغ|report/i, 'alert'],
];
const EMO = '\\p{Extended_Pictographic}(?:\\uFE0F|\\u200D\\p{Extended_Pictographic})*';
const EMOJI_START = new RegExp('^\\s*' + EMO + '\\s*', 'u');
const EMOJI_END = new RegExp('\\s*' + EMO + '\\s*$', 'u');
const EMOJI_EDGE = new RegExp('^\\s*(' + EMO + ')\\s|\\s(' + EMO + ')\\s*$', 'u');
const SKIP_CARD = '.feature, .svc, .server, .card-ico-done, .gate';

// بنعدّل في الـDOM بس بعد ما React يخلّص الـhydration للعنصر (وإلا بيطلع Hydration error)
const hydrated = (el) => Object.keys(el).some((k) => k.startsWith('__reactFiber') || k.startsWith('__reactProps'));

function decorate() {
  let waiting = false;
  if (!document.querySelector('.card:not(.card-ico-done)')) return false;
  document.querySelectorAll('.card').forEach((card) => {
    if (card.matches(SKIP_CARD) || card.querySelector(':scope > .ico, .card-ico')) return;
    const h = card.querySelector('h1, h2, h3, h4, .label, summary');
    if (!h) { if (hydrated(card)) card.classList.add('card-ico-done'); else waiting = true; return; }
    if (!hydrated(card) || !hydrated(h)) { waiting = true; return; }
    const txt = h.textContent || '';
    const own = txt.match(EMOJI_EDGE);
    const hit = MAP.find(([re]) => re.test(txt));
    const iconName = hit ? hit[1] : 'sparkles';
    const span = document.createElement('span');
    span.className = 'card-ico';
    span.setAttribute('aria-hidden', 'true');
    span.setAttribute('data-ico', iconName);
    span.setAttribute('data-ico-name', iconName);
    span.innerHTML = ICONS[iconName] || ICONS.sparkles;
    if (own) {
      const tn = [...h.childNodes].find((n) => n.nodeType === 3 && (own[1] ? /^\s*\p{Extended_Pictographic}/u : /\p{Extended_Pictographic}[\uFE0F]?\s*$/u).test(n.nodeValue));
      if (tn) tn.nodeValue = tn.nodeValue.replace(own[1] ? EMOJI_START : EMOJI_END, '');
    }
    h.insertBefore(span, h.firstChild);
    card.classList.add('card-ico-done');
  });
  return waiting;
}

export default function CardIcons() {
  const path = usePathname();
  useEffect(() => {
    let t = null;
    const run = () => { t = null; if (decorate() && !t) t = setTimeout(run, 300); };
    run();
    const mo = new MutationObserver(() => { if (!t) t = setTimeout(run, 250); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { mo.disconnect(); if (t) clearTimeout(t); };
  }, [path]);
  return null;
}
