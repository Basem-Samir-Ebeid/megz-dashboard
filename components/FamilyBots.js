'use client';
import { AxTextInput } from './AstryxFields';
import { Card as AxCard } from '@astryxdesign/core/Card';
import { useEffect, useState } from 'react';

// 👨‍👩‍👧 عائلة البوتات (أدمن/مالك بس): حالة الستة + Client ID + رابط دعوة لكل بوت.
export default function FamilyBots() {
  const [family, setFamily] = useState(null);
  const [draft, setDraft] = useState({});
  const [msg, setMsg] = useState(null);
  async function load() {
    try { const r = await fetch('/api/admin/family'); const j = await r.json(); if (r.ok) setFamily(j.family || []); } catch {}
  }
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);
  async function save(bot) {
    const d = draft[bot.bot_id] || {};
    setMsg(null);
    try {
      const r = await fetch('/api/admin/family', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bot_id: bot.bot_id, client_id: d.client_id ?? bot.client_id ?? '', name: d.name ?? bot.name ?? '' }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg(j.error || 'حصل خطأ'); return; }
      setFamily(j.family || []); setMsg('✅ اتحفظ');
    } catch { setMsg('مشكلة في الاتصال'); }
  }
  if (!family) return null;
  return (
    <AxCard className="card" style={{ marginBottom: 16 }}>
      <h2>👨‍👩‍👧 عائلة البوتات</h2>
      <div className="hint" style={{ marginBottom: 10 }}>حالة كل بوت من نبضه (أونلاين = نبض آخر 3 دقايق). حط الـ Client ID بتاع كل بوت عشان يتولّد رابط دعوته بصلاحيات دوره.</div>
      {msg && <div className="msg" style={{ marginBottom: 10 }}>{msg}</div>}
      <div className="grid family-grid" style={{ gap: 10 }}>
        {family.map((bot) => {
          const d = draft[bot.bot_id] || {};
          return (
            <AxCard key={bot.bot_id} className="card" style={{ margin: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b>{bot.online ? '🟢' : '🔴'} {bot.label}</b>{bot.gate === 'free' ? ' 🆓 مجاني' : bot.gate === 'subscription' ? ' 👑 للمشتركين' : bot.gate === 'service' ? ' 👑 حسب اشتراك الخدمة' : ''}<code>{bot.bot_id}</code>
              </div>
              <div className="muted" style={{ fontSize: '.85rem', margin: '4px 0 8px' }}>
                {bot.name}{bot.tag ? ` (${bot.tag})` : ''} · سيرفرات: {bot.guilds ?? '-'} · بينج: {bot.ping != null ? `${bot.ping}ms` : '-'}
                {bot.lastHeartbeat ? ` · آخر نبض: ${new Date(bot.lastHeartbeat).toLocaleString('ar-EG')}` : ' · لسه ما اشتغلش'}
              </div>
              <div className="field"><label className="lbl">Client ID</label>
                <AxTextInput type="text" inputMode="numeric" placeholder="123456789012345678" value={d.client_id ?? bot.client_id ?? ''}
                  onChange={(e) => setDraft({ ...draft, [bot.bot_id]: { ...d, client_id: e.target.value } })} /></div>
              <div className="item-actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
                <button className="btn primary" onClick={() => save(bot)}>حفظ</button>
                {bot.invite && <>
                  <a className="btn" href={bot.invite} target="_blank" rel="noreferrer">➕ دعوة للسيرفر</a>
                  <button className="btn ghost" onClick={() => { navigator.clipboard?.writeText(bot.invite); setMsg('📋 اتنسخ رابط الدعوة'); }}>نسخ الرابط</button>
                </>}
              </div>
            </AxCard>
          );
        })}
      </div>
    </AxCard>
  );
}
