'use client';
import { useState } from 'react';
import FCard from './FCard';

export default function StateControls({ guildId, service, enabled, commands, disabledCommands }) {
  const [on, setOn] = useState(enabled);
  const [dis, setDis] = useState(disabledCommands);
  const [msg, setMsg] = useState(null);

  async function save(nextOn, nextDis) {
    setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/state/${service}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: nextOn, disabled_commands: nextDis }),
      });
      setMsg(r.ok ? { ok: true, t: 'تم ✅' } : { ok: false, t: 'حصل خطأ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
  }
  const toggleService = (v) => { setOn(v); save(v, dis); };
  const toggleCmd = (name) => { const n = dis.includes(name) ? dis.filter((x) => x !== name) : [...dis, name]; setDis(n); save(on, n); };

  return (
    <FCard icon="⚡" title="التفعيل والأوامر" style={{ marginBottom: 16 }}>
      <div className="row state-row">
        <div><b>تفعيل الخدمة</b><div className="muted" style={{ fontSize: '.8rem' }}>لو اتقفلت، البوت بيتجاهل الخدمة دي بالكامل في السيرفر.</div></div>
        <label className="switch"><input type="checkbox" checked={on} onChange={(e) => toggleService(e.target.checked)} /><span /></label>
      </div>
      {commands?.length > 0 && (
        <>
          <div className="mini" style={{ margin: "14px 0 4px" }}>الأوامر</div>
          {commands.map((c) => (
            <div key={c.name} className="row cmd">
              <code>/{c.label}</code>
              <label className="switch"><input type="checkbox" checked={!dis.includes(c.name)} onChange={() => toggleCmd(c.name)} /><span /></label>
            </div>
          ))}
          <p className="muted" style={{ fontSize: '.8rem', marginTop: 6 }}>تقدر كمان تحدد الرومات اللي الخدمة تشتغل فيها من «القنوات».</p>
        </>
      )}
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>{msg.t}</div>}
    </FCard>
  );
}
