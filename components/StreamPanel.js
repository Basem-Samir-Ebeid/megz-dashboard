'use client';
import { AxNumberInput, AxSelect, AxTable, AxTextArea, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ask } from './Dialog';

const fmtNum = (v) => Number(v || 0).toLocaleString('ar-EG');
const fmtWatch = (mins) => {
  const m = Number(mins || 0);
  if (m < 60) return `${fmtNum(m)} دقيقة`;
  return `${fmtNum(Math.floor(m / 60))} ساعة و${fmtNum(m % 60)} دقيقة`;
};
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('ar-EG') : '—');
const PLATFORM = { kick: '🟢 Kick', youtube: '🔴 YouTube', discord: '💬 ديسكورد' };
const SONG_ST = { pending: ['بانتظار الموافقة', 'amber'], approved: ['في القائمة', 'green'], rejected: ['اترفضت', 'red'], played: ['اتلعبت', ''] };
const PRED_ST = { open: ['مفتوح', 'green'], closed: ['انتهى', ''], cancelled: ['اتلغى', 'red'] };
const QUEUE_ST = { waiting: ['منتظر', 'amber'], called: ['دوره دلوقتي 🎮', 'green'], done: ['خلص', ''], removed: ['اتشال', 'red'] };

function Switch({ checked, onChange, label, hint }) {
  return (
    <div className="row">
      <div>
        <div style={{ fontWeight: 700 }}>{label}</div>
        {hint && <div className="muted" style={{ fontSize: '.8rem' }}>{hint}</div>}
      </div>
      <label className="switch">
        <input type="checkbox" aria-label={label} checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
        <span />
      </label>
    </div>
  );
}

