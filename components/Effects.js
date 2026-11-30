'use client';
import { useEffect } from 'react';

const GLOW_SEL = '.card, .svc, .server, .plan, .stat';
const reduce = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- كونفيتي ----
function confetti() {
  if (reduce()) return;
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1200';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const colors = ['#7c5cff', '#4f8cff', '#34d3ee', '#2ecc71', '#ffb84d', '#ff5c7a'];
  const ox = innerWidth / 2, oy = innerHeight * 0.35;
  const ps = Array.from({ length: 110 }, () => {
    const a = Math.random() * Math.PI * 2, v = 5 + Math.random() * 9;
    return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, w: 6 + Math.random() * 6, h: 4 + Math.random() * 5, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: colors[(Math.random() * colors.length) | 0] };
  });
  const t0 = performance.now();
  (function frame(now) {
    const age = now - t0;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) {
      p.vy += .32; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - age / 1900); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (age < 1900) requestAnimationFrame(frame); else cv.remove();
  })(t0);
}

// ---- عدّاد الأرقام ----
function countUp(el) {
  if (el.dataset.cu) return; el.dataset.cu = '1';
  const txt = el.textContent.trim();
  const m = /^(-?[\d٬,]+(?:\.\d+)?)(.*)$/.exec(txt);
  if (!m) return;
  const raw = m[1].replace(/[٬,]/g, ''); const target = Number(raw);
  if (!isFinite(target) || target === 0 || Math.abs(target) > 1e12) return;
  const dec = (raw.split('.')[1] || '').length; const grouped = /[٬,]/.test(m[1]); const suffix = m[2];
  const fmt = (v) => (grouped ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec));
  if (reduce()) return;
  const run = () => {
    const t0 = performance.now(), dur = 1100;
    (function step(now) {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(target * e) + suffix;
      if (k < 1) requestAnimationFrame(step); else el.textContent = txt;
    })(t0);
  };
  el.textContent = fmt(0) + suffix;
  if (!('IntersectionObserver' in window)) { el.textContent = txt; return; }
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); run(); } }, { threshold: .3 });
  io.observe(el);
}

export default function Effects() {
  useEffect(() => {
    // توهج يتبع الماوس
    let raf = 0, last = null;
    const onMove = (e) => {
      const el = e.target.closest?.(GLOW_SEL); if (!el) return;
      last = { el, x: e.clientX, y: e.clientY };
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; const r = last.el.getBoundingClientRect(); last.el.style.setProperty('--mx', `${last.x - r.left}px`); last.el.style.setProperty('--my', `${last.y - r.top}px`); });
    };
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (fine && !reduce()) document.addEventListener('pointermove', onMove, { passive: true });

    // تولتيب مخصصة بدل تولتيب المتصفح
    let tip = null, tipEl = null;
    const hideTip = () => { if (tip) tip.style.opacity = '0'; tipEl = null; };
    const showTip = (el, text) => {
      if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
      tip.textContent = text; tip.style.opacity = '0'; tip.style.left = '0px'; tip.style.top = '0px';
      const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
      let x = r.left + r.width / 2 - tw / 2; x = Math.max(8, Math.min(innerWidth - tw - 8, x));
      let y = r.top - th - 8; if (y < 8) y = r.bottom + 8;
      tip.style.left = `${x}px`; tip.style.top = `${y}px`; tip.style.opacity = '1'; tipEl = el;
    };
    const onOver = (e) => {
      const el = e.target.closest?.('[title],[data-tip]'); if (!el) return;
      if (el.hasAttribute('title')) { const t = el.getAttribute('title'); el.removeAttribute('title'); if (t) { el.dataset.tip = t; if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', t); } }
      if (el.dataset.tip) showTip(el, el.dataset.tip);
    };
    const onOut = (e) => { if (tipEl && !tipEl.contains(e.relatedTarget)) hideTip(); };
    if (fine) { document.addEventListener('pointerover', onOver); document.addEventListener('pointerout', onOut); document.addEventListener('pointerdown', hideTip); addEventListener('scroll', hideTip, { passive: true, capture: true }); }

    // مراقبة DOM: كونفيتي عند رسالة «تم الحفظ» + عدّاد للأرقام
    const seen = new WeakSet(); let timer = 0;
    const scan = () => {
      document.querySelectorAll('.msg.ok').forEach((n) => { if (!seen.has(n)) { seen.add(n); if (/تم الحفظ|Saved|^\s*(تم|اتحفظ|اتضاف|اتبعت|اتسجل)/.test(n.textContent)) confetti(); } });
      document.querySelectorAll('.stat .value, .count-up').forEach(countUp);
    };
    scan();
    const mo = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(scan, 60); });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => { document.removeEventListener('pointermove', onMove); document.removeEventListener('pointerover', onOver); document.removeEventListener('pointerout', onOut); document.removeEventListener('pointerdown', hideTip); removeEventListener('scroll', hideTip, true); tip?.remove(); mo.disconnect(); clearTimeout(timer); };
  }, []);
  return null;
}
