import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q, ensure } from '@/lib/db';
import { readValues } from '@/lib/config';
import { iconUrl } from '@/lib/discord';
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
  if (!p) return { title: 'MeGz' };
  return { title: `${p.cfg.headline || p.name} — انضم لينا`, description: p.cfg.sub || `صفحة دعوة ${p.name}`, robots: { index: false } };
}

export default async function InvitePage({ params }) {
  params = await params; // Next 15: params is a Promise
  const p = await getPage(params.id);
  if (!p) notFound();
  const lang = await getLang();
  const t = (x) => tr(lang, x);
  const { cfg } = p;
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
        <a className="invpg-join" href={cfg.invite_url} target="_blank" rel="noopener noreferrer">{t('انضم للسيرفر')}</a>
        <div className="invpg-hint">{t('بيفتح ديسكورد في تاب جديد')}</div>
      </div>
      <Link className="invpg-brand" href="/">{t('بواسطة MeGz')}</Link>
    </div>
  );
}
