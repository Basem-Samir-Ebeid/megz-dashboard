'use client';
import { AxSelect, AxTable, AxTextArea, AxTextInput, AxRangeInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useRef, useState } from 'react';
import { ask } from './Dialog';

const FILTERS = [['bassboost','Bassboost 🔊','bassboost'],['nightcore','Nightcore ⚡','nightcore'],['8d','8D 🎧','8D'],['karaoke','Karaoke 🎤','karaoke'],['vaporwave','Vaporwave 🌆','vaporwave'],['lofi','Lo-Fi 📻','lofi']];
const fmt = (ms) => { const s = Math.max(0, Math.floor((ms || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export default function MusicControl({ guildId }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [query, setQuery] = useState('');
  const [vol, setVol] = useState(null);
  const [playlists, setPlaylists] = useState([]);
  const [voiceChannels, setVoiceChannels] = useState([]);
  const [plName, setPlName] = useState('');
  const [plItems, setPlItems] = useState('');
  const [plEditId, setPlEditId] = useState(null);
  const [plChannel, setPlChannel] = useState('');
  const volTimer = useRef(null);
  const [targetBot, setTargetBot] = useState(() => { try { const scope = localStorage.getItem('megz_bot'); if (['pop','rock','jazz'].includes(scope)) return scope; const v = localStorage.getItem(`megz-music-bot-${guildId}`); return ['main','pop','rock','jazz'].includes(v) ? v : 'main'; } catch { return 'main'; } });

  async function load() {
    try { const r = await fetch(`/api/guilds/${guildId}/music?bot=${targetBot}`); const j = await r.json(); if (r.ok) setData(j); else setErr(j.error || 'حصل خطأ'); } catch {}
  }
  async function loadPlaylists() {
    try { const r = await fetch(`/api/guilds/${guildId}/music/playlists`); const j = await r.json();
      if (r.ok) { setPlaylists(j.playlists || []); setVoiceChannels(j.voiceChannels || []);
        setPlChannel((cur) => cur || j.voiceChannels?.[0]?.id || ''); } } catch {}
  }
  async function plAct(body) {
    setErr(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/music/playlists`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, target_bot: targetBot }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error || 'حصل خطأ'); return false; }
      await loadPlaylists(); setTimeout(load, 2500); return true;
    } catch { setErr('مشكلة في الاتصال'); return false; }
  }
  useEffect(() => {
    load(); loadPlaylists();
    const t = setInterval(() => { if (!document.hidden) load(); }, 10000);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [targetBot]);

  async function act(action, extra = {}) {
    setErr(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/music`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, target_bot: targetBot, ...extra }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error || 'حصل خطأ');
      else setTimeout(load, 2500);
    } catch { setErr('مشكلة في الاتصال'); }
  }

  const st = data?.state;
  const last = data?.commands?.[0];
  const volume = vol ?? st?.volume ?? 50;
  return (
    <>
      <AxCard className="card" style={{ marginBottom: 16, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <label className="lbl" style={{ margin: 0 }}>🎧 بوت الموسيقى</label>
        <AxSelect value={targetBot} onChange={(e) => { setTargetBot(e.target.value); try { localStorage.setItem(`megz-music-bot-${guildId}`, e.target.value); } catch {} }}>
          <option value="main">الرئيسي</option><option value="pop">MeGz Pop (مجاني)</option><option value="rock">MeGz Rock 👑</option><option value="jazz">MeGz Jazz 👑</option>
        </AxSelect>
        <span className="hint">الأوامر بتروح للبوت المختار — Pop مجاني، وRock/Jazz للمشتركين 👑، وكل بوت يقدر يشغّل في روم مختلفة في نفس الوقت.</span>
        {data?.legacy_state && <span className="hint">حالة التشغيل المعروضة لسه من الصف المشترك القديم لحد ما يتحدث البوت.</span>}
      </AxCard>
      {data && !data.online && <div className="msg err" style={{ marginBottom: 12 }}>البوت المختار أوفلاين دلوقتي، الأوامر مش هتتنفّذ.</div>}
      <AxCard className="card" style={{ marginBottom: 16 }}>
        {!st ? (
          <div className="empty">مفيش حاجة شغالة دلوقتي. شغّل أغنية من تحت (لازم تكون في روم صوتي، أو البوت يكون في روم).</div>
        ) : (
          <>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              {st.thumbnail && <img src={st.thumbnail} alt="" style={{ width: 90, height: 90, borderRadius: 10, objectFit: 'cover' }} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="muted" style={{ fontSize: '.8rem' }}>{st.paused ? '⏸️ متوقفة مؤقتًا' : '🎶 شغالة دلوقتي'}{st.channel ? ` · 🔊 ${st.channel}` : ''}</div>
                <h2 style={{ margin: '2px 0' }}>{st.url ? <a href={st.url} target="_blank" rel="noreferrer">{st.title}</a> : st.title}</h2>
                <div className="muted">{st.author}</div>
              </div>
            </div>
            <div style={{ margin: '14px 0 6px', height: 8, borderRadius: 4, background: 'var(--panel2)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${Math.min(100, st.progress || 0)}%`, background: 'var(--accent)' }} />
            </div>
            <div className="muted" style={{ fontSize: '.8rem', display: 'flex', justifyContent: 'space-between' }}><span>{fmt(st.current)}</span><span>{fmt(st.total)}</span></div>
            <div className="item-actions" style={{ flexWrap: 'wrap', justifyContent: 'center', marginTop: 12 }}>
              <button className="btn" onClick={() => act('prev')}>⏮️</button>
              <button className="btn primary" onClick={() => act(st.paused ? 'resume' : 'pause')}>{st.paused ? '▶️ كمّل' : '⏸️ إيقاف مؤقت'}</button>
              <button className="btn" onClick={() => act('skip')}>⏭️ تخطي</button>
              <button className="btn" onClick={() => act('shuffle')}>🔀</button>
              <button className="btn ghost" onClick={async () => (await ask('إيقاف الموسيقى ومسح القائمة؟')) && act('stop')}>⏹️ إيقاف</button>
            </div>
            <div style={{ marginTop: 14 }}>
              <div className="lbl" style={{ marginBottom: 6 }}>🎚️ فلاتر الصوت (دمج لحد 3 معًا — دوس للتبديل)</div>
              <div className="item-actions" style={{ flexWrap: 'wrap', justifyContent: 'center', marginTop: 0 }}>
                {FILTERS.map(([key, label, dp]) => (
                  <button key={key} className={`btn ${(st.filters || []).includes(dp) ? 'primary' : ''}`} onClick={() => act('filter', { value: key })}>{label}</button>
                ))}
                <button className="btn ghost" onClick={() => act('filter', { value: 'off' })}>🚫 إيقاف الكل</button>
              </div>
            </div>
            <div className="item-grid" style={{ marginTop: 14 }}>
              <div className="field"><label className="lbl">الصوت: {volume}%</label>
                <AxRangeInput type="range" min="1" max="100" value={volume}
                  onChange={(e) => { const v = Number(e.target.value); setVol(v); clearTimeout(volTimer.current); volTimer.current = setTimeout(() => { act('volume', { value: v }); setTimeout(() => setVol(null), 4000); }, 500); }} /></div>
              <div className="field"><label className="lbl">التكرار</label>
                <AxSelect value={st.repeat ?? 0} onChange={(e) => act('loop', { value: ['off', 'track', 'queue'][Number(e.target.value)] })}>
                  <option value={0}>مقفول</option><option value={1}>الأغنية</option><option value={2}>القائمة</option></AxSelect></div>
            </div>
          </>
        )}
      </AxCard>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>إضافة أغنية</h2>
        <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 0 }}>
          <AxTextInput type="text" placeholder="اسم الأغنية أو رابط YouTube / SoundCloud / Spotify" maxLength={300} value={query} onChange={(e) => setQuery(e.target.value)} style={{ flex: 1 }}
            onKeyDown={(e) => { if (e.key === 'Enter' && query.trim()) { act('play', { query }); setQuery(''); } }} />
          <button className="btn primary" disabled={!query.trim()} onClick={() => { act('play', { query }); setQuery(''); }}>تشغيل</button>
        </div>
        <div className="hint">لو البوت مش في روم صوتي، بيدخل الروم اللي إنت فيه حاليًا على ديسكورد.</div>
      </AxCard>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>📻 بلاي ليستات السيرفر</h2>
        <div className="hint" style={{ marginBottom: 10 }}>ضيف أكتر من بلاي ليست كاملة: رابط قائمة YouTube / Spotify / SoundCloud، أو روابط/أسماء أغاني (سطر لكل عنصر). شغّلها فورًا في أي روم صوتية، أو من البوت بـ /playlist server.</div>
        <div className="field"><label className="lbl">اسم البلاي ليست</label>
          <AxTextInput type="text" maxLength={60} value={plName} onChange={(e) => setPlName(e.target.value)} placeholder="مثال: سهرة الخميس" /></div>
        <div className="field"><label className="lbl">العناصر (سطر لكل رابط قائمة أو أغنية)</label>
          <AxTextArea rows={4} value={plItems} onChange={(e) => setPlItems(e.target.value)} placeholder={'https://youtube.com/playlist?list=...\nأو اسم أغنية في كل سطر'} /></div>
        <div className="item-actions" style={{ justifyContent: 'flex-start' }}>
          <button className="btn primary" disabled={!plName.trim() || !plItems.trim()} onClick={async () => {
            if (await plAct({ action: 'save', id: plEditId, name: plName, items: plItems })) { setPlName(''); setPlItems(''); setPlEditId(null); }
          }}>{plEditId ? 'حفظ التعديل' : '➕ إضافة بلاي ليست'}</button>
          {plEditId && <button className="btn ghost" onClick={() => { setPlEditId(null); setPlName(''); setPlItems(''); }}>إلغاء</button>}
        </div>
        <div className="field" style={{ marginTop: 14 }}><label className="lbl">الروم الصوتية للتشغيل الفوري</label>
          <AxSelect value={plChannel} onChange={(e) => setPlChannel(e.target.value)}>
            {!voiceChannels.length && <option value="">مفيش رومات صوتية</option>}
            {voiceChannels.map((c) => <option key={c.id} value={c.id}>🔊 {c.name}</option>)}
          </AxSelect></div>
        {!playlists.length ? <div className="empty">مفيش بلاي ليستات سيرفر لسه.</div> : playlists.map((pl) => (
          <div key={pl.id} className="item-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
            <span><strong>{pl.name}</strong> <span className="muted">— {(pl.items || []).length} عنصر</span></span>
            <span className="item-actions" style={{ marginTop: 0 }}>
              <button className="btn primary sm" disabled={!plChannel} onClick={() => plAct({ action: 'play', id: pl.id, channel_id: plChannel })}>▶️ تشغيل</button>
              <button className="btn sm" onClick={() => { setPlEditId(pl.id); setPlName(pl.name); setPlItems((pl.items || []).map((x) => x.query || x.url || x).join('\n')); }}>✏️ تعديل</button>
              <button className="btn sm ghost" onClick={async () => (await ask(`حذف بلاي ليست ${pl.name}؟`)) && plAct({ action: 'delete', id: pl.id })}>🗑️ حذف</button>
            </span>
          </div>
        ))}
      </AxCard>
      {st && (
        <AxCard className="card" style={{ marginBottom: 16 }}>
          <h2>القائمة ({st.size || 0})</h2>
          {!st.queue?.length ? <div className="empty">مفيش مقاطع تانية.</div> : (
            <div className="table-wrap"><AxTable>
              <thead><tr><th>#</th><th>المقطع</th><th>المدة</th><th /></tr></thead>
              <tbody>{st.queue.map((t, i) => (
                <tr key={i}><td>{i + 1}</td><td>{t.title}</td><td>{t.duration}</td>
                  <td><button className="btn sm ghost" onClick={() => act('remove', { index: i })}>🗑️</button></td></tr>
              ))}</tbody>
            </AxTable></div>
          )}
          {st.size > 0 && <button className="btn sm ghost" style={{ marginTop: 8 }} onClick={async () => (await ask('مسح القائمة؟')) && act('clear')}>مسح القائمة</button>}
        </AxCard>
      )}
      {err && <div className="msg err">{err}</div>}
      {last && last.status === 'error' && <div className="msg err">آخر أمر ({last.kind.replace('music_', '')}) فشل: {last.result}</div>}
    </>
  );
}
