'use client';
import { AxNumberInput, AxSelect, AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useState } from 'react';
import { ask } from './Dialog';

// عملات أي مستخدم للبوت (مش بس سيرفراتك): بحث بالـID، إضافة / خصم / ضبط، تجميد، استرجاع شراء.
export default function CoinsAdmin({ call }) {
  const [uid, setUid] = useState('');
  const [data, setData] = useState(null);
  
  const [mode, setMode] = useState('add');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [users, setUsers] = useState([]);
  const [fq, setFq] = useState('');
  const loadTop = async () => { const r = await call('coins_users'); if (r?.rows) setUsers(r.rows); };
  useEffect(() => { loadTop(); }, []); // eslint-disable-line
  const look = async (id = uid) => { const r = await call('coins_lookup', { user_id: id.trim() }); if (r) { setData(r); setUid(id.trim()); } };
  async function apply() {
    const lbl = { add: 'إضافة', deduct: 'خصم', set: 'ضبط الرصيد على' }[mode];
    if (!(await ask(`${lbl} ${amount} عملة للمستخدم ${data?.name || uid}؟`))) return;
    const r = await call('coins_adjust', { user_id: uid, mode, amount: Number(amount), note });
    if (r) { setAmount(''); setNote(''); look(uid); loadTop(); }
  }
  return (
    <AxCard className="card">
      <h3>عملات المستخدمين</h3>
      <p className="muted">بتعدّل رصيد أي مستخدم للبوت (حسابك أو غيرك) بالـDiscord ID. كل تعديل بيتسجّل في الدفتر مع ملاحظة.</p>
      <div className="btns" style={{ margin: '10px 0' }}>
        <AxTextInput style={{ maxWidth: 260 }} placeholder="Discord ID" value={uid} onChange={(e) => setUid(e.target.value)} />
        <button className="btn primary" disabled={!uid.trim()} onClick={() => look()}>بحث</button>
      </div>
      {data && (
        <div style={{ margin: '10px 0' }}>
          <div className="wl-grid">
            <div className="wl-stat"><span className="muted">{data.name || data.wallet.user_id}</span><b>🪙 {data.wallet.balance}</b></div>
            <div className="wl-stat"><span className="muted">اتكسب / اتصرف</span><b>{data.wallet.earned} / {data.wallet.spent}</b></div>
            <div className="wl-stat"><span className="muted">الحالة</span><b>{data.wallet.frozen ? '🧊 متجمّد' : 'نشط'}</b></div>
          </div>
          <div className="btns" style={{ marginBottom: 8 }}>
            <AxSelect value={mode} onChange={(e) => setMode(e.target.value)} style={{ width: 'auto' }}>
              <option value="add">إضافة</option><option value="deduct">خصم</option><option value="set">ضبط الرصيد على</option>
            </AxSelect>
            <AxNumberInput type="number" min="0" style={{ maxWidth: 120 }} placeholder="الكمية" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <AxTextInput style={{ maxWidth: 260 }} placeholder="ملاحظة (اختياري)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn primary" disabled={amount === ''} onClick={apply}>نفّذ</button>
            <button className="btn ghost" onClick={async () => { if (await ask(data.wallet.frozen ? 'تفك تجميد المحفظة؟' : 'تجمّد المحفظة (مفيش كسب ولا شراء)؟')) { await call('coins_freeze', { user_id: uid, frozen: !data.wallet.frozen }); look(uid); loadTop(); } }}>{data.wallet.frozen ? 'فك التجميد' : 'تجميد'}</button>
          </div>
          <AxTable className="wl-led"><tbody>
            {data.ledger.map((l) => (
              <tr key={l.id}>
                <td className={l.delta > 0 ? 'wl-pos' : 'wl-neg'}>{l.delta > 0 ? '+' : ''}{l.delta}</td>
                <td>{l.kind}{l.reversed ? ' (اتراجعت)' : ''}<div className="muted" style={{ fontSize: '.8rem' }}>{l.note}{l.guild_id ? ` · ${l.guild_id}` : ''}</div></td>
                <td className="muted">{l.balance_after}</td>
                <td>{l.kind === 'purchase' && !l.reversed && <button className="btn sm ghost" onClick={async () => { if (await ask('تسترجع الشراء ده؟ العملات هترجع والقالب هيتقفل.')) { await call('coins_reverse', { ledger_id: l.id }); look(uid); loadTop(); } }}>استرجاع</button>}</td>
              </tr>
            ))}
          </tbody></AxTable>
        </div>
      )}
      <h4 style={{ marginTop: 16 }}>المستخدمين ({users.length})</h4>
      <AxTextInput placeholder="دوّر بالاسم أو الـID" value={fq} onChange={(e) => setFq(e.target.value)} style={{ maxWidth: 320, marginBottom: 8 }} />
      {users.length === 0 ? <div className="muted">مفيش مستخدمين لسه. أي حد يدخل الداشبورد أو يكسب عملات هيظهر هنا.</div> : (
        <div className="cu-list">
          {users.filter((u) => !fq.trim() || (u.name || '').toLowerCase().includes(fq.trim().toLowerCase()) || u.id.includes(fq.trim())).map((u) => (
            <button type="button" key={u.id} className={`cu-item ${data?.wallet?.user_id === u.id ? 'on' : ''}`} onClick={() => { look(u.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
              <img src={u.avatar} alt="" width="36" height="36" />
              <span className="cu-n"><b>{u.name || 'مستخدم'}</b><span className="muted">{u.id}</span></span>
              <span className="cu-b">🪙 {u.balance}{u.frozen ? ' 🧊' : ''}</span>
            </button>
          ))}
        </div>
      )}
    </AxCard>
  );
}
