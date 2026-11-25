'use client';
import { useEffect, useRef, useState } from 'react';

let push = null;
const queue = [];
const emit = (item) => { if (push) push(item); else queue.push(item); };

// بديل confirm(): await ask('...') => true | false
export function ask(message, opts = {}) {
  return new Promise((resolve) => emit({ kind: 'confirm', message: String(message), opts, resolve }));
}
// بديل alert(): رسالة سريعة (toast)
export function notify(message, type = 'info') {
  emit({ kind: 'toast', message: String(message), type });
}

const en = () => typeof document !== 'undefined' && document.documentElement.lang === 'en';
const ICON = {
  danger: <path d="M12 3.5 2.8 19.5h18.4L12 3.5ZM12 10v4.5M12 17.2v.3" />,
  ask: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 1.9M12 17v.2" /></>,
  ok: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16.5 9.5" /></>,
  err: <><circle cx="12" cy="12" r="9" /><path d="M9 9l6 6M15 9l-6 6" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.2" /></>,
};
const Ico = ({ n }) => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{ICON[n]}</svg>;

export default function DialogHost() {
  const [cur, setCur] = useState(null);
  const [toasts, setToasts] = useState([]);
  const okRef = useRef(null);
  const pending = useRef([]);

  useEffect(() => {
    const show = (item) => {
      if (item.kind === 'toast') {
        const id = Math.random().toString(36).slice(2);
        setToasts((t) => [...t.slice(-3), { id, ...item }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
      } else setCur((c) => { if (c) { pending.current.push(item); return c; } return item; });
    };
    push = show;
    while (queue.length) show(queue.shift());
    const nativeAlert = window.alert;
    window.alert = (m) => notify(m);
    return () => { push = null; window.alert = nativeAlert; };
  }, []);

  function close(v) {
    cur?.resolve(v);
    setCur(pending.current.shift() || null);
  }
  useEffect(() => {
    if (!cur) return;
    okRef.current?.focus();
    const k = (e) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const E = en();
  const danger = cur && (cur.opts.danger ?? /⚠️|حذف|تحذف|مسح|إزالة|تصفير|إلغاء|إيقاف/.test(cur.message));
  const text = cur ? cur.message.replace(/^\s*⚠️\s*/, '') : '';
  return (
    <>
      {cur && (
        <div className="dlg-back" onMouseDown={(e) => e.target === e.currentTarget && close(false)}>
          <div className={`dlg ${danger ? 'danger' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="dlg-t">
            <div className="dlg-ico"><Ico n={danger ? 'danger' : 'ask'} /></div>
            <h3 id="dlg-t">{cur.opts.title || (danger ? (E ? 'Confirm action' : 'تأكيد الإجراء') : (E ? 'Are you sure?' : 'تأكيد'))}</h3>
            <p>{text}</p>
            <div className="dlg-actions">
              <button ref={okRef} className={`btn ${danger ? 'danger' : 'primary'}`} onClick={() => close(true)}>{cur.opts.okText || (E ? 'Confirm' : 'تأكيد')}</button>
              <button className="btn ghost" onClick={() => close(false)}>{cur.opts.cancelText || (E ? 'Cancel' : 'إلغاء')}</button>
            </div>
          </div>
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}><Ico n={t.type === 'ok' ? 'ok' : t.type === 'err' ? 'err' : 'info'} /><span>{t.message}</span></div>
        ))}
      </div>
    </>
  );
}
