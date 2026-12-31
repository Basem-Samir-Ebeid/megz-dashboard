'use client';
import { AxSelect, AxTextArea, AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useCallback, useEffect, useState } from 'react';

// تحديثات البوت: إنشاء/تعديل/حذف + نشر في روم إشعارات Discord — للمالك فقط.
const join = (a) => (a || []).join('\n');
export default function AdminBotUpdates({ initial, initialSettings, initialGuilds }) {
  const [rows, setRows] = useState(initial || []);
  const [settings, setSettings] = useState(initialSettings || {});
  const [guilds] = useState(initialGuilds || []);
  const [guildId, setGuildId] = useState(initialSettings?.guild_id || '');
  const [channels, setChannels] = useState([]);
  const [channelId, setChannelId] = useState(initialSettings?.channel_id || '');
  const [form, setForm] = useState({ id: null, title: '', description: '', version: '', added: '', changed: '', removed: '' });
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  const call = useCallback(async (body) => {
    const r = await fetch('/api/admin/updates', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }).then((x) => x.json()).catch(() => ({}));
    return r;
  }, []);
  const load = useCallback(async () => {
    const r = await fetch('/api/admin/updates').then((x) => x.json()).catch(() => ({}));
    if (r.updates) setRows(r.updates);
    if (r.settings) setSettings(r.settings);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function loadChannels(gid) {
    setGuildId(gid); setChannels([]); setChannelId('');
    if (!gid) return;
    setBusy('channels');
    const r = await call({ op: 'channels', guild_id: gid });
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشل جلب الرومات'); return; }
    setChannels(r.channels || []);
  }
  async function saveSettings() {
    setBusy('settings'); setMsg('');
    const r = await call({ op: 'save_settings', guild_id: guildId, channel_id: channelId });
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشل حفظ روم الإشعارات'); return; }
    setSettings(r.settings);
    setMsg(`✅ روم الإشعارات بقت #${r.settings.channel_name}.`);
  }
  async function save(publish) {
    if (publish && !window.confirm('نشر التحديث دلوقتي في روم الإشعارات؟')) return;
    setBusy(publish ? 'publish' : 'save'); setMsg('');
    const r = await call({ op: 'save', ...form, publish });
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشل الحفظ'); load(); return; }
    setMsg(publish ? '🚀 اتنشر التحديث في روم الإشعارات.' : '✅ اتحفظت المسودة.');
    setForm({ id: null, title: '', description: '', version: '', added: '', changed: '', removed: '' });
    load();
  }
  async function publishRow(row) {
    if (!window.confirm(`نشر «${row.title}» في روم الإشعارات؟`)) return;
    setBusy(`p${row.id}`); setMsg('');
    const r = await call({ op: 'publish', id: row.id });
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشل النشر'); return; }
    setMsg('🚀 اتنشر التحديث في روم الإشعارات.');
    load();
  }
  async function deleteRow(row) {
    if (!window.confirm(`حذف تحديث «${row.title}» نهائيًا؟`)) return;
    setBusy(`d${row.id}`);
    const r = await call({ op: 'delete', id: row.id });
    setBusy('');
    if (!r.ok) { setMsg(r.error || 'فشل الحذف'); return; }
    setMsg('🗑️ اتحذف التحديث.');
    load();
  }
  const edit = (row) => setForm({
    id: row.id, title: row.title, description: row.description || '', version: row.version || '',
    added: join(row.added), changed: join(row.changed), removed: join(row.removed),
  });
  const field = (label, key, rowsN = 4, ph = '') => (
    <label>{label}
      <AxTextArea value={form[key]} rows={rowsN} placeholder={ph} style={{ width: '100%' }}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );

  return (
    <div>
      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>📣 روم إشعارات التحديثات</h2>
        <p className="muted">
          اختر السيرفر والروم النصي اللي هيتنشر فيه كل تحديث. الحالي:
          {' '}{settings.channel_id ? `#${settings.channel_name || settings.channel_id}` : 'مش مضبوط لسه'}.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
          <label>السيرفر
            <AxSelect value={guildId} onChange={(e) => loadChannels(e.target.value)} style={{ display: 'block', minWidth: 220 }}>
              <option value="">اختر سيرفر…</option>
              {guilds.map((g) => <option key={g.guild_id} value={g.guild_id}>{g.name || g.guild_id}</option>)}
            </AxSelect>
          </label>
          <label>روم الإشعارات
            <AxSelect value={channelId} onChange={(e) => setChannelId(e.target.value)} disabled={!channels.length}
              style={{ display: 'block', minWidth: 220 }}>
              <option value="">{busy === 'channels' ? 'جارٍ جلب الرومات…' : 'اختر روم…'}</option>
              {channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
            </AxSelect>
          </label>
          <button type="button" className="btn sm" onClick={saveSettings} disabled={busy === 'settings' || !channelId}>
            {busy === 'settings' ? 'جارٍ الحفظ…' : '💾 حفظ روم الإشعارات'}
          </button>
        </div>
      </AxCard>

      <AxCard className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>{form.id ? '✏️ تعديل تحديث' : '➕ تحديث جديد'}</h2>
        <p className="muted">اكتب كل خدمة في سطر لوحدها تحت تصنيفها: زادت، اتعدلت، أو اتحذفت.</p>
        <div style={{ display: 'grid', gap: 10, maxWidth: 720 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 320px' }}>عنوان التحديث
              <AxTextInput value={form.title} maxLength={160} style={{ width: '100%' }}
                onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="مثال: حارس الصوت واختيار العقوبة" />
            </label>
            <label>الإصدار (اختياري)
              <AxTextInput value={form.version} maxLength={40} style={{ width: 140 }}
                onChange={(e) => setForm({ ...form, version: e.target.value })} placeholder="v2.4" dir="ltr" />
            </label>
          </div>
          {field('وصف مختصر (اختياري)', 'description', 2)}
          {field('🆕 خدمات زادت — كل خدمة في سطر', 'added')}
          {field('🔧 خدمات اتعدلت — كل خدمة في سطر', 'changed')}
          {field('🗑️ خدمات اتحذفت — كل خدمة في سطر', 'removed')}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn sm ghost" onClick={() => save(false)} disabled={!!busy}>
              {busy === 'save' ? 'جارٍ الحفظ…' : '💾 حفظ مسودة'}
            </button>
            <button type="button" className="btn" onClick={() => save(true)} disabled={!!busy}>
              {busy === 'publish' ? 'جارٍ النشر…' : '🚀 حفظ ونشر في روم الإشعارات'}
            </button>
            {form.id && (
              <button type="button" className="btn sm ghost" disabled={!!busy}
                onClick={() => setForm({ id: null, title: '', description: '', version: '', added: '', changed: '', removed: '' })}>
                إلغاء التعديل
              </button>
            )}
          </div>
          {msg && <p style={{ margin: 0 }}>{msg}</p>}
        </div>
      </AxCard>

      <AxCard className="card">
        <h2 style={{ marginTop: 0 }}>🗂️ سجل التحديثات ({rows.length})</h2>
        {!rows.length && <p className="muted">لسه مفيش تحديثات — أنشئ أول تحديث من فوق.</p>}
        <div style={{ display: 'grid', gap: 12 }}>
          {rows.map((u) => (
            <div key={u.id} style={{ borderTop: '1px solid var(--border, #333)', paddingTop: 10 }}>
              <b>{u.version ? `${u.version} — ` : ''}{u.title}</b>
              <span className="badge" style={{ marginInlineStart: 8 }}>{u.status === 'published' ? '🚀 منشور' : '📝 مسودة'}</span>
              <div className="muted">{new Date(u.published_at || u.created_at).toLocaleString('ar-EG')}</div>
              {u.description && <p style={{ margin: '6px 0' }}>{u.description}</p>}
              {[['🆕 زادت', u.added], ['🔧 اتعدلت', u.changed], ['🗑️ اتحذفت', u.removed]].map(([label, items]) => (
                items?.length ? <div key={label}><b>{label}:</b> {items.join('، ')}</div> : null
              ))}
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn sm ghost" onClick={() => edit(u)} disabled={!!busy}>✏️ تعديل</button>
                <button type="button" className="btn sm" onClick={() => publishRow(u)} disabled={!!busy}>
                  {busy === `p${u.id}` ? 'جارٍ النشر…' : u.status === 'published' ? '🚀 إعادة النشر' : '🚀 نشر'}
                </button>
                <button type="button" className="btn sm ghost" onClick={() => deleteRow(u)} disabled={!!busy}>🗑️ حذف</button>
              </div>
            </div>
          ))}
        </div>
      </AxCard>
    </div>
  );
}