export default function StreamPanel({ guildId, channels, roles }) {
  const [data, setData] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const cfgInit = useRef(false);
  const [song, setSong] = useState({ title: '', url: '' });
  const [pred, setPred] = useState({ title: '', options: '', closes_minutes: '' });
  const [winnerPick, setWinnerPick] = useState({});
  const [queueName, setQueueName] = useState('');
  const [linkDraft, setLinkDraft] = useState({});

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/guilds/${guildId}/stream`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ ok: false, t: j.error || 'حصل خطأ في تحميل بيانات البث' }); return; }
      setData(j);
      // فورم الإعدادات بيتملى مرة واحدة بس، عشان التحديث الدوري ميبوّظش تعديل شغال
      if (!cfgInit.current && j.config) {
        cfgInit.current = true;
        setCfg({
          enabled: !!j.config.enabled,
          kick_channel: j.config.kick_channel || '',
          youtube_channel_id: j.config.youtube_channel_id || '',
          discord_channel_id: j.config.discord_channel_id || '',
          points_per_min: j.config.points_per_min ?? 10,
          tts_enabled: !!j.config.tts_enabled,
          songs_enabled: j.config.songs_enabled !== false,
          role_rewards: Array.isArray(j.config.role_rewards) ? j.config.role_rewards : [],
        });
      }
    } catch { /* المحاولة الجاية */ }
  }, [guildId]);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 30000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const onVis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); clearInterval(tick); document.removeEventListener('visibilitychange', onVis); };
  }, [load]);

  async function post(body, okText) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/guilds/${guildId}/stream`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: okText || 'تم ✅' } : { ok: false, t: j.error || 'حصل خطأ' });
      if (r.ok) await load();
      return r.ok ? j : null;
    } catch {
      setMsg({ ok: false, t: 'مشكلة في الاتصال' });
      return null;
    } finally { setBusy(false); }
  }

  if (!data || !cfg) {
    return <AxCard className="card"><div className="empty">{msg && !msg.ok ? msg.t : 'جاري تحميل بيانات البث…'}</div></AxCard>;
  }

  const overlayUrl = data.config?.overlay_token
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/overlay/${data.config.overlay_token}`
    : '';
  const session = data.session;
  const uptime = session ? Math.max(0, Math.floor((now - new Date(session.started_at).getTime()) / 1000)) : null;
  const fmtUptime = (s) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const betsFor = (pid) => (data.bets || []).filter((b) => String(b.prediction_id) === String(pid));

  return (
    <>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} style={{ marginBottom: 14 }}>{msg.t}</div>}

      <div className="grid g3" style={{ marginBottom: 16 }}>
        <AxCard className="card stat">
          <div className="label">حالة البث</div>
          <div className="value" style={{ fontSize: '1.4rem' }}>{session ? `🔴 لايف — ${fmtUptime(uptime)}` : '⚪ مش لايف'}</div>
          <div className="sub">{session ? `${PLATFORM[session.platform] || session.platform}${session.title ? ` · ${session.title}` : ''}` : 'مدة البث الحالي بتظهر هنا أول ما يبدأ'}</div>
        </AxCard>
        <AxCard className="card stat">
          <div className="label">إجمالي وقت المشاهدة</div>
          <div className="value" style={{ fontSize: '1.4rem' }}>{fmtWatch(data.totals?.watch_minutes)}</div>
          <div className="sub">من {fmtNum(data.totals?.viewers)} مشاهد مسجل</div>
        </AxCard>
        <AxCard className="card stat">
          <div className="label">إجمالي نقاط المشاهدين</div>
          <div className="value" style={{ fontSize: '1.4rem' }}>{fmtNum(data.totals?.points)}</div>
          <div className="sub">{cfg.points_per_min} نقطة لكل دقيقة مشاهدة</div>
        </AxCard>
      </div>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>⚙️ إعدادات البث</h2>
        <Switch checked={cfg.enabled} onChange={(v) => setCfg({ ...cfg, enabled: v })}
          label="تفعيل خدمة البث" hint="البوت هيتابع القنوات دي ويدي نقاط للمشاهدين وقت اللايف" />
        <div className="item-grid" style={{ marginTop: 8 }}>
          <div className="field">
            <label className="lbl">قناة Kick</label>
            <AxTextInput type="text" dir="ltr" placeholder="megz" value={cfg.kick_channel}
              onChange={(e) => setCfg({ ...cfg, kick_channel: e.target.value })} />
            <div className="hint">اسم القناة بس (أو رابط kick.com/…)</div>
          </div>
          <div className="field">
            <label className="lbl">قناة YouTube</label>
            <AxTextInput type="text" dir="ltr" placeholder="UC… أو @handle" value={cfg.youtube_channel_id}
              onChange={(e) => setCfg({ ...cfg, youtube_channel_id: e.target.value })} />
            <div className="hint">معرّف القناة اللي بيبدأ بـ UC أو الـ @handle</div>
          </div>
          <div className="field">
            <label className="lbl">روم إعلانات البث في ديسكورد</label>
            <AxSelect value={cfg.discord_channel_id} onChange={(e) => setCfg({ ...cfg, discord_channel_id: e.target.value })}>
              <option value="">— من غير إعلانات —</option>
              {channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
            </AxSelect>
            <div className="hint">البوت هيعلن هنا أول ما البث يبدأ</div>
          </div>
          <div className="field">
            <label className="lbl">نقاط كل دقيقة مشاهدة</label>
            <AxNumberInput type="number" min="0" max="10000" value={cfg.points_per_min}
              onChange={(e) => setCfg({ ...cfg, points_per_min: e.target.value })} />
          </div>
        </div>
        <Switch checked={cfg.tts_enabled} onChange={(v) => setCfg({ ...cfg, tts_enabled: v })}
          label="رسائل صوتية (TTS) في الأوفرلاي" hint="المشاهدين يقدروا يبعتوا رسالة تتنطق بصوت في البث" />
        <Switch checked={cfg.songs_enabled} onChange={(v) => setCfg({ ...cfg, songs_enabled: v })}
          label="طلبات الأغاني" hint="المشاهدين يطلبوا أغاني وتظهر في قائمة تحت للموافقة" />

        <h3 style={{ margin: '18px 0 6px' }}>🏅 مكافآت الرتب حسب المستوى</h3>
        <p className="muted" style={{ fontSize: '.85rem', margin: '0 0 10px' }}>
          لما مشاهد مربوط بحساب ديسكورد يوصل للمستوى، البوت يديله الرتبة. الرتب اللي فيها صلاحيات خطيرة أو المُدارة من بوتات مش متاحة.
        </p>
        {cfg.role_rewards.map((r, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <AxNumberInput type="number" min="1" max="1000" style={{ width: 110 }} value={r.level} aria-label="المستوى"
              onChange={(e) => setCfg({ ...cfg, role_rewards: cfg.role_rewards.map((x, xi) => (xi === i ? { ...x, level: e.target.value } : x)) })} />
            <AxSelect style={{ flex: 1, minWidth: 200 }} value={r.role_id} aria-label="الرتبة"
              onChange={(e) => setCfg({ ...cfg, role_rewards: cfg.role_rewards.map((x, xi) => (xi === i ? { ...x, role_id: e.target.value } : x)) })}>
              <option value="">— اختار رتبة —</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id} disabled={role.managed || role.risky}>
                  {role.name}{role.managed ? ' (مُدارة)' : role.risky ? ' (صلاحيات خطيرة)' : ''}
                </option>
              ))}
            </AxSelect>
            <button className="btn sm ghost" disabled={busy}
              onClick={() => setCfg({ ...cfg, role_rewards: cfg.role_rewards.filter((_, xi) => xi !== i) })}>حذف</button>
          </div>
        ))}
        <button className="btn sm" disabled={busy || cfg.role_rewards.length >= 20}
          onClick={() => setCfg({ ...cfg, role_rewards: [...cfg.role_rewards, { level: 5, role_id: '' }] })}>
          ➕ مكافأة مستوى
        </button>
        <div className="item-actions">
          <button className="btn primary" disabled={busy}
            onClick={() => post({ action: 'save_config', ...cfg, points_per_min: Number(cfg.points_per_min), role_rewards: cfg.role_rewards.map((r) => ({ level: Number(r.level), role_id: r.role_id })) }, 'اتحفظت إعدادات البث ✅')}>
            حفظ الإعدادات
          </button>
        </div>
      </AxCard>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>🖥️ أوفرلاي OBS (تنبيهات البث)</h2>
        <p className="muted" style={{ fontSize: '.9rem' }}>
          حط الرابط ده في OBS كمصدر <b>Browser Source</b> بمقاس الشاشة كله وخلفية شفافة.
          الرابط سري — أي حد معاه يقدر يشوف التنبيهات، فمتشاركوش. لو اتسرب، جدّد التوكن والرابط القديم هيوقف فورًا.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <AxTextInput type="text" dir="ltr" readOnly value={overlayUrl} style={{ flex: 1, minWidth: 260 }} onFocus={(e) => e.target.select()} />
          <button className="btn" disabled={!overlayUrl}
            onClick={async () => { try { await navigator.clipboard.writeText(overlayUrl); setMsg({ ok: true, t: 'اتنسخ رابط الأوفرلاي ✅' }); } catch { setMsg({ ok: false, t: 'انسخ الرابط يدويًا من الخانة' }); } }}>
            نسخ الرابط
          </button>
          <button className="btn ghost" disabled={busy}
            onClick={async () => { if (await ask('تجديد التوكن هيوقف رابط الأوفرلاي الحالي فورًا ولازم تحدّثه في OBS. أكيد؟')) post({ action: 'regen_token' }, 'اتجدّد التوكن — حدّث الرابط في OBS'); }}>
            تجديد التوكن
          </button>
        </div>
        <div className="item-actions" style={{ justifyContent: 'flex-start' }}>
          <button className="btn sm primary" disabled={busy}
            onClick={() => post({ action: 'test_alert', type: 'test' }, 'اتبعت تنبيه تجريبي — شوف الأوفرلاي 🎥')}>
            🎥 تنبيه تجريبي
          </button>
          <button className="btn sm" disabled={busy}
            onClick={() => post({ action: 'test_alert', type: 'tts', message: 'أهلًا بيكم في البث، دي رسالة صوتية تجريبية' }, 'اتبعتت رسالة صوتية تجريبية 🔊')}>
            🔊 تجربة TTS
          </button>
        </div>
        <div className="hint" style={{ marginTop: 8 }}>
          ملحوظة: نطق الـTTS بيشتغل من متصفح الأوفرلاي نفسه، وOBS أحيانًا بيحتاج تفعيل صوت الـBrowser Source من إعداداته.
        </div>
      </AxCard>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>🔑 إعداد البوت (مرة واحدة)</h2>
        <p className="muted" style={{ fontSize: '.9rem' }}>
          مفاتيح المنصات بتتحط في ملف <code dir="ltr">.env</code> بتاع البوت على جهازك بس — مش هنا في الداشبورد ومش في الشات:
        </p>
        <ul className="muted" style={{ fontSize: '.9rem', lineHeight: 1.9, margin: 0, paddingInlineStart: 20 }}>
          <li><code dir="ltr">KICK_CLIENT_ID</code> و <code dir="ltr">KICK_CLIENT_SECRET</code> و <code dir="ltr">KICK_ACCESS_TOKEN</code> — من بوابة مطورين Kick.</li>
          <li><code dir="ltr">YOUTUBE_API_KEY</code> و <code dir="ltr">YOUTUBE_ACCESS_TOKEN</code> — من Google Cloud (YouTube Data API).</li>
          <li>بعد ما تحطهم اعمل ريستارت للبوت، فعّل الخدمة من فوق، وحط رابط الأوفرلاي في OBS.</li>
        </ul>
      </AxCard>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2>🏆 المتصدرين من المشاهدين</h2>
        {!data.viewers?.length ? <div className="empty">لسه مفيش مشاهدين مسجلين — هيظهروا هنا وقت أول بث.</div> : (
          <div className="table-wrap"><AxTable>
            <thead><tr><th>#</th><th>المشاهد</th><th>المنصة</th><th>النقاط</th><th>وقت المشاهدة</th><th>المستوى</th><th>متابع من</th><th>ربط ديسكورد</th></tr></thead>
            <tbody>
              {data.viewers.map((v, i) => {
                const key = `${v.platform}:${v.username}`;
                return (
                  <tr key={key}>
                    <td className="rank">{i + 1}</td>
                    <td><b>{v.username}</b></td>
                    <td>{PLATFORM[v.platform] || v.platform}</td>
                    <td>{fmtNum(v.points)}</td>
                    <td>{fmtWatch(v.watch_minutes)}</td>
                    <td><span className="badge">Lv {v.level}</span></td>
                    <td className="muted">{fmtDate(v.first_seen)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <AxTextInput type="text" dir="ltr" placeholder="Discord ID" style={{ width: 150 }}
                          value={linkDraft[key] ?? (v.discord_id || '')}
                          onChange={(e) => setLinkDraft({ ...linkDraft, [key]: e.target.value })} />
                        <button className="btn sm" disabled={busy}
                          onClick={() => post({ action: 'link_viewer', platform: v.platform, username: v.username, discord_id: (linkDraft[key] ?? v.discord_id ?? '').trim() }, 'اتحفظ الربط ✅')}>
                          حفظ
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </AxTable></div>
        )}
      </AxCard>

      <div className="grid g2" style={{ marginBottom: 16, alignItems: 'start' }}>
        <AxCard className="card">
          <h2>🎵 طلبات الأغاني</h2>
          <div className="field">
            <label className="lbl">إضافة يدوية</label>
            <AxTextInput type="text" placeholder="اسم الأغنية" value={song.title} onChange={(e) => setSong({ ...song, title: e.target.value })} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <AxTextInput type="text" dir="ltr" placeholder="https://…" value={song.url} onChange={(e) => setSong({ ...song, url: e.target.value })} />
            <button className="btn primary" disabled={busy || !song.url}
              onClick={async () => { if (await post({ action: 'song_add', ...song }, 'اتضافت الأغنية للقائمة 🎵')) setSong({ title: '', url: '' }); }}>
              إضافة
            </button>
          </div>
          {!data.songs?.length ? <div className="empty">مفيش طلبات أغاني.</div> : (
            <div className="table-wrap" style={{ marginTop: 12 }}><AxTable>
              <thead><tr><th>الأغنية</th><th>طلبها</th><th>الحالة</th><th /></tr></thead>
              <tbody>
                {data.songs.map((s) => (
                  <tr key={s.id}>
                    <td>{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.title || s.url}</a> : s.title}</td>
                    <td className="muted">{s.requested_by || '—'}</td>
                    <td><span className={`badge ${SONG_ST[s.status]?.[1] || ''}`}>{SONG_ST[s.status]?.[0] || s.status}</span></td>
                    <td><div className="item-actions" style={{ marginTop: 0 }}>
                      {s.status === 'pending' && <button className="btn sm primary" disabled={busy} onClick={() => post({ action: 'song_status', id: s.id, status: 'approved' }, 'اتوافق على الأغنية ✅')}>موافقة</button>}
                      {['pending', 'approved'].includes(s.status) && <button className="btn sm" disabled={busy} onClick={() => post({ action: 'song_status', id: s.id, status: 'played' }, 'اتعلمت كاتلعبت 🎵')}>اتلعبت</button>}
                      {['pending', 'approved'].includes(s.status) && <button className="btn sm ghost" disabled={busy} onClick={() => post({ action: 'song_status', id: s.id, status: 'rejected' }, 'اترفضت الأغنية')}>رفض</button>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </AxTable></div>
          )}
        </AxCard>

        <AxCard className="card">
          <h2>🎮 قائمة اللعب مع المشاهدين</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <AxTextInput type="text" placeholder="اسم المشاهد" value={queueName} onChange={(e) => setQueueName(e.target.value)} />
            <button className="btn" disabled={busy || !queueName}
              onClick={async () => { if (await post({ action: 'queue_add', username: queueName }, 'اتضاف للقائمة 🎮')) setQueueName(''); }}>
              إضافة
            </button>
            <button className="btn primary" disabled={busy}
              onClick={() => post({ action: 'queue_next' }, 'اتنادى اللي بعده 🎮')}>
              اللي بعده ⏭️
            </button>
          </div>
          {!data.queue?.length ? <div className="empty">القائمة فاضية.</div> : (
            <div className="table-wrap" style={{ marginTop: 12 }}><AxTable>
              <thead><tr><th>#</th><th>المشاهد</th><th>الحالة</th><th /></tr></thead>
              <tbody>
                {data.queue.map((qRow, i) => (
                  <tr key={qRow.id}>
                    <td className="rank">{['waiting', 'called'].includes(qRow.status) ? i + 1 : '—'}</td>
                    <td><b>{qRow.username}</b></td>
                    <td><span className={`badge ${QUEUE_ST[qRow.status]?.[1] || ''}`}>{QUEUE_ST[qRow.status]?.[0] || qRow.status}</span></td>
                    <td><div className="item-actions" style={{ marginTop: 0 }}>
                      {qRow.status === 'waiting' && <button className="btn sm primary" disabled={busy} onClick={() => post({ action: 'queue_status', id: qRow.id, status: 'called' }, 'اتنادى 🎮')}>مناداة</button>}
                      {qRow.status === 'called' && <button className="btn sm" disabled={busy} onClick={() => post({ action: 'queue_status', id: qRow.id, status: 'done' }, 'خلص دوره ✅')}>خلص</button>}
                      {['waiting', 'called'].includes(qRow.status) && <button className="btn sm ghost" disabled={busy} onClick={() => post({ action: 'queue_status', id: qRow.id, status: 'removed' }, 'اتشال من القائمة')}>إزالة</button>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </AxTable></div>
          )}
        </AxCard>
      </div>

      <AxCard className="card">
        <h2>🔮 التوقعات</h2>
        <div className="item-grid">
          <div className="field">
            <label className="lbl">عنوان التوقع</label>
            <AxTextInput type="text" placeholder="هنكسب الجيم ده؟" value={pred.title} onChange={(e) => setPred({ ...pred, title: e.target.value })} />
          </div>
          <div className="field">
            <label className="lbl">الاختيارات (كل اختيار في سطر، 2-6)</label>
            <AxTextArea rows={3} placeholder={'أيوه\nلأ'} value={pred.options} onChange={(e) => setPred({ ...pred, options: e.target.value })} />
          </div>
          <div className="field">
            <label className="lbl">يقفل بعد (دقيقة، اختياري)</label>
            <AxNumberInput type="number" min="1" value={pred.closes_minutes} onChange={(e) => setPred({ ...pred, closes_minutes: e.target.value })} />
          </div>
        </div>
        <button className="btn primary" disabled={busy || !pred.title}
          onClick={async () => {
            const options = pred.options.split('\n').map((o) => o.trim()).filter(Boolean);
            if (await post({ action: 'prediction_create', title: pred.title, options, closes_minutes: Number(pred.closes_minutes) || null }, 'اتفتح التوقع 🔮')) {
              setPred({ title: '', options: '', closes_minutes: '' });
            }
          }}>
          فتح توقع
        </button>

        {!data.predictions?.length ? <div className="empty">مفيش توقعات لسه.</div> : (
          <div style={{ marginTop: 16, display: 'grid', gap: 12 }}>
            {data.predictions.map((p) => {
              const opts = Array.isArray(p.options) ? p.options : [];
              const bets = betsFor(p.id);
              return (
                <div key={p.id} style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-sm)', padding: 14 }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <b>{p.title}</b>
                    <span className={`badge ${PRED_ST[p.status]?.[1] || ''}`}>{PRED_ST[p.status]?.[0] || p.status}</span>
                    {p.status === 'closed' && <span className="muted" style={{ fontSize: '.85rem' }}>الفايز: {opts[p.winner] ?? '—'}{p.paid ? ' · اتدفع ✅' : ' · البوت هيدفع النقاط'}</span>}
                    {p.status === 'cancelled' && <span className="muted" style={{ fontSize: '.85rem' }}>{p.paid ? 'اترجعت النقاط ✅' : 'البوت هيرجّع النقاط'}</span>}
                    {p.status === 'open' && p.closes_at && <span className="muted" style={{ fontSize: '.85rem' }}>يقفل {new Date(p.closes_at).toLocaleString('ar-EG')}</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                    {opts.map((o, oi) => {
                      const bRow = bets.find((x) => x.option_idx === oi);
                      return (
                        <span key={oi} className="badge" style={p.status === 'closed' && p.winner === oi ? { outline: '2px solid var(--green)' } : undefined}>
                          {o} · {fmtNum(bRow?.bettors)} مشارك · {fmtNum(bRow?.points)} نقطة
                        </span>
                      );
                    })}
                  </div>
                  {p.status === 'open' && (
                    <div className="item-actions" style={{ justifyContent: 'flex-start' }}>
                      <AxSelect style={{ width: 200 }} value={winnerPick[p.id] ?? ''} aria-label="الاختيار الفايز"
                        onChange={(e) => setWinnerPick({ ...winnerPick, [p.id]: e.target.value })}>
                        <option value="">— الاختيار الفايز —</option>
                        {opts.map((o, oi) => <option key={oi} value={oi}>{o}</option>)}
                      </AxSelect>
                      <button className="btn sm primary" disabled={busy || winnerPick[p.id] === undefined || winnerPick[p.id] === ''}
                        onClick={() => post({ action: 'prediction_close', id: p.id, winner: Number(winnerPick[p.id]) }, 'اتقفل التوقع والبوت هيدفع للفايزين 🔮')}>
                        إغلاق ودفع
                      </button>
                      <button className="btn sm ghost" disabled={busy}
                        onClick={async () => { if (await ask('إلغاء التوقع هيرجّع النقاط لكل المشاركين. أكيد؟')) post({ action: 'prediction_cancel', id: p.id }, 'اتلغى التوقع وهيتم استرجاع النقاط'); }}>
                        إلغاء واسترجاع
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </AxCard>
    </>
  );
}
