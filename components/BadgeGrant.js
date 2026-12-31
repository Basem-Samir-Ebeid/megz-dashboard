'use client';
import { AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useRef, useState } from 'react';
import { ask } from './Dialog';

// نفس مفاتيح/نقاط src/badgeSystem.js في البوت (وBADGE_DEFS في BadgesStats)
const BADGES = [
  ['first_daily', '🌅', 'أول راتب', 10], ['level5', '⭐', 'نجم صاعد', 15],
  ['level10', '🌟', 'نجم لامع', 25], ['level25', '💫', 'أسطورة السيرفر', 50],
  ['rich', '💰', 'جيب مليان', 30], ['recruiter', '📣', 'مسوّق السيرفر', 30],
  ['gamer', '🎮', 'بطل الألعاب', 25], ['veteran', '🎖️', 'قديم الخير', 20],
  ['loyal3', '🏠', 'ابن السيرفر', 20], ['loyal6', '🏡', 'من أهل البيت', 40],
  ['loyal12', '👑', 'عمود السيرفر', 80], ['emoji_master', '🎬', 'خبير الإيموجي', 30],
  ['pubg_expert', '🪖', 'خبير ببجي', 30], ['word_chain_master', '🔗', 'ملك السلسلة', 30],
  ['place_explorer', '🗺️', 'مستكشف الأماكن', 25], ['clue_master', '🔎', 'صياد الدليل', 25],
  ['grandmaster', '🏆', 'البطل الشامل', 100], ['night_owl', '🦉', 'بومة الليل', 40],
  ['wrapped_fan', '🎁', 'عاشق الذكريات', 15],
];
const badgeLabel = (key) => {
  const b = BADGES.find((x) => x[0] === key);
  return b ? `${b[1]} ${b[2]}` : key;
};

export default function BadgeGrant({ guildId }) {
  const [query, setQuery] = useState('');
  const [members, setMembers] = useState([]);
  const [member, setMember] = useState(null);
  const [owned, setOwned] = useState([]);
  const [badge, setBadge] = useState('');
  const [log, setLog] = useState([]);
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef(null);

  async function api(path, opts) {
    const r = await fetch(`/api/guilds/${guildId}/badges${path}`, opts);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'حصل خطأ');
    return j;
  }
  useEffect(() => { api('').then((j) => setLog(j.log || [])).catch(() => {}); }, []);

  function search(v) {
    setQuery(v);
    clearTimeout(timer.current);
    if (!v.trim()) { setMembers([]); return; }
    timer.current = setTimeout(async () => {
      try { const j = await api(`?q=${encodeURIComponent(v.trim())}`); setMembers(j.members || []); }
      catch (e) { setErr(e.message); }
    }, 350);
  }
  async function pick(m) {
    setMember(m); setMembers([]); setQuery(''); setBadge(''); setMsg(null); setErr(null);
    try { const j = await api(`?userId=${m.id}`); setOwned(j.owned || []); }
    catch (e) { setErr(e.message); }
  }
  async function act(action) {
    if (!member || !badge || busy) return;
    const label = badgeLabel(badge);
    if (!(await ask(action === 'grant'
      ? `تمنح ${label} لـ ${member.name}؟`
      : `تسحب ${label} من ${member.name}؟ الشارة ونقاطها هيتشالوا، والبوت مش هيرجعها تلقائيًا.`))) return;
    setBusy(true); setMsg(null); setErr(null);
    try {
      const j = await api('', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, userId: member.id, badge }),
      });
      setOwned(j.owned || []); setLog(j.log || []); setMsg(j.message);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  const ownedSet = new Set(owned);
  const sel = BADGES.find((b) => b[0] === badge);
  return (
    <AxCard className="card" style={{ marginTop: 16 }}>
      <h2>🎖️ منح وسحب الشارات يدويًا</h2>
      <div className="hint" style={{ marginBottom: 10 }}>
        اختار عضو وشارة وامنحها أو اسحبها بنفسك. المنح بيعلن عنه البوت بنفس إعدادات الإعلان فوق،
        والسحب بيشيل الشارة ونقاطها والبوت مش هيرجعها لوحده حتى لو شرطها متحقق.
      </div>
      {err && <div className="msg err" style={{ marginBottom: 12 }}>{err}</div>}
      {msg && <div className="msg" style={{ marginBottom: 12 }}>✅ {msg}</div>}

      <div className="field">
        <label className="lbl">ابحث عن عضو</label>
        <AxTextInput type="text" value={query} maxLength={60} placeholder="اكتب اسم العضو…"
          onChange={(e) => search(e.target.value)} />
      </div>
      {!!members.length && (
        <div className="item-actions" style={{ flexWrap: 'wrap', justifyContent: 'flex-start', marginTop: 8 }}>
          {members.map((m) => (
            <button key={m.id} className="btn sm" onClick={() => pick(m)}>{m.name} <span className="muted">@{m.username}</span></button>
          ))}
        </div>
      )}

      {member && (
        <>
          <div style={{ margin: '14px 0 8px' }}>
            العضو: <b>{member.name}</b> <span className="muted">@{member.username}</span>
            {' · '}معاه <b>{owned.length}</b>/{BADGES.length} شارة
          </div>
          <div className="item-actions" style={{ flexWrap: 'wrap', justifyContent: 'flex-start', marginTop: 0 }}>
            {BADGES.map(([key, icon, name, points]) => (
              <button key={key} onClick={() => setBadge(key)}
                className={`btn sm ${badge === key ? 'primary' : ''}`}
                style={ownedSet.has(key) ? {} : { opacity: 0.55 }}
                title={`${points} نقطة${ownedSet.has(key) ? ' — معاه الشارة دي' : ''}`}>
                {icon} {name}{ownedSet.has(key) ? ' ✓' : ''}
              </button>
            ))}
          </div>
          <div className="item-actions" style={{ justifyContent: 'flex-start', marginTop: 14 }}>
            <button className="btn primary" disabled={!badge || busy || ownedSet.has(badge)} onClick={() => act('grant')}>
              🎁 منح{sel ? ` ${sel[1]} ${sel[2]}` : ' الشارة'}
            </button>
            <button className="btn ghost" disabled={!badge || busy || !ownedSet.has(badge)} onClick={() => act('revoke')}>
              ↩️ سحب{sel ? ` ${sel[1]} ${sel[2]}` : ' الشارة'}
            </button>
          </div>
        </>
      )}

      {!!log.length && (
        <>
          <div className="lbl" style={{ margin: '18px 0 6px' }}>آخر الحركات اليدوية</div>
          <div className="table-wrap"><AxTable><tbody>
            {log.map((r, i) => (
              <tr key={i}>
                <td>{r.action === 'grant' ? '🎁 منح' : '↩️ سحب'}</td>
                <td><b>{badgeLabel(r.badge)}</b></td>
                <td>{r.userName}</td>
                <td className="muted">{r.actorName ? `بواسطة ${r.actorName}` : ''}</td>
                <td className="muted">{r.at ? new Date(r.at).toLocaleString('ar-EG') : ''}</td>
              </tr>
            ))}
          </tbody></AxTable></div>
        </>
      )}
    </AxCard>
  );
}
