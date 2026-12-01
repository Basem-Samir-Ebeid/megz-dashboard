'use client';
import { useEffect, useRef } from 'react';

// خلفية نجوم متحركة لهيرو الصفحة الرئيسية. تراعي prefers-reduced-motion.
export default function StarsCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    let stars = [], raf, w, h;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.floor((w * h) / 4500);
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        r: Math.random() * 1.3 + 0.3, p: Math.random() * Math.PI * 2,
        s: 0.4 + Math.random() * 0.8,
      }));
    }
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      for (const st of stars) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t / 1400 * st.s + st.p));
        ctx.globalAlpha = a;
        ctx.fillStyle = '#cfd6ff';
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    }
    resize();
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) draw(0), cancelAnimationFrame(raf); else raf = requestAnimationFrame(draw);
    const onR = () => resize();
    window.addEventListener('resize', onR);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onR); };
  }, []);
  return <canvas ref={ref} className="stars-canvas" aria-hidden="true" />;
}
