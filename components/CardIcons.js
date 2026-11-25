'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const MAP = [
  [/تحذير|warn/i, '⚠️'], [/اشتراك|subscri|خطة|plan|premium/i, '👑'], [/إحصاء|statistic|نشاط|activity|overview|نظرة/i, '📊'],
  [/موسيق|music|أغني|song/i, '🎵'], [/سحب|giveaway|جائز|prize/i, '🎁'], [/متجر|shop|نقاط|points|شراء|purchase/i, '🛒'],
  [/رسال|message|إرسال|send|مجدول|scheduled/i, '💬'], [/سجل|log|أحداث|event/i, '🧾'], [/أمر|command/i, '⌨️'],
  [/رتب|role/i, '🏷️'], [/روم|قنا|channel/i, '#️⃣'], [/عضو|member|طاقم|staff|متصدر|leader/i, '👥'],
  [/ترحيب|welcome/i, '👋'], [/تذكر|ticket/i, '🎫'], [/حماي|protect|إشراف|moderat|ban|حظر/i, '🛡️'],
  [/إيراد|revenue|دفع|pay|مبلغ|amount|سعر|price/i, '💰'], [/نسخ|backup/i, '💾'], [/صورة|image|لون|color|مظهر|appearance/i, '🎨'],
  [/سيرفر|server/i, '🌐'], [/إعداد|setting/i, '⚙️'], [/كود|code/i, '🔑'], [/بلاغ|report/i, '🚨'],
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
    // لو العنوان فيه إيموجي أصلًا (في أوله أو آخره) بنحطه في أيقونة الكارت بدل ما نكرره
    const own = txt.match(EMOJI_EDGE);
    const hit = MAP.find(([re]) => re.test(txt));
    const span = document.createElement('span');
    span.className = 'card-ico'; span.setAttribute('aria-hidden', 'true'); span.textContent = own ? (own[1] || own[2]) : (hit ? hit[1] : '✨');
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
