'use client';
import { useEffect } from 'react';
import { EN } from '@/lib/en';
import { EXTRA } from '@/lib/i18n-extra';

const ATTRS = ['placeholder', 'title', 'aria-label'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);

const PATTERNS = [
  [/^الأذان (\d+) ثانية\. الحد الأقصى 5 دقايق\.$/u, 'The adhan is $1 seconds long. The limit is 5 minutes.'],
  [/^الحد الأقصى (\d+) ملف أذان\.$/u, 'Maximum $1 adhan files.'],
  [/^مساحة الملفات الكلية وصلت (\d+) ميجا\. احذف ملف قديم\.$/u, 'Total file storage reached $1 MB. Delete an old file.'],

  [/^حظر مؤقت (\d+) ساعة لـ «(.+)»؟$/u, 'Temporarily ban "$2" for $1 hours?'],
  [/^تايم آوت (\d+) دقيقة لـ «(.+)»؟$/u, 'Timeout "$2" for $1 minutes?'],
  [/^فك التايم آوت عن «(.+)»؟$/u, 'Remove timeout for "$1"?'],
  [/^طرد «(.+)»؟$/u, 'Kick "$1"?'],
  [/^(?:⚠️ )?حظر «(.+)»؟$/u, 'Ban "$1"?'],
  [/^من (\d+) دقيقة$/u, { en: '$1 minutes ago', fr: 'il y a $1 min', es: 'hace $1 min', tr: '$1 dk önce', it: '$1 min fa' }],
  [/^من (\d+) ساعة$/u, { en: '$1 hours ago', fr: 'il y a $1 h', es: 'hace $1 h', tr: '$1 sa önce', it: '$1 h fa' }],
  [/^من (\d+) يوم$/u, { en: '$1 days ago', fr: 'il y a $1 j', es: 'hace $1 d', tr: '$1 gün önce', it: '$1 g fa' }],
  [/^([\d.,]+) جنيه \/ شهر$/u, { en: '$1 EGP / month', fr: '$1 EGP / mois', es: '$1 EGP / mes', tr: '$1 EGP / ay', it: '$1 EGP / mese' }],
  [/^([\d.,]+) جنيه \/ سنة$/u, { en: '$1 EGP / year', fr: '$1 EGP / an', es: '$1 EGP / año', tr: '$1 EGP / yıl', it: '$1 EGP / anno' }],
  [/^([\d.,]+) عضو$/u, { en: '$1 members', fr: '$1 membres', es: '$1 miembros', tr: '$1 üye', it: '$1 membri' }],

  [/^فك الحظر عن «(.+)»؟$/u, 'Unban "$1"?'],
  [/^تم فك الحظر عن (.+)$/u, 'Unbanned $1'],
  [/^حذف المقطع «(.+)» وكل الأشخاص المربوطين بيه؟$/u, 'Delete track "$1" and all its member assignments?'],
  [/^فيه روم بنفس الاسم \((.+)\) واتختار بدل ما نعمل نسخة\. لا تنسى «حفظ التغييرات»\.$/u, 'An existing channel ($1) was selected instead of creating a duplicate. Remember to save changes.'],
  [/^اتعمل الروم «(.+)» واتختار\. لا تنسى «حفظ التغييرات»\.$/u, 'Channel "$1" was created and selected. Remember to save changes.'],
  [/^تعذّر تحميل المحظورين \((\d+)\)$/u, 'Could not load banned members ($1)'],
  [/^إرسال لـ (\d+)$/u, 'Send to $1'],
  [/^اتبعتت الرسالة لـ (\d+) وفشلت لـ (\d+)(.*)$/u, 'Message sent to $1, failed for $2$3'],
  [/^اتبعتت لـ (\d+) وفشلت لـ (\d+)(.*)$/u, 'Sent to $1, failed for $2$3'],
  [/^وصلت للحد \(60 رسالة في الساعة، باقي (.+)\)\. استنى شوية\.$/u, 'Hourly limit reached (60 messages, $1 remaining). Please wait.'],
  [/^الحد الأقصى (\d+) عضو(?: في المرة)?\.$/u, 'Maximum $1 members at a time.'],
  [/^الحد الأقصى (\d+) مقطع\.$/u, 'Maximum $1 tracks.'],
  [/^الملف أكبر من (\d+) ميجا \(أقصى حد\)\.$/u, 'The file exceeds the $1 MB limit.'],
  [/^المقطع لازم يكون (\d+) دقايق أو أقل\.$/u, 'The track must be $1 minutes or shorter.'],
  [/^المقطع لازم يكون (\d+) ثانية أو أقل\.$/u, 'The track must be $1 seconds or shorter.'],
  [/^مساحة المقاطع الكلية وصلت (\d+) ميجا\. احذف مقطع قديم\.$/u, 'Total track storage reached $1 MB. Delete an old track.'],
  [/^المقطع (\d+) ثانية\. الحد الأقصى 3 دقايق\.$/u, 'The track is $1 seconds long. The limit is 3 minutes.'],
  [/^اتحدد أول (\d+) بس \(الحد الأقصى\)\.$/u, 'Only the first $1 were selected (maximum allowed).'],
  [/^بيرفع… (\d+)%$/u, 'Uploading… $1%'],
  [/^اتربط (\d+)(.*)$/u, 'Assigned $1$2'],
  [/^مفيش عضو بالـ ID ده في السيرفر\. \[(.+)\]$/u, 'No member with this ID in the server. [$1]'],
  [/^وفّر حتى (\d+)%$/u, 'Save up to $1%'],
  [/^أدفع سنويًا (\d+) جنيه$/u, 'Billed yearly: $1 EGP'],
  [/^(\d+) خدمة مجانية$/u, '$1 free services'],
];

