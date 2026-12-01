'use client';
import { useEffect, useRef } from 'react';

// خلفية نجوم متحركة لهيرو الصفحة الرئيسية. النجوم بتتحرك مع حركة الماوس (بارالاكس)
// وبتبرق أكتر جنب المؤشر. تراعي prefers-reduced-motion.
export default function StarsCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    let stars = [], raf, w, h;
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, in: false };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.floor((w * h) / 4500);
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        r: Math.random() * 1.3 + 0.3, p: Math.random() * Math.PI * 2,
        s: 0.4 + Math.random() * 0.8, d: 0.3 + Math.random() * 1.2,
      }));
    }
    function draw(t) {
      mouse.x += (mouse.tx - mouse.x) * 0.06;
      mouse.y += (mouse.ty - mouse.y) * 0.06;
      const ox = (mouse.x - 0.5) * 36, oy = (mouse.y - 0.5) * 24;
      const mx = mouse.x * w, my = mouse.y * h;
      ctx.clearRect(0, 0, w, h);
      for (const st of stars) {
        const sx = st.x - ox * st.d, sy = st.y - oy * st.d;
        let a = 0.35 + 0.65 * Math.abs(Math.sin(t / 1400 * st.s + st.p));
        if (mouse.in) {
          const dist = Math.hypot(sx - mx, sy - my);
          if (dist < 160) a = Math.min(1, a + (1 - dist / 160) * 0.7);
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = '#cfd6ff';
        ctx.beginPath(); ctx.arc(sx, sy, st.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    }
    resize();
    const host = cv.parentElement;
    const onMove = (e) => {
      const r = cv.getBoundingClientRect();
      mouse.tx = (e.clientX - r.left) / r.width; mouse.ty = (e.clientY - r.top) / r.height; mouse.in = true;
    };
    const onLeave = () => { mouse.in = false; mouse.tx = 0.5; mouse.ty = 0.5; };
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) { draw(0); cancelAnimationFrame(raf); }
    else {
      raf = requestAnimationFrame(draw);
      host?.addEventListener('pointermove', onMove);
      host?.addEventListener('pointerleave', onLeave);
    }
    const onR = () => resize();
    window.addEventListener('resize', onR);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onR);
      host?.removeEventListener('pointermove', onMove);
      host?.removeEventListener('pointerleave', onLeave);
    };
  }, []);
  return <canvas ref={ref} className="stars-canvas" aria-hidden="true" />;
}
