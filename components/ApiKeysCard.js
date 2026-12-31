'use client';
import { AxTable, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useCallback, useEffect, useState } from 'react';

// بطاقة مفاتيح الـAPI + الويبهوكات لسيرفر واحد. بتت mount في أي صفحة إعدادات
// سيرفر وبتاخد guildId بس؛ كل النداءات على مسارات apikeys/webhooks المحروسة بالجلسة.
export default function ApiKeysCard({ guildId }) {
  const [keys, setKeys] = useState([]);
  const [hooks, setHooks] = useState([]);
  const [name, setName] = useState('');
  const [plain, setPlain] = useState('');
  const [hookUrl, setHookUrl] = useState('');
  const [hookEvents, setHookEvents] = useState('member.join,member.leave,announcement');
  const [hookSecret, setHookSecret] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      fetch(`/api/guilds/${guildId}/apikeys`).then((r) => r.json()).catch(() => ({})),
      fetch(`/api/guilds/${guildId}/webhooks`).then((r) => r.json()).catch(() => ({})),
    ]);
    if (a.keys) setKeys(a.keys);
    if (b.webhooks) setHooks(b.webhooks);
  }, [guildId]);
  useEffect(() => { load(); }, [load]);

  async function createKey() {
    const r = await fetch(`/api/guilds/${guildId}/apikeys`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name || 'مفتاح', scopes: 'read' }),
    }).then((x) => x.json()).catch(() => ({}));
    if (r.key) { setPlain(r.key); setName(''); setMsg('اتنسخ المفتاح دلوقتي — مش هيظهر تاني.'); load(); }
    else setMsg(r.error || 'حصلت مشكلة');
  }
  async function revokeKey(id) {
    await fetch(`/api/guilds/${guildId}/apikeys?id=${id}`, { method: 'DELETE' }).catch(() => {});
    load();
  }
  async function createHook() {
    const r = await fetch(`/api/guilds/${guildId}/webhooks`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: hookUrl, events: hookEvents }),
    }).then((x) => x.json()).catch(() => ({}));
    if (r.id) { setHookSecret(r.secret || ''); setHookUrl(''); setMsg('اتنسخ سر الويبهوك — بيُستخدم للتحقق من توقيع X-MeGz-Signature.'); load(); }
    else setMsg(r.error || 'حصلت مشكلة');
  }
  async function toggleHook(h) {
    await fetch(`/api/guilds/${guildId}/webhooks`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: h.id, active: !h.active }),
    }).catch(() => {});
    load();
  }
  async function deleteHook(id) {
    await fetch(`/api/guilds/${guildId}/webhooks?id=${id}`, { method: 'DELETE' }).catch(() => {});
    load();
  }

  return (
    <AxCard className="card">
      <h3>🔑 مفاتيح الـAPI والويبهوكات</h3>
      <p className="muted">مفاتيح قراءة بس لسيرفرك: <code>GET /api/public/v1/guild</code> · <code>/leaderboard</code> · <code>/member/&lt;userId&gt;</code> بهيدر <code>Authorization: Bearer &lt;key&gt;</code>.</p>
      {msg && <p className="hint">{msg}</p>}
      <div className="btns" style={{ margin: '10px 0' }}>
        <AxTextInput style={{ maxWidth: 220 }} placeholder="اسم المفتاح" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn primary" onClick={createKey}>إنشاء مفتاح</button>
      </div>
      {plain && (
        <div className="btns" style={{ marginBottom: 10 }}>
          <AxTextInput readOnly style={{ maxWidth: 460 }} value={plain} onFocus={(e) => e.target.select()} />
          <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(plain)}>نسخ</button>
        </div>
      )}
      <AxTable className="wl-led"><tbody>
        {keys.map((k) => (
          <tr key={k.id}>
            <td>{k.name}</td><td className="muted">{k.scopes}</td>
            <td className="muted">{k.last_used_at ? new Date(k.last_used_at).toLocaleDateString('ar-EG') : 'لسه مستخدمش'}</td>
            <td><button className="btn sm ghost" onClick={() => revokeKey(k.id)}>إلغاء</button></td>
          </tr>
        ))}
      </tbody></AxTable>

      <h4 style={{ marginTop: 18 }}>🪝 الويبهوكات</h4>
      <p className="muted">أحداث: <code>member.join</code> · <code>member.leave</code> · <code>announcement</code> (أو * للكل). الجسم JSON ومتوقّع بـ HMAC-SHA256 في هيدر <code>X-MeGz-Signature</code>.</p>
      <div className="btns" style={{ margin: '10px 0' }}>
        <AxTextInput style={{ maxWidth: 320 }} placeholder="https://example.com/hook" value={hookUrl} onChange={(e) => setHookUrl(e.target.value)} />
        <AxTextInput style={{ maxWidth: 260 }} placeholder="الأحداث (بفواصل)" value={hookEvents} onChange={(e) => setHookEvents(e.target.value)} />
        <button className="btn primary" disabled={!hookUrl.trim()} onClick={createHook}>إضافة ويبهوك</button>
      </div>
      {hookSecret && (
        <div className="btns" style={{ marginBottom: 10 }}>
          <span className="muted">السر:</span>
          <AxTextInput readOnly style={{ maxWidth: 380 }} value={hookSecret} onFocus={(e) => e.target.select()} />
          <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(hookSecret)}>نسخ</button>
        </div>
      )}
      <AxTable className="wl-led"><tbody>
        {hooks.map((h) => (
          <tr key={h.id}>
            <td style={{ wordBreak: 'break-all' }}>{h.url}</td><td className="muted">{h.events}</td>
            <td>{h.active ? '🟢 نشط' : '⚪ واقف'}</td>
            <td>
              <button className="btn sm ghost" onClick={() => toggleHook(h)}>{h.active ? 'إيقاف' : 'تفعيل'}</button>{' '}
              <button className="btn sm ghost" onClick={() => deleteHook(h.id)}>حذف</button>
            </td>
          </tr>
        ))}
      </tbody></AxTable>
    </AxCard>
  );
}
