'use client';
import { useEffect, useRef, useState } from 'react';

// أوفرلاي OBS: خلفية شفافة، تنبيه واحد في المرة بيظهر بحركة هادية ويمشي،
// وTTS (نطق) لتنبيهات type='tts' بصوت عربي لو متاح في المتصفح/OBS.
const META = {
  live: { icon: '🔴', title: 'البث بدأ', color: '#ff5c7a' },
  follow: { icon: '💜', title: 'متابع جديد', color: '#a970ff' },
  levelup: { icon: '⭐', title: 'مستوى جديد', color: '#ffb84d' },
  song: { icon: '🎵', title: 'طلب أغنية', color: '#2ea8ff' },
  prediction: { icon: '🔮', title: 'توقع', color: '#c26bff' },
  queue: { icon: '🎮', title: 'قائمة اللعب', color: '#2ecc71' },
  tts: { icon: '🔊', title: 'رسالة صوتية', color: '#19c9b8' },
  test: { icon: '🎥', title: 'تنبيه تجريبي', color: '#7c5cff' },
};

function speak(text) {
  try {
    const synth = window.speechSynthesis;
    if (!synth || !text) return;
    const u = new SpeechSynthesisUtterance(String(text).slice(0, 300));
    const voices = synth.getVoices() || [];
    const ar = voices.find((v) => /^ar/i.test(v.lang || ''));
    if (ar) u.voice = ar;
    u.lang = ar?.lang || 'ar-EG';
    u.rate = 1;
    synth.speak(u);
  } catch { /* OBS ممكن يمنع الصوت لحد تفاعل — التنبيه البصري شغال برضه */ }
}

export default function OverlayClient({ token }) {
  const [current, setCurrent] = useState(null);
  const queueRef = useRef([]);
  const showingRef = useRef(false);
  const cursorRef = useRef(null);
  const ttsRef = useRef(false);

  useEffect(() => {
    let dead = false;
    let timer = null;

    const showNext = () => {
      if (dead) return;
      const ev = queueRef.current.shift();
      if (!ev) { showingRef.current = false; setCurrent(null); return; }
      showingRef.current = true;
      setCurrent(ev);
      if (ev.type === 'tts' && ttsRef.current) speak(ev.message || ev.username);
      setTimeout(showNext, 6000);
    };

    const poll = async () => {
      try {
        const qs = cursorRef.current === null ? '' : `?after=${encodeURIComponent(cursorRef.current)}`;
        const r = await fetch(`/api/overlay/${encodeURIComponent(token)}${qs}`, { cache: 'no-store' });
        if (r.status === 404) return; // توكن اتجدّد/اتلغى — وقّف البولينج وسيب الشاشة فاضية
        if (r.ok) {
          const j = await r.json();
          ttsRef.current = !!j.tts_enabled;
          if (j.cursor !== undefined) cursorRef.current = j.cursor;
          for (const ev of j.events || []) queueRef.current.push(ev);
          if (!showingRef.current && queueRef.current.length) showNext();
        }
      } catch { /* شبكة وقعت لحظة — المحاولة الجاية بعد 3 ثواني */ }
      if (!dead) timer = setTimeout(poll, 3000);
    };
    poll();
    // تحميل الأصوات بدري عشان الصوت العربي يكون جاهز أول مرة
    try { window.speechSynthesis?.getVoices(); } catch { /* ignore */ }
    return () => { dead = true; if (timer) clearTimeout(timer); };
  }, [token]);

  const meta = current ? (META[current.type] || META.test) : null;
  return (
    <div className="megz-overlay" dir="rtl">
      <style>{`
        html, body { background: transparent !important; }
        .site-footer, .splash { display: none !important; }
        body::before, body::after { display: none !important; }
        body { overflow: hidden; }
        .megz-overlay { position: fixed; inset: 0; pointer-events: none; font-family: Cairo, system-ui, sans-serif; }
        .megz-alert {
          position: absolute; top: 48px; inset-inline-start: 50%;
          transform: translateX(50%);
          display: flex; align-items: center; gap: 16px;
          max-width: min(720px, 92vw); padding: 18px 26px;
          background: rgba(14, 14, 26, .88); color: #fff;
          border: 1px solid rgba(255,255,255,.14); border-inline-start: 5px solid var(--alert-c, #7c5cff);
          border-radius: 18px; box-shadow: 0 18px 50px rgba(0,0,0,.45);
          animation: megz-alert-in .45s cubic-bezier(.22,1,.36,1) both,
                     megz-alert-out .5s ease 5.4s both;
        }
        [dir="rtl"] .megz-alert { transform: translateX(50%); }
        .megz-alert .ico { font-size: 2.4rem; line-height: 1; }
        .megz-alert .t { font-size: 1rem; font-weight: 700; color: var(--alert-c, #a994ff); }
        .megz-alert .u { font-size: 1.6rem; font-weight: 900; line-height: 1.25; word-break: break-word; }
        .megz-alert .m { font-size: 1.1rem; opacity: .92; word-break: break-word; }
        @keyframes megz-alert-in {
          from { opacity: 0; transform: translateX(50%) translateY(-26px) scale(.96); }
          to { opacity: 1; transform: translateX(50%) translateY(0) scale(1); }
        }
        @keyframes megz-alert-out {
          from { opacity: 1; }
          to { opacity: 0; transform: translateX(50%) translateY(-18px) scale(.97); }
        }
      `}</style>
      {current && meta && (
        <div key={current.id} className="megz-alert" style={{ '--alert-c': meta.color }}>
          <div className="ico" aria-hidden="true">{meta.icon}</div>
          <div>
            <div className="t">{meta.title}</div>
            {current.username && <div className="u">{current.username}</div>}
            {current.message && <div className="m">{current.message}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
