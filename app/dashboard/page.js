import Link from 'next/link';
import { redirect } from 'next/navigation';
import Topbar from '@/components/Topbar';
import { getSession } from '@/lib/session';
import { q, ensure } from '@/lib/db';
import { iconUrl } from '@/lib/discord';
import { isOwner } from '@/lib/platform';
import { getLang } from '@/lib/lang';
import { tr } from '@/lib/en';

export const dynamic = 'force-dynamic';

export default async function Servers() {
  const s = await getSession();
  if (!s) redirect('/api/auth/login');
  await ensure();
  const { rows } = await q('SELECT guild_id FROM bot_guilds WHERE guild_id = ANY($1::text[])', [s.guilds.map((g) => g.id)]);
  const has = new Set(rows.map((r) => r.guild_id));
  const list = [...s.guilds].sort((a, b) => Number(has.has(b.id)) - Number(has.has(a.id)));
  const lang = await getLang();
  const t = (x) => tr(lang, x);
  const n = list.length;
  const countWord = n === 1 ? 'سيرفر' : n === 2 ? 'سيرفران' : n <= 10 ? 'سيرفرات' : 'سيرفر';

  return (
    <>
      <Topbar user={s.user} owner={isOwner(s.user.id)} />
      <main className="container">
        <section className="srv">
          <header className="srv-head">
            <div className="srv-head-main">
              <div className="srv-title-row">
                <h1>{t('سيرفراتك')}</h1>
                {n > 0 && <span className="srv-count"><b>{n}</b> {t(countWord)}</span>}
              </div>
              <p className="srv-sub">{t('السيرفرات اللي عندك فيها صلاحية «إدارة السيرفر».')}</p>
            </div>
            <Link href="/dashboard/subscriptions" className="btn sm srv-subs">👑 {t('اشتراكاتي')}</Link>
          </header>
          {!list.length ? (
            <div className="card empty srv-empty">{t('مفيش سيرفرات بصلاحية إدارة على حسابك.')}</div>
          ) : (
            <div className="srv-grid">
              {list.map((g) => {
                const icon = iconUrl(g.id, g.icon, 96);
                const inGuild = has.has(g.id);
                return (
                  <article key={g.id} className="srv-card">
                    {icon ? <img className="srv-ava" src={icon} alt="" /> : <div className="srv-ava srv-ph">{g.name[0]}</div>}
                    <div className="srv-info">
                      <b className="srv-name">{g.name}</b>
                      <span className={`srv-status ${inGuild ? 'on' : 'off'}`}><i className="srv-dot" />{t(inGuild ? 'البوت موجود' : 'البوت مش موجود')}</span>
                    </div>
                    {inGuild
                      ? <Link href={`/dashboard/${g.id}`} className="btn primary srv-act">{t('إدارة')}</Link>
                      : <a href={`/invite?guild_id=${g.id}`} className="btn srv-act">{t('إضافة البوت')}</a>}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
