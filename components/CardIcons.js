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
const SKIP_CARD = '.feature, .svc, .server, .card-ico-done';

function decorate() {
  if (!document.querySelector('.card:not(.card-ico-done)')) return;
  document.querySelectorAll('.card').forEach((card) => {
    if (card.matches(SKIP_CARD) || card.querySelector(':scope > .ico, .card-ico')) return;
    const h = card.querySelector('h1, h2, h3, h4, .label, summary');
    if (!h) { card.classList.add('card-ico-done'); return; }
    const txt = h.textContent || '';
    const hit = MAP.find(([re]) => re.test(txt));
    const span = document.createElement('span');
    span.className = 'card-ico'; span.setAttribute('aria-hidden', 'true'); span.textContent = hit ? hit[1] : '✨';
    h.insertBefore(span, h.firstChild);
    card.classList.add('card-ico-done');
  });
}

export default function CardIcons() {
  const path = usePathname();
  useEffect(() => {
    let t = null;
    const run = () => { t = null; decorate(); };
    run();
    const mo = new MutationObserver(() => { if (!t) t = setTimeout(run, 250); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { mo.disconnect(); if (t) clearTimeout(t); };
  }, [path]);
  return null;
}
