'use client';
import { useEffect, useRef } from 'react';
import WT from '../lib/welcomeTemplates.js';

let avatarCanvas = null;
// صورة عضو شكلية للمعاينة
function sampleAvatar() {
  if (avatarCanvas || typeof document === 'undefined') return avatarCanvas;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const a = c.getContext('2d'); const g = a.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#f59e0b'); g.addColorStop(1, '#ec4899');
  a.fillStyle = g; a.fillRect(0, 0, 256, 256); a.fillStyle = '#fff'; a.beginPath(); a.arc(128, 100, 46, 0, 7); a.fill(); a.beginPath(); a.ellipse(128, 230, 80, 60, 0, 0, 7); a.fill();
  return (avatarCanvas = c);
}

const imgCache = new Map();
function loadImg(src) {
  if (!src) return Promise.resolve(null);
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }));
  return imgCache.get(src);
}

// بيرسم القالب بنفس كود البوت (lib/welcomeTemplates.js). scale: 1 = 1024×420
export default function TemplateCanvas({ opts, scale = 0.5, className = '' }) {
  const ref = useRef(null);
  const key = JSON.stringify(opts);
  useEffect(() => {
    let dead = false;
    (async () => {
      try { await Promise.all([document.fonts.load('700 40px Cairo'), document.fonts.load('400 28px Cairo')]); } catch { /* */ }
      const bgImage = await loadImg(opts.bgUrl);
      if (dead || !ref.current) return;
      const cv = ref.current, ctx = cv.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.scale(scale, scale);
      WT.draw(ctx, { ...opts, avatar: sampleAvatar(), bgImage, font: 'Cairo, sans-serif' });
    })();
    return () => { dead = true; };
  }, [key, scale]);
  return <canvas ref={ref} className={`tcv ${className}`} width={Math.round(WT.W * scale)} height={Math.round(WT.H * scale)} />;
}
