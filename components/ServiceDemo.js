'use client';
import { useEffect, useRef, useState } from 'react';

// ديمو تفاعلي: اختار خدمة وشوف البوت المختص بيرد إزاي (محاكاة شكل ديسكورد)
const DEMOS = [
  { id: 'music', label: '🎤 موسيقى', bot: 'MeGz Pop', color: '#f5c542', user: '/play عمرو دياب — تملي معاك', reply: '🎶 شغّلت «تملي معاك» في روم الموسيقى، واتضافت للقائمة. دوس ⏭️ للتخطي أو ⏸️ للإيقاف المؤقت.' },
  { id: 'islamic', label: '📖 قرآن وإسلامي', bot: 'MeGz Islamic', color: '#3ba55d', user: '/quran تشغيل', reply: '📖 إذاعة القرآن اشتغلت بصوت مشاري راشد العفاسي، وهنكمّل من مكان ما وقفنا. موعد الأذان الجاي هيوصلك في روم التنبيهات.' },
  { id: 'voice', label: '🛡️ حارس الصوت', bot: 'MeGz Voice', color: '#5865f2', user: 'حالة حارس الصوت', reply: '🛡️ حارس الصوت شغال وبيتنقل بين الرومات. أي إساءة صوتية هتتاخد عليها إجراء تلقائي حسب إعداداتك.' },
  { id: 'mod', label: '👑 إشراف', bot: 'البوت الرئيسي', color: '#eb459e', user: '/timeout @سبامر 10m روابط مزعجة', reply: '✅ اتعمل تايم أوت 10 دقائق، واتسجل في سجل الإشراف، واتبعتله رسالة خاصة بالسبب.' },
  { id: 'tickets', label: '🎫 تذاكر', bot: 'البوت الرئيسي', color: '#fee75c', user: 'دوس زرار «افتح تذكرة»', reply: '🎫 اتفتحت قناة خاصة بيك وبفريق الدعم بس. اكتب مشكلتك هنا وهنرد عليك على طول.' },
  { id: 'levels', label: '⭐ مستويات', bot: 'البوت الرئيسي', color: '#f5c542', user: '/rank', reply: '⭐ مستواك 12 — باقيلك 340 XP على المستوى الجاي. كارت الرانك بتاعك جاهز بثيمك المختار.' },
];

export default function ServiceDemo() {
  const [sel, setSel] = useState(DEMOS[0]);
  const [phase, setPhase] = useState(2); // 0 كتابة المستخدم، 1 البوت بيكتب، 2 الرد ظهر
  const timer = useRef(null);
  const pick = (d) => {
    setSel(d); setPhase(0);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPhase(1), 650);
    timer.current = setTimeout(() => setPhase(2), 1500);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <section className="home-demo" id="demo" style={{ marginTop: 40 }}>
      <h2 className="home-features-title">جرّب بنفسك: اختار خدمة وشوف الرد</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 16 }}>
        {DEMOS.map((d) => (
          <button key={d.id} type="button" onClick={() => pick(d)} aria-pressed={sel.id === d.id}
            className={sel.id === d.id ? 'btn primary sm' : 'btn ghost sm'}>{d.label}</button>
        ))}
      </div>
      <div role="log" aria-live="polite" style={{ maxWidth: 640, margin: '0 auto', background: 'linear-gradient(160deg,#1e0a33,#12071f)', border: '1px solid rgba(245,197,66,.3)', borderRadius: 16, padding: 18, color: '#fff', minHeight: 150 }}>
        <p style={{ margin: '0 0 12px' }}><b style={{ color: '#f5c542' }}>إنت</b> <span className="muted">الآن</span><br />{sel.user}</p>
        {phase === 1 && <p className="muted" style={{ margin: 0 }}>{sel.bot} بيكتب…</p>}
        {phase === 2 && (
          <p style={{ margin: 0 }}>
            <b style={{ color: sel.color }}>{sel.bot}</b> <span style={{ background: '#5865f2', borderRadius: 4, padding: '0 5px', fontSize: 11 }}>BOT</span> <span className="muted">الآن</span>
            <br />{sel.reply}
          </p>
        )}
      </div>
      <p className="muted" style={{ textAlign: 'center', marginTop: 12 }}>ده مثال توضيحي لشكل الرد — التجربة الحقيقية في سيرفرنا أو بعد إضافة العيلة لسيرفرك.</p>
    </section>
  );
}