let CUR = 'en';
function trText(raw) {
  const k = raw.trim();
  if (!k || !/[\u0600-\u06FF]/.test(k)) return null;
  let out = (CUR !== 'en' && EXTRA[CUR]?.[k]) || EN[k];
  if (!out) {
    for (const [pattern, replacement] of PATTERNS) {
      if (pattern.test(k)) {
        const rep = typeof replacement === 'string' ? replacement : (replacement[CUR] || replacement.en);
        out = k.replace(pattern, rep); break;
      }
    }
  }
  if (!out) {
    const m = k.match(/^([^\p{L}\p{N}\s]+)\s+(.+)$/u);
    const ex = (CUR !== 'en' && EXTRA[CUR]?.[m?.[2]]) || EN[m?.[2]];
    if (m && ex) out = `${m[1]} ${ex}`;
  }
  return out ? raw.replace(k, out) : null;
}
// ما نلمسش عنصر React لسه ماخلّصش الـhydration بتاعه (وإلا بيحصل Hydration error)
const hydrated = (el) => !el || Object.keys(el).some((k) => k.startsWith('__reactFiber') || k.startsWith('__reactProps'));
let pending = false;
function walk(root) {
  pending = false;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && SKIP.has(n.parentElement.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) { const o = trText(n.nodeValue); if (!o) continue; if (!hydrated(n.parentElement)) { pending = true; continue; } n.nodeValue = o; }
  if (root.querySelectorAll) {
    root.querySelectorAll('[placeholder],[title],[aria-label]').forEach((el) => {
      if (!hydrated(el)) { pending = true; return; }
      for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const o = trText(v); if (o) el.setAttribute(a, o); } }
    });
  }
}

const LANG_IDS = ['ar', 'en', 'fr', 'es', 'tr', 'it'];
export default function LangDom({ lang }) {
  useEffect(() => {
    // الصفحات التسويقية الثابتة (force-static) بتترندر عربي دايمًا عشان تتكاش بأمان،
    // فبنسترجع لغة المستخدم المحفوظة من الكوكي على العميل ونترجم بيها.
    let eff = lang;
    if (eff === 'ar') {
      const m = document.cookie.match(/(?:^|;\s*)lang=([a-z]{2})(?:;|$)/);
      if (m && LANG_IDS.includes(m[1])) eff = m[1];
    }
    if (eff === 'ar') return undefined;
    document.documentElement.lang = eff;
    document.documentElement.dir = 'ltr';
    CUR = eff;
    let t = null;
    const run = () => { t = null; walk(document.body); if (pending) t = requestAnimationFrame(() => setTimeout(run, 250)); const o = trText(document.title); if (o) document.title = o; };
    run();
    const mo = new MutationObserver(() => { if (!t) t = requestAnimationFrame(run); });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => { mo.disconnect(); if (t) cancelAnimationFrame(t); };
  }, [lang]);
  return null;
}
