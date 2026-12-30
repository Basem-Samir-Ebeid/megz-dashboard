import { Card as AxCard } from '@astryxdesign/core/Card';
import { q, ensure } from '@/lib/db';
import { SUPPORT_URL } from '@/lib/links';
import { botWatch } from '@/lib/botwatch';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';
import { getFamily } from '@/lib/family';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'حالة البوت | M̷e̷G̷z̷', description: 'حالة M̷e̷G̷z̷ الآن: شغال أو واقف، وعدد السيرفرات وسرعة الاستجابة.' };

const LOCALES = { ar: 'ar-EG', en: 'en-US', fr: 'fr-FR', es: 'es-ES', tr: 'tr-TR', it: 'it-IT' };
const UNITS = {
  ar: ['يوم', 'ساعة', 'دقيقة'], en: ['d', 'h', 'm'], fr: ['j', 'h', 'min'],
  es: ['d', 'h', 'min'], tr: ['g', 'sa', 'dk'], it: ['g', 'h', 'min'],
};
const LASTED = { en: 'Lasted', fr: 'A duré', es: 'Duró', tr: 'Sürdü:', it: 'È durato' };

export default async function Status() {
  const lang = await getLang();
  const t = (x) => tr(lang, x);
  const U = UNITS[lang] || UNITS.en;
  const fmtDur = (ms) => { const m = Math.floor(ms / 60000); const d = Math.floor(m / 1440); const h = Math.floor((m % 1440) / 60); return d ? `${d} ${U[0]} ${h} ${U[1]}` : h ? `${h} ${U[1]} ${m % 60} ${U[2]}` : `${m} ${U[2]}`; };
  let s = null; let inc = [];
  await botWatch().catch(() => {});
  try {
    await ensure();
    s = (await q('SELECT * FROM bot_status WHERE id=1')).rows[0];
    inc = (await q('SELECT started_at, ended_at FROM status_incidents ORDER BY id DESC LIMIT 10')).rows;
  } catch {}
  const family = await getFamily().catch(() => []);
  const age = s ? Date.now() - new Date(s.last_heartbeat).getTime() : Infinity;
  const online = age < 150000;
  const ping = s?.ping;
  const speed = ping == null ? '-' : ping < 200 ? t('ممتازة') : ping < 500 ? t('كويسة') : t('بطيئة');
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '24px 14px' }}>
      <AxCard className="card" style={{ textAlign: 'center', padding: '28px 16px', borderColor: online ? '#2ecc71' : '#ff5c7a' }}>
        <div style={{ fontSize: '2.4rem' }}>{online ? '🟢' : '🔴'}</div>
        <h1 style={{ fontSize: '1.6rem', margin: '6px 0' }}>{online ? t('M̷e̷G̷z̷ شغال') : t('M̷e̷G̷z̷ واقف دلوقتي')}</h1>
        <div className="muted">{online ? t('كل الخدمات شغالة.') : t('بنشتغل على إرجاعه. جرّب كمان شوية.')}</div>
      </AxCard>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 10, margin: '12px 0' }}>
        <AxCard className="card"><div className="muted">{t('السيرفرات')}</div><h2>{s?.guild_count ?? '-'}</h2></AxCard>
        <AxCard className="card"><div className="muted">{t('سرعة الاستجابة')}</div><h2>{online && ping != null ? `${ping}ms · ${speed}` : '-'}</h2></AxCard>
        <AxCard className="card"><div className="muted">{t('شغال من')}</div><h2>{online && s?.started_at ? fmtDur(Date.now() - new Date(s.started_at).getTime()) : '-'}</h2></AxCard>
      </div>
      {family.length > 0 && (
        <AxCard className="card status-rows" style={{ marginBottom: 12 }}>
          <h2>{t('عائلة البوتات')}</h2>
          {family.map((b) => (
            <div key={b.bot_id} className="row" style={{ borderBottom: '1px dashed var(--border)' }}>
              <span>{b.online ? '🟢' : '🔴'} {b.name}{b.version ? <span className="muted"> · v{b.version}</span> : null}</span>
              <span className="muted">{b.online ? `${b.guilds ?? '-'} · ${b.ping != null ? `${b.ping}ms` : '-'}` : t('واقف')}</span>
            </div>
          ))}
        </AxCard>
      )}
      <AxCard className="card status-rows">
        <h2>{t('آخر الانقطاعات')}</h2>
        {!inc.length ? <div className="empty">{t('مفيش انقطاعات مسجلة.')}</div> : inc.map((i, n) => (
          <div key={n} className="row" style={{ borderBottom: '1px dashed var(--border)' }}>
            <span>{new Date(i.started_at).toLocaleString(LOCALES[lang] || LOCALES.en)}</span>
            <span className="muted">{i.ended_at ? `${lang === 'ar' ? 'استمر' : LASTED[lang] || LASTED.en} ${fmtDur(new Date(i.ended_at) - new Date(i.started_at))}` : t('مستمر')}</span>
          </div>
        ))}
        {SUPPORT_URL && <p className="muted" style={{ marginTop: 10 }}>{t('لو فيه مشكلة:')} <a href={SUPPORT_URL} style={{ textDecoration: 'underline' }}>{t('سيرفر الدعم')}</a></p>}
      </AxCard>
    </div>
  );
}
