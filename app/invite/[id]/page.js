import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q, ensure } from '@/lib/db';
import { readValues } from '@/lib/config';
import { iconUrl, getUsers, avatarOf } from '@/lib/discord';
import { okId } from '@/lib/publicpage';
import { fmt } from '@/lib/format';
import StarsCanvas from '@/components/StarsCanvas';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';

export const dynamic = 'force-dynamic';

async function getPage(id) {
  if (!okId(id)) return null;
  await ensure();
  const [{ rows: [st] }, { rows: [bg] }, v] = await Promise.all([
    q('SELECT enabled FROM service_state WHERE guild_id=$1 AND service=$2', [id, 'invitepage']).catch(() => ({ rows: [] })),
    q('SELECT name, icon, member_count FROM bot_guilds WHERE guild_id=$1', [id]).catch(() => ({ rows: [] })),
    readValues(id, 'invitepage').catch(() => null),
  ]);
  if (st?.enabled === false || !v || !v.invite_url || !bg) return null;
  if (!/^https:\/\/(discord\.gg\/|discord\.com\/invite\/)[\w-]+/i.test(v.invite_url)) return null;
  return { id, name: bg.name || 'Discord Server', icon: bg.icon || null, members: bg.member_count || 0, cfg: v };
}

export async function generateMetadata({ params }) {
  params = await params; // Next 15: params is a Promise
  const p = await getPage(params.id);
  if (!p) return { title: 'M̷e̷G̷z̷' };
  return { title: `${p.cfg.headline || p.name} — انضم لينا`, description: p.cfg.sub || `صفحة دعوة ${p.name}`, robots: { index: false } };
}

export default async function InvitePage({ params }) {
  params = await params; // Next 15: params is a Promise
  const p = await getPage(params.id);
  if (!p) notFound();
  const lang = await getLang();
  const t = (x) => tr(lang, x);
  const { cfg } = p;
  // أقسام اختيارية (مقفولة افتراضيًا): إحصائيات السيرفر + أفضل 10 بالمستويات
  let activeMembers = null;
  let leaders = [];
  if (cfg.show_stats) {
    const { rows: [u] } = await q('SELECT COUNT(*)::int AS c FROM users WHERE guild_id=$1', [p.id]).catch(() => ({ rows: [null] }));
    activeMembers = u?.c ?? null;
  }
  if (cfg.show_leaderboard) {
    const { rows } = await q(
      'SELECT user_id, level, xp FROM users WHERE guild_id=$1 AND (level>0 OR xp>0) ORDER BY level DESC, xp DESC LIMIT 10', [p.id]
    ).catch(() => ({ rows: [] }));
    if (rows.length) {
      const names = await getUsers(rows.map((r) => r.user_id)).catch(() => ({}));
      leaders = rows.map((r) => ({ ...r, name: names[r.user_id]?.username || r.user_id, avatar: avatarOf(names[r.user_id]) }));
    }
  }
  const icon = p.icon ? iconUrl(p.id, p.icon, 256) : null;
  const space = cfg.style !== 'clean';
  return (
    <div className={`invpg ${space ? 'invpg-space' : ''}`} style={{ '--inv-accent': cfg.accent || '#7c5cff' }}>
      {space && <StarsCanvas />}
      <div className="invpg-card">
        <div className="invpg-glow" aria-hidden="true" />
        {icon
          ? <img className="invpg-icon" src={icon} alt="" width="104" height="104" />
          : <div className="invpg-icon invpg-ph" aria-hidden="true">{p.name.slice(0, 1)}</div>}
        <h1 className="invpg-title">{cfg.headline || p.name}</h1>
        {cfg.sub ? <p className="invpg-sub">{cfg.sub}</p> : null}
        {cfg.show_members && p.members > 0 && (
          <div className="invpg-members"><span className="invpg-dot" />{fmt(p.members)} {t('عضو')}</div>
        )}
        {cfg.show_stats && (
          <div className="invpg-stats">
            <div className="invpg-stat"><b>{fmt(p.members)}</b><span>{t('عضو')}</span></div>
            {activeMembers != null && <div className="invpg-stat"><b>{fmt(activeMembers)}</b><span>{t('عضو متفاعل')}</span></div>}
          </div>
        )}
        <a className="invpg-join" href={cfg.invite_url} target="_blank" rel="noopener noreferrer">{t('انضم للسيرفر')}</a>
        <div className="invpg-hint">{t('بيفتح ديسكورد في تاب جديد')}</div>
        {cfg.show_leaderboard && leaders.length > 0 && (
          <div className="invpg-lb">
            <div className="invpg-lb-title">🏆 {t('أفضل الأعضاء')}</div>
            {leaders.map((r, n) => (
              <div key={r.user_id} className="invpg-lb-row">
                <span className="invpg-lb-rank">{['🥇', '🥈', '🥉'][n] || n + 1}</span>
                <img src={r.avatar} alt="" width="26" height="26" />
                <span className="invpg-lb-name">{r.name}</span>
                <span className="invpg-lb-lv">{t('لفل')} {fmt(r.level)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <Link className="invpg-brand" href="/">{t('بواسطة M̷e̷G̷z̷')}</Link>
    </div>
  );
}
