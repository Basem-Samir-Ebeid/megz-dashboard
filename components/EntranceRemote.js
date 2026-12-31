'use client';
import { AxSelect, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useRef, useState } from 'react';

// تشغيل مقطع دخول يدويًا لعضو في أي سيرفر البوت فيه: اختيار سيرفر ← عضو
// (اللي في رومات صوتية دلوقتي بييجوا من البوت نفسه، أو بحث بالاسم/الـID) ← مقطع ← تشغيل.
// التنفيذ عن طريق جسر bot_commands وبنستنى نتيجته ونعرضها هنا.
export default function EntranceRemote({ guildId }) {
  const api = `/api/guilds/${guildId}/entrance-remote`;
  const [guilds, setGuilds] = useState([]);
  const [online, setOnline] = useState(true);
  const [target, setTarget] = useState('');
  const [tracks, setTracks] = useState([]);
  const [trackId, setTrackId] = useState('');
  const [voice, setVoice] = useState(null); // null = بيحمّل، [] = مفيش حد في صوت
  const [member, setMember] = useState(null);
  const [qy, setQy] = useState('');
  const [found, setFound] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const timer = useRef(null);

  async function pollCmd(id, tries = 25) {
    for (let i = 0; i < tries; i++) {
      await new Promise((r) => setTimeout(r, 1200));
      try {
        const r = await fetch(`${api}?cmd=${id}`); const j = await r.json();
        if (r.ok && j.command && j.command.status !== 'pending' && j.command.status !== 'running') return j.command;
      } catch { /* كمّل المحاولة */ }
    }
    return null;
  }

  useEffect(() => {
    (async () => {
      try { const r = await fetch(api); const j = await r.json(); if (r.ok) { setGuilds(j.guilds || []); setOnline(!!j.online); } } catch { /* ignore */ }
    })();
  }, []);

  async function loadVoice(t) {
    setVoice(null);
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'voice', guild_id: t }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setVoice([]); return; }
      const cmd = await pollCmd(j.id);
      if (cmd && cmd.status === 'done') { try { setVoice(JSON.parse(cmd.result || '[]')); } catch { setVoice([]); } }
      else setVoice([]);
    } catch { setVoice([]); }
  }

  async function chooseGuild(t) {
    setTarget(t); setMember(null); setFound([]); setQy(''); setTrackId(''); setMsg(null); setVoice(null); setTracks([]);
    if (!t) return;
    try { const r = await fetch(`${api}?guild=${t}`); const j = await r.json(); if (r.ok) setTracks(j.tracks || []); } catch { /* ignore */ }
    loadVoice(t);
  }

  function search(v) {
    setQy(v); clearTimeout(timer.current);
    const t = v.trim();
    if (!target || (t.length < 2 && !/^\d{17,20}$/.test(t))) { setFound([]); return; }
    timer.current = setTimeout(async () => {
      try { const r = await fetch(`${api}?guild=${target}&q=${encodeURIComponent(t)}`); const j = await r.json(); setFound(r.ok ? j.members || [] : []); } catch { /* ignore */ }
    }, 350);
  }

  async function play() {
    if (!target || !member || !trackId || busy) return;
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'play', guild_id: target, user_id: member.id, track_id: Number(trackId) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, t: j.error || 'حصل خطأ' }); setBusy(false); return; }
      const cmd = await pollCmd(j.id, 40);
      if (!cmd) setMsg({ ok: false, t: 'البوت مأكّدش التنفيذ — اتأكد إنه أونلاين وجرّب تاني.' });
      else if (cmd.status === 'done') setMsg({ ok: true, t: cmd.result || 'اتشغّلت ✅' });
      else setMsg({ ok: false, t: cmd.result || 'فشل التنفيذ' });
    } catch { setMsg({ ok: false, t: 'مشكلة في الاتصال' }); }
    setBusy(false);
  }

  const chip = (m, extra) => (
    <button key={m.id} type="button" className={`btn sm ${member?.id === m.id ? 'primary' : 'ghost'}`} disabled={busy}
      onClick={() => setMember(member?.id === m.id ? null : m)} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
      {m.avatar ? <img src={m.avatar} alt="" width={18} height={18} style={{ borderRadius: '50%' }} /> : null}
      {m.name}{extra || ''}
    </button>
  );

  return (
    <AxCard className="card" style={{ marginTop: 16 }}>
      <h2>🎙️ تشغيل دخلة في أي سيرفر</h2>
      <p className="muted" style={{ margin: '4px 0 14px' }}>شغّل مقطع دخول لأي عضو في أي سيرفر البوت فيه، مرة واحدة دلوقتي. البوت بيدخل روم العضو الصوتي ويشغّل المقطع ويخرج — وبيتخطى لو فيه موسيقى شغالة أو البوت مشغول.</p>
      {!online && <div className="msg err" style={{ marginBottom: 12 }}>البوت أوفلاين دلوقتي، الأوامر مش هتتنفّذ.</div>}
      <div className="item-grid">
        <div className="field"><label className="lbl">السيرفر</label>
          <AxSelect value={target} onChange={(e) => chooseGuild(e.target.value)}>
            <option value="">— اختار سيرفر —</option>
            {guilds.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.members ?? '؟'} عضو)</option>)}
          </AxSelect></div>
        <div className="field"><label className="lbl">المقطع (مقاطع السيرفر المختار)</label>
          <AxSelect value={trackId} onChange={(e) => setTrackId(e.target.value)} disabled={!target}>
            <option value="">— اختار مقطع —</option>
            {tracks.map((t) => <option key={t.id} value={t.id}>🎵 {t.name} ({Number(t.seconds).toFixed(1)} ث)</option>)}
          </AxSelect>
          {target && !tracks.length && <div className="hint">السيرفر ده معندوش مقاطع دخول لسه — المقاطع بتتضاف لكل سيرفر من صفحة الخدمة بتاعته.</div>}</div>
      </div>

      {target && (
        <div className="field" style={{ marginTop: 12 }}><label className="lbl">العضو</label>
          {voice === null ? <div className="muted">بيجيب اللي في الرومات الصوتية…</div> : voice.length > 0 && (
            <>
              <div className="muted" style={{ marginBottom: 6 }}>🔊 في رومات صوتية دلوقتي:</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                {voice.map((m) => chip(m, m.channel ? ` · 🔊 ${m.channel}` : ''))}
              </div>
            </>
          )}
          {member ? (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', padding: '3px 10px', border: '1px solid var(--border)', borderRadius: 999 }}>
                {member.avatar ? <img src={member.avatar} alt="" width={18} height={18} style={{ borderRadius: '50%' }} /> : null}{member.name}
                <button type="button" aria-label="شيل" onClick={() => setMember(null)} style={{ background: 'none', border: 0, cursor: 'pointer', color: 'inherit', padding: 0 }}>✕</button>
              </span>
            </div>
          ) : (
            <>
              <AxTextInput type="text" value={qy} placeholder="أو ابحث عن عضو بالاسم / الـ ID…" onChange={(e) => search(e.target.value)} />
              {found.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  {found.map((m) => chip(m, m.username ? ` · @${m.username}` : ''))}
                </div>
              )}
            </>
          )}
          <button type="button" className="btn ghost sm" style={{ marginTop: 10 }} disabled={busy} onClick={() => loadVoice(target)}>🔄 تحديث اللي في الصوت</button>
        </div>
      )}

      <button className="btn primary" style={{ marginTop: 14 }} disabled={busy || !target || !member || !trackId} onClick={play}>
        {busy ? 'بيتنفّذ…' : '▶️ تشغيل الدخلة'}
      </button>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginTop: 10 }}>{msg.t}</div>}
    </AxCard>
  );
}
